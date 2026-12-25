import {
  Synced,
  createFusion,
  createRealtimeClient,
  int32,
  text,
  vec3,
} from '@photonengine/fusion-web';

/**
 * First reusable Photon layer for Stormfall Royale.
 *
 * This owns the Photon connection and replicated player-presence objects.
 * It deliberately does not pretend to replace the old authoritative match
 * server yet: matchmaking, combat, inventory, building and voice signalling
 * still need their own migration.
 */
class StormfallPhotonPlayer extends Synced {
  static typeName = 'stormfall-royale-player-v1';

  playerId = text('');
  username = text('Player');
  position = vec3();
  yaw = 0;
  health = int32(100);
  phase = text('lobby');
}

export class StormfallPhotonNetwork {
  constructor({ appId, appVersion = '1.0', onStatus, onPlayersChanged } = {}) {
    this.appId = appId;
    this.appVersion = appVersion;
    this.onStatus = onStatus || (() => {});
    this.onPlayersChanged = onPlayersChanged || (() => {});
    this.realtime = null;
    this.fusion = null;
    this.session = null;
    this.players = null;
    this.localPlayer = null;
    this.roomName = null;
    this.connected = false;
    this._spawnHandler = null;
    this._despawnHandler = null;
  }

  getPlayers() {
    return this.players ? [...this.players.all()] : [];
  }

  // Synced properties change without spawn/despawn events; refresh the
  // game-facing snapshot regularly so remote transforms stay current.
  refreshPlayers() {
    if (this.connected) this.onPlayersChanged(this.getPlayers());
  }

  async connect({ roomName, playerId, username }) {
    if (this.connected) return this.session;
    if (!this.appId) throw new Error('Missing Photon Fusion App ID.');
    if (!roomName) throw new Error('Missing Photon room name.');

    this.roomName = roomName;
    this.onStatus(false, 'Connecting to Photon Cloud…');

    try {
      this.realtime = await createRealtimeClient({
        appId: this.appId,
        appVersion: this.appVersion,
      });

      // Fusion subscribes to room events, so it must exist before joining.
      this.fusion = await createFusion({ realtime: this.realtime });
      this.players = this.fusion.spawner(StormfallPhotonPlayer);

      this._spawnHandler = ({ object }) => {
        this.onPlayersChanged(this.getPlayers());
      };
      this._despawnHandler = ({ object }) => {
        if (object === this.localPlayer) this.localPlayer = null;
        this.onPlayersChanged(this.getPlayers());
      };
      this.players.on('spawn', this._spawnHandler);
      this.players.on('despawn', this._despawnHandler);

      await this.realtime.connect();
      await this.realtime.joinOrCreateRoom(roomName);
      this.session = this.fusion.start();

      this.localPlayer = this.players.spawn();
      this.localPlayer.playerId = String(playerId || this.session.localPlayerId);
      this.localPlayer.username = String(username || 'Stormfall Player').slice(0, 24);
      this.localPlayer.phase = 'lobby';

      this.connected = true;
      this.onPlayersChanged(this.getPlayers());
      this.onStatus(true, 'Connected to Photon • ' + roomName);
      return this.session;
    } catch (error) {
      await this.disconnect();
      this.onStatus(false, 'Photon connection failed: ' + (error?.message || String(error)));
      throw error;
    }
  }

  updateLocalState({ x, y, z, yaw = 0, health = 100, phase = 'match' } = {}) {
    if (!this.localPlayer || !this.localPlayer.hasAuthority) return;
    this.localPlayer.position = {
      x: Number(x) || 0,
      y: Number(y) || 0,
      z: Number(z) || 0,
    };
    this.localPlayer.yaw = Number(yaw) || 0;
    this.localPlayer.health = Math.max(0, Math.min(100, Math.round(Number(health) || 0)));
    this.localPlayer.phase = String(phase);
  }

  async disconnect() {
    this.connected = false;
    try {
      if (this.realtime?.room) await this.realtime.leaveRoom();
    } catch {}
    try {
      if (this.session) await this.session.closed;
    } catch {}
    try {
      this.fusion?.dispose();
    } catch {}
    try {
      await this.realtime?.disconnect();
    } catch {}
    try {
      this.realtime?.dispose();
    } catch {}

    this.realtime = null;
    this.fusion = null;
    this.session = null;
    this.players = null;
    this.localPlayer = null;
    this.roomName = null;
    this.onPlayersChanged([]);
    this.onStatus(false, 'Disconnected from Photon.');
  }
}
