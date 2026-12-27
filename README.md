# Kachuful v3

Three ways to play, all in one Node project:

| Path | What it is |
|---|---|
| `/` | **Online multiplayer** — up to **20 players**, bots, quick chat (Emoji / हिन्दी / ગુજરાતી / Hinglish), 8 table themes, light & dark UI |
| `/score/` | **Score Keeper** — scoreboard for real cards, 3–20 players, 8 visual themes, edit any round, suspense mode |
| `/classic/` | **Classic scoreboard** — your original layout, now with bid buttons, edit any round and 20 players |

## Run
    npm install
    npm start            # http://localhost:3000   (PORT env var supported)
    npm test             # rules + 20-player game + HTTP/WebSocket end-to-end + asset checks
    npm run test:browser # simulated-browser checks (layout for 3–20 players, themes, score keepers)

The pages use native ES modules, so they must be served over http (`npm start`, GitHub Pages, any static host) — double-clicking `index.html` will not work.

## Decks & limits
Up to **20 players**, up to 13 cards each. Decks are added automatically: 1 deck for ≤5 players, 2+ from 6 players, and more whenever `players × max cards` needs it (max 6 decks). With duplicate cards, **the last identical card played wins**. All of this lives in one place: `public/shared/rules.js` (used by the server, the online client and both score keepers).

## Project map
    server/
      index.js              entry point: starts the server, graceful shutdown
      app.js                createApp(): wires HTTP + WebSocket + rooms (also used by tests)
      config.js             port, limits, bot/animation timers (KACHUFUL_FAST=1 shrinks them for tests)
      http/staticServer.js  static files, caching, /healthz
      ws/gateway.js         connections, message validation, rate limit, heartbeat → Room methods
      game/Room.js          the game state machine (lobby → bidding → playing → … → finished). No sockets inside.
      game/RoomManager.js   room registry, codes, idle sweeper (swap for Redis to scale out)
      game/Bot.js           bot bidding / card choice      game/view.js   what each player may see
      utils/                ids, logger, rate limiter
    public/
      shared/               constants, cards, rules — pure ES modules shared by server AND browser
      index.html  css/  js/ online client (main.js → net, store, theme, sound, geometry, ui/*)
      score/                Score Keeper (js/ state, storage, model, themes, ui/*; css/ base, hero, themes)
      classic/              original scoreboard + upgrades
      img/                  mascot + backgrounds
    tests/                  node:test suites (+ tests/browser for DOM checks)

## Common changes
* **New quick-chat lines** → `REACT` in `public/js/ui/chat.js`.
* **New online table theme** → add `body[data-tb=name]{…}` in `public/css/themes.css` and one entry in `THEMES` (`public/js/theme.js`). Optional scene image: `--pbg:url(img/bg/name.webp)`.
* **New Score Keeper theme** → add `html[data-sk=name]{…}` in `public/score/css/themes.css` and one entry in `public/score/js/themes.js`.
* **Change a rule** (scoring, deck sizing, round pattern) → `public/shared/rules.js`, then `npm test`.
* **Bot behaviour** → `server/game/Bot.js`. **Timings** → `server/config.js`.

## Scaling notes
Rooms live in memory (one process holds a room for its whole life). To run several instances put them behind a load balancer with sticky sessions by room code, or replace `RoomManager` with a store-backed version. `/healthz` reports rooms and connected players; the server drops dead sockets (heartbeat), rate-limits clients and removes idle rooms after 30 minutes.

## Deploy
`docker build -t kachuful . && docker run -p 3000:3000 kachuful`, or any Node host (Render, Railway, Fly) with `npm start`.

## Hosting, rooms and reconnecting

**Do not host the online game on Vercel.** Vercel runs serverless functions: they cannot keep WebSocket
connections open, and every request may land on a different instance with its own empty memory. That is
exactly what causes "room not found" and random kicks. Use a host that runs one long-lived Node process
(Render, Railway, Fly.io, a VPS, or the included `Dockerfile`). The Score Keeper pages are static and can stay anywhere.

How rooms stay alive:
- Nobody is removed when a connection drops. The seat, hand, bid and host role are kept, and the player
  rejoins automatically (same token) when the network returns, the tab wakes up, or by tapping **Rejoin** on the home page.
- A game in progress is kept for 6 hours even if everybody is offline; empty lobbies expire after 30 minutes.
- The server pushes a full state every 20 s and every state has a version (`seq`), so every screen heals itself.
- Set `DATA_DIR` (persistent disk) or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` to also survive server restarts.
- Bots count the cards played, bid the tricks they expect and play to hit their bid exactly.

## Voice chat (push-to-talk, up to 8 players)
Tap 🎙 in the table toolbar, allow the microphone, then **hold the round button (or Space)** to talk. Audio goes
peer-to-peer (WebRTC); the server only relays the connection messages. Tap a player's 🎙 badge to mute them for yourself.
Needs HTTPS (any real host; `localhost` also works). Strict networks may need a TURN relay: set
`ICE_SERVERS='[{"urls":"stun:stun.l.google.com:19302"},{"urls":"turn:your.host:3478","username":"u","credential":"p"}]'`.

## Security
Built in:
- **Microphone privacy:** voice only works while a game is running. The app asks "Turn on your microphone?" every time, and releases the mic the moment the game ends, you leave the table, the connection drops or the page closes. Bots and spectators never get mic access.
- **Headers:** CSP, `X-Frame-Options: DENY` (no click-jacking), `nosniff`, `Permissions-Policy` (microphone for this site only; camera, location, payment, USB off), same-origin policies.
- **WebSocket:** only same-origin pages may connect (add others with `ALLOWED_ORIGINS=https://a.com,https://b.com`), 16 KB message cap, per-connection rate limit, 30 connections per IP (`MAX_CONN_PER_IP`), 8 new tables per IP per 10 min, and a 5-minute lockout after 12 wrong room codes in a minute.
- **Input:** session tokens must be 8–64 safe characters; names lose control/bidi/zero-width characters; voice signalling messages are rebuilt from allowed fields only; static files reject `..`, dotfiles and bad encodings.
- **Game integrity:** the server is the only authority (it validates every bid and card, hands are only sent to their owner, scores stay hidden until the end).

Behind Render/Railway/Nginx set `TRUST_PROXY=1` so limits use the real visitor IP. Always serve over HTTPS (wss).
Put Cloudflare (free plan) in front for DDoS protection. Keep `npm audit` clean and update dependencies regularly.

## Deploy on Render (free)
1. Push this folder to a GitHub repo (do not commit `node_modules`).
2. Render dashboard → **New → Blueprint** → choose the repo (it reads `render.yaml`), or **New → Web Service** with build `npm install --omit=dev`, start `npm start`, plan Free, env `TRUST_PROXY=1`.
3. Open the `https://….onrender.com` address. Share that link with friends; voice works because it is HTTPS.
4. Free services sleep after 15 min without traffic and take ~1 min to wake: open the link yourself a minute before a game. While people are playing it stays awake.
5. Optional: create a free Upstash Redis and paste its REST URL + token into the two env vars so tables survive a restart.
