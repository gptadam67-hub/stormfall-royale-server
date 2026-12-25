import { StormfallPhotonNetwork } from './photon-game-network.js';

window.__stormfallPhotonModuleReady = true;

const appIdInput = document.querySelector('#appId');
const roomInput = document.querySelector('#room');
const connectButton = document.querySelector('#connect');
const disconnectButton = document.querySelector('#disconnect');
const statusBox = document.querySelector('#status');
const playerList = document.querySelector('#players');

let network = null;
let animationFrame = 0;
let startedAt = 0;

function setStatus(message) { statusBox.textContent = message; }

function renderPlayers(players = []) {
  playerList.replaceChildren();
  if (!players.length) {
    const li = document.createElement('li');
    li.textContent = 'No player objects yet.';
    playerList.append(li);
    return;
  }
  for (const player of players) {
    const li = document.createElement('li');
    const p = player.position;
    li.textContent = (player.hasAuthority ? 'YOU' : 'PLAYER') +
      ' — ' + player.username + ' — x: ' + Number(p.x).toFixed(1) +
      ', y: ' + Number(p.y).toFixed(1) + ', z: ' + Number(p.z).toFixed(1);
    playerList.append(li);
  }
}

function animatePlayer() {
  if (!network?.connected) return;
  const angle = ((performance.now() - startedAt) / 1000) * 0.7;
  network.updateLocalState({
    x: Math.cos(angle) * 8,
    y: 0,
    z: Math.sin(angle) * 8,
    yaw: -angle,
    phase: 'photon-test',
  });
  animationFrame = requestAnimationFrame(animatePlayer);
}

async function cleanup() {
  cancelAnimationFrame(animationFrame);
  animationFrame = 0;
  if (network) await network.disconnect();
  network = null;
  appIdInput.disabled = false;
  roomInput.disabled = false;
  connectButton.disabled = false;
  disconnectButton.disabled = true;
  renderPlayers([]);
}

async function connect() {
  const appId = appIdInput.value.trim();
  const roomName = roomInput.value.trim();
  if (!appId || !roomName) return setStatus('Enter your Photon App ID and a room name first.');
  connectButton.disabled = true;
  setStatus('Loading Photon Fusion Web…');
  try {
    network = new StormfallPhotonNetwork({
      appId,
      onStatus: (_online, message) => setStatus(message),
      onPlayersChanged: renderPlayers,
    });
    await network.connect({ roomName, username: 'Stormfall Player' });
    appIdInput.disabled = true;
    roomInput.disabled = true;
    disconnectButton.disabled = false;
    startedAt = performance.now();
    animatePlayer();
    setStatus('CONNECTED to Photon Fusion 3\nRoom: ' + roomName +
      '\nYour player ID: ' + network.session.localPlayerId +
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
  cancelAnimationFrame(animationFrame);
  try { network?.disconnect(); } catch {}
});
