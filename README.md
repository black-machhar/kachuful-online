# Kachuful Online
Real-time multiplayer Kachuful. Server is authoritative: it shuffles, deals, checks bids/follow-suit and scores.

    npm install
    npm start        # http://localhost:3000

Friends on the same Wi-Fi open http://<your-PC-LAN-IP>:3000. For the internet, deploy to Render/Railway/Fly (set PORT) or use a tunnel (e.g. `npx localtunnel --port 3000`).

Bots: host can add bots in the lobby (they also take over a seat if a player leaves, or after 12s if someone's phone is offline on their turn).
Scores are hidden during play and revealed in the final screen.

Flow: create room → share 4-letter code → host starts (3–10 players) → shuffle & deal → bid in turn → play cards in turn (must follow suit; trump wins) → trick winner leads → round scores (exact bid = bid+10, miss = −bid, bid 0 + wins = −wins) → next round automatically until the 1-card round on the way down.
