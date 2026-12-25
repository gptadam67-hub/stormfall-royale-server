import {
  Synced, createFusion, createRealtimeClient, vec2
} from '@photonengine/fusion-web';

const appIdInput = document.querySelector('#appId');
const roomInput = document.querySelector('#room');
const connectButton = document.querySelector('#connect');
const disconnectButton = document.querySelector('#disconnect');
const statusBox = document.querySelector('#status');
const playerList = document.querySelector('#players');

let realtime = null, fusion = null, session = null, players = null, localPlayer = null;
let angle = 0;

class StormfallTestPlayer extends Synced {
  static typeName = 'stormfall-test-player-v1';
  position = vec2();
  username = 'Player';
}

function setStatus(message) { statusBox.textContent = message; }

function renderPlayers() {
  if (!players) return;
  const entries = [...players.all()];
  playerList.replaceChildren();
  if (!entries.length) {
    const li = document.createElement('li');
    li.textContent = 'No player objects yet.';
    playerList.append(li);
    return;
  }
  for (const player of entries) {
    const li = document.createElement('li');
    const p = player.position;
    li.textContent = (player.hasAuthority ? 'YOU' : 'PLAYER') +
      ' — ' + player.username + ' — x: ' + Number(p.x).toFixed(1) +
      ', y: ' + Number(p.y).toFixed(1);
    playerList.append(li);
  }
}

async function cleanup() {
  try { if (realtime?.room) await realtime.leaveRoom(); } catch {}
  try { if (session) await session.closed; } catch {}
  try { fusion?.dispose(); } catch {}
  try { await realtime?.disconnect(); } catch {}
  try { realtime?.dispose(); } catch {}
  realtime = fusion = session = players = localPlayer = null;
  appIdInput.disabled = roomInput.disabled = false;
  disconnectButton.disabled = true;
  playerList.replaceChildren();
  const li = document.createElement('li');
  li.textContent = 'Not connected.';
  playerList.append(li);
}

async function connect() {
  const appId = appIdInput.value.trim();
  const roomName = roomInput.value.trim();
  if (!appId || !roomName) return setStatus('Enter your Photon App ID and a room name first.');
  connectButton.disabled = true;
  setStatus('Loading Photon Fusion Web…');
  try {
    realtime = await createRealtimeClient({ appId, appVersion: '1.0' });
    // Fusion must be created before joining the Realtime room.
    fusion = await createFusion({ realtime });
    players = fusion.spawner(StormfallTestPlayer);
    players.on('spawn', ({ object }) => {
      if (object.hasAuthority) {
        localPlayer = object;
        localPlayer.username = 'Stormfall Player';
      }
      renderPlayers();
    });
    fusion.on('update', ({ deltaTime }) => {
      if (localPlayer) {
        angle += deltaTime;
        localPlayer.position = { x: Math.cos(angle) * 8, y: Math.sin(angle) * 8 };
      }
      renderPlayers();
    });
    await realtime.connect();
    await realtime.joinOrCreateRoom(roomName);
    session = fusion.start();
    localPlayer = players.spawn();
    localPlayer.username = 'Stormfall Player';
    appIdInput.disabled = roomInput.disabled = true;
    disconnectButton.disabled = false;
    setStatus('CONNECTED to Photon Fusion 3\nRoom: ' + roomName +
      '\nYour player ID: ' + session.localPlayerId +
      '\nOpen this page on a second device using the same App ID and room.');
  } catch (error) {
    const code = error?.code ? ' (' + error.code + ')' : '';
    setStatus('Photon connection failed' + code + ': ' + (error?.message || String(error)) +
      '\nCheck that this App ID is a Fusion 3 app and has the Fusion plugin enabled.');
    await cleanup();
  } finally {
    connectButton.disabled = false;
  }
}

connectButton.addEventListener('click', connect);
disconnectButton.addEventListener('click', async () => {
  disconnectButton.disabled = true;
  setStatus('Leaving Photon room…');
  await cleanup();
  setStatus('Disconnected.');
});
window.addEventListener('beforeunload', () => {
  try { fusion?.dispose(); realtime?.dispose(); } catch {}
});
