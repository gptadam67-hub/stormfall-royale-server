# Stormfall Royale — online package

## What is included
- `index.html`: your original game client.
- `server/`: Socket.IO multiplayer server with health route, matchmaking lobby, room membership and 20 Hz player snapshots.
- `railway.json`: Railway deployment configuration (alternative to Render).
- `render.yaml`: Render configuration.

## Deploy the server (Railway alternative)
1. Upload this folder to a new GitHub repository (keep the `server` folder and `railway.json` at the repository root).
2. Open https://railway.com/new and deploy the GitHub repository.
3. In Railway, create a public domain for the service.
4. Test `https://YOUR-DOMAIN/health` — it should return JSON with `ok: true`.
5. Open `index.html` in the game, open Settings, replace the Server URL with `https://YOUR-DOMAIN`, then press Reconnect.
6. Share the same game HTML and server URL with friends. All players must use the same server URL.

Railway may require a paid plan/usage credit. No hosting provider can be embedded in a ZIP and become a public server without deployment/account authorization.

## Alternative: Render
Deploy the repo using the included `render.yaml`, with root directory `server`, build `npm install`, start `npm start`.

## Local test
Requires Node.js 18+:
```
cd server
npm install
npm start
```
Then set the game's Server URL to `http://YOUR-LAN-IP:3000` for devices on the same Wi-Fi. This is LAN-only unless you configure public networking/port forwarding.

## Current multiplayer scope
This starter backend implements real Socket.IO connections, matchmaking rooms, lobby countdown, player position snapshots and basic event relays. It is not a complete authoritative 100-player battle royale backend yet: weapon damage, loot/inventory authority, storm progression, persistence, anti-cheat and full party systems still need implementation. Do not treat the presence of a connection as proof those systems are complete.
