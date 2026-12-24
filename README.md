# Kachuful v2

Two ways to play, one home page:

- **Play Online** — real-time multiplayer (Node + WebSocket). Server deals, checks rules, runs bots, keeps scores secret until the end.
- **Score Keeper** — rebuilt static scoreboard for real cards at `/score/` (`public/score/index.html`, works without the server). Number buttons for bids/tricks, edit any past round, redo the last round, suspense mode (round points visible, totals + ranking hidden until a drumroll reveal), winner screen. Your original is kept untouched at `/score/classic/`.

## Run
    npm install
    npm start          # http://localhost:3000   (PORT env var supported)

Friends on the same Wi-Fi: `http://<your-PC-IP>:3000`. Over the internet: deploy to Render / Railway / Fly, or `npx localtunnel --port 3000`.
Invite links look like `https://your-host/?room=ABCD` (the QR code in the lobby uses the same link).

## What's new in v2
- 6+ players automatically use **2 decks** (duplicate card played twice → the last one played wins); max cards per player adjusts.
- Octro-style **table lobby**: seats around the table, tap an empty seat to add a bot, share link / WhatsApp / QR, table themes.
- **8 table themes** with depth (metal rim, stitched ring, textured surface, glow): green felt, teak wood, royal velvet, ocean, desi maroon, white marble, midnight neon, sunset. Rounded-rectangle table.
- **Scene backgrounds** for Green Felt (casino lounge) and Royal Velvet (maroon palace) from `public/img/bg/felt.webp` and `velvet.webp`. To add one for another theme: put `yourtheme.webp` in that folder and set `--pbg:url(img/bg/yourtheme.webp)` in that theme's `body[data-tb=...]` CSS rule.
- **Table layout for 3–10 players**: seats are spread evenly around the rounded table in pixels (never off-screen), seats shrink for big groups, and each played card appears right beside its player. Labels sit on dark pills so they stay readable on every theme and background.
- **Quick chat** in lobby and game with 4 tabs: Emoji, हिन्दी, ગુજરાતી, Hinglish (edit the `REACT` object in `public/index.html` to add your own lines).
- **Light / dark interface** (default light) — 🎨 button on the game screen (table + interface), 🌗 on home and lobby. Shared with the Score Keeper.
- Faster rounds (3 s between rounds, quicker deal and trick animations), new card-throw animation.
- Emoji + desi one-liner **reactions** (Arre wah!, Ek number!, Jhakaas!…), bots react too.
- **Animated avatars**: cheer when you win a trick / hit a bid, shake when you miss.
- **Last trick** review, **mute** button, vibration on your turn.
- **Rematch voting** at the end — game restarts when every human taps Ready.
- Leave / exit from lobby, game and results at any time (a bot takes your seat mid-game).
- Card-tap fixes: text selection / long-press search disabled, selecting no longer rebuilds the hand.
- Built-in **How to play** guide + mascot artwork (`public/img/`).

## Files
    server.js              game server (rules, bots, rooms)
    public/index.html      online game client (all CSS/JS inline)
    public/img/*.webp      mascot images (resized from your originals)
    public/score/          new Score Keeper (single file)
    public/score/classic/  your original scoreboard, unchanged

## Compare with your git repo
Copy this folder next to your repo, then:

    git diff --no-index ../your-repo/index.html v2/public/index.html
    # or put v2/ inside the repo as a new folder: nothing in your existing files is changed
