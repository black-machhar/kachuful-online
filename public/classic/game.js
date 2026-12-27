

// 0. HELPERS (limits, decks, scoring, bid buttons)
const MIN_PLAYERS = 3, MAX_PLAYERS = 20;
const maxCardsCap = n => Math.max(1, Math.min(13, Math.floor(52 * 6 / n)));             // up to 6 decks
const decksNeeded = (n, m) => Math.min(6, Math.max(n >= 6 ? 2 : 1, Math.ceil(n * m / 52))); // more players -> more decks
const calcPoints = (bid, won) => (bid === won) ? (bid + 10) : (bid === 0 ? -won : -bid);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byId = id => document.getElementById(id);

/** Row of number buttons 0..max. `forbidden` is crossed out. */
function makeChips(selected, max, forbidden, onPick) {
    const wrap = document.createElement('div');
    wrap.className = 'chips';
    for (let v = 0; v <= max; v++) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'chip' + (selected === v ? ' sel' : ''); b.textContent = v;
        b.disabled = (v === forbidden); b.onclick = () => onPick(v);
        wrap.appendChild(b);
    }
    return wrap;
}
/** The number the last bidder (dealer) may not bid; val is null while others are still bidding. */
function dealerRestriction(bids, cards, dealer) {
    const n = gameState.numPlayers, order = Array.from({ length: n }, (_, i) => (dealer + 1 + i) % n);
    const last = order[n - 1], others = order.slice(0, -1);
    if (others.some(i => bids[i] === null || bids[i] === undefined)) return { idx: last, val: null };
    return { idx: last, val: cards - others.reduce((s, i) => s + bids[i], 0) };
}

// 1. GLOBAL STATE
let gameState = {
    players: [],
    numPlayers: 0,
    maxCards: 7,
    currentRound: 0,
    roundCards: 1,
    direction: 1,
    dealerIndex: -1,
    history: [], // Array of round point arrays
    bids: [],
    results: [],
    bidsLocked: false,
    lastSaved: null,
    isFinished: false,
    rounds: [], // per-round details (bids / tricks) so any round can be edited
    decks: 1,
    isLast: false,
    id: null // Unique identifier for this game instance
};

const SUITS = ["♠ Kali", "♦ Charkat", "♣ Fuli", "♥ Lali"];
const SUIT_COLORS = { "♠": "#1e293b", "♦": "#ef4444", "♣": "#1e293b", "♥": "#ef4444" };

// 2. INITIALIZATION & STORAGE
document.addEventListener('DOMContentLoaded', () => {
    renderNameInputs();
    checkExistingGame();
    setupEventListeners();
    animateHomePage();
    updateDeckInfo();
});

function saveToLocalStorage() {
    // 1. Ensure the game has a unique ID before saving anything
    if (!gameState.id) {
        gameState.id = Date.now(); 
    }

    gameState.lastSaved = new Date().toLocaleString();
    
    // 2. Load the full history
    let allGames = JSON.parse(localStorage.getItem('kachuful_history_list')) || [];

    // 3. Find if this game exists. If yes, update it. If no, add it.
    const existingIndex = allGames.findIndex(g => g.id === gameState.id);

    if (existingIndex > -1) {
        allGames[existingIndex] = JSON.parse(JSON.stringify(gameState)); // Deep copy
    } else {
        allGames.push(JSON.parse(JSON.stringify(gameState)));
    }
    // 4. Save back to Storage
    localStorage.setItem('kachuful_history_list', JSON.stringify(allGames));
    localStorage.setItem('kachuful_v2_save', JSON.stringify(gameState));
    
    console.log(`Game ${gameState.id} saved. Status: ${gameState.isFinished ? 'Finished' : 'Active'}`);
}

function checkExistingGame() {
    const history = JSON.parse(localStorage.getItem('kachuful_history_list')) || [];
    const container = document.getElementById('gameListContainer');
    const section = document.getElementById('historySection');
    const clearBtn = document.getElementById('btnClearHistory');

    if (history.length === 0) {
        section.style.display = 'none';
        return;
    }

    section.style.display = 'block';
    container.innerHTML = "";

    // Clear History Logic
    clearBtn.onclick = () => {
        if (confirm("Delete all saved matches?")) {
            localStorage.removeItem('kachuful_history_list');
            localStorage.removeItem('kachuful_v2_save');
            checkExistingGame();
        }
    };

    // Render Items
    history.slice().reverse().forEach((game, i) => {
        const div = document.createElement('div');
        div.className = 'history-item player-line'; // "history-item" is for GSAP target
        div.style.cssText = "cursor:pointer; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;";
        
        const isWin = game.isFinished;
        const winnerName = isWin ? [...game.players].sort((a,b)=>b.total-a.total)[0].name : "";

        div.innerHTML = `
            <div style="flex:1">
                <div class="small" style="color:var(--accent)">${game.lastSaved}</div>
                <strong>${game.players.length} Players</strong> ${isWin ? ` | <span style="color:#22c55e">Winner: ${winnerName}</span>` : ' | ⏳ Active'}
            </div>
            <button class="btn ghost small">View</button>
        `;

        div.onclick = () => {
            gameState = game;
            if (game.isFinished) {
                document.getElementById('homeScreen').style.display = 'none';
                endGame(true); // "true" means viewing from history, don't re-save
            } else {
                resumeGame();
            }
        };
        container.appendChild(div);
    });

    // GSAP Slide-in
    gsap.to(".history-item", {
        opacity: 1,
        x: 0,
        start: "left",
        stagger: 0.1,
        duration: 0.4,
        ease: "power2.out"
    });
   
}

function clearStorage() {
    localStorage.removeItem('kachuful_v2_save');
}

// 3. UI EVENT LISTENERS
function setupEventListeners() {
    document.getElementById('numPlayers').addEventListener('input', renderNameInputs);
    document.getElementById('btnStart').addEventListener('click', startNewGame);
    document.getElementById('startCards').addEventListener('input', updateDeckInfo);
    document.getElementById('maxCards').addEventListener('input', updateDeckInfo);
    document.getElementById('btnEditLast').addEventListener('click', () => { if (gameState.rounds && gameState.rounds.length) openEdit(gameState.rounds.length - 1); });
   
    const btnResume = document.getElementById('btnResume');
    if (btnResume) btnResume.addEventListener('click', resumeGame);

    document.getElementById('btnConfirmBids').addEventListener('click', confirmBids);
    document.getElementById('btnClearBids').addEventListener('click', clearBids);
    document.getElementById('btnSaveResults').addEventListener('click', saveRoundResults);
    document.getElementById('btnEndGame').addEventListener('click', endGame);
    
    document.getElementById('menuBtn').addEventListener('click', () => {
        if (confirm("Exit to main menu? Your progress is saved.")) location.reload();
    });
}

function renderNameInputs() {
    const container = document.getElementById("nameInputs");
    if (!container) return;
    const old = [...container.querySelectorAll("input")].map(i => i.value);
    container.innerHTML = "";
    const n = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, parseInt(document.getElementById("numPlayers").value) || 4));
    for (let i = 0; i < n; i++) {
        const inp = document.createElement("input");
        inp.type = "text";
        inp.placeholder = `Player ${i + 1}`;
        inp.className = "player-name-input";
        inp.maxLength = 14;
        inp.value = old[i] || "";   // keep names already typed
        container.appendChild(inp);
    }
    updateDeckInfo();
}
/** Live "decks needed" line in the setup panel. */
function updateDeckInfo() {
    const el = byId("deckInfo"); if (!el) return;
    const n = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, parseInt(byId("numPlayers").value) || 4)), cap = maxCardsCap(n);
    byId("startCards").max = byId("maxCards").max = cap;
    const s = Math.min(cap, parseInt(byId("startCards").value) || 1), m = Math.min(cap, parseInt(byId("maxCards").value) || 1);
    const d = decksNeeded(n, Math.max(s, m));
    el.textContent = `🂠 ${d} deck${d > 1 ? "s" : ""} (${52 * d} cards) · up to ${cap} cards each · ${n} players`;
}

// 4. SCREEN NAVIGATION
function showGameScreen() {
    document.getElementById('homeScreen').style.display = 'none';
    const screen = document.getElementById('gameScreen');
    screen.style.display = 'grid'; // Crucial for your CSS desktop layout
}

function startNewGame() {
    const n = parseInt(document.getElementById("numPlayers").value);
    if (!(n >= MIN_PLAYERS && n <= MAX_PLAYERS)) { alert(`Please choose ${MIN_PLAYERS}-${MAX_PLAYERS} players.`); return; }
    const cap = maxCardsCap(n);
    const startVal = Math.max(1, Math.min(cap, parseInt(document.getElementById("startCards").value) || 1));
    const maxVal = Math.max(1, Math.min(cap, parseInt(document.getElementById("maxCards").value) || 1));

    const nameInputs = document.querySelectorAll('.player-name-input');
    gameState.players = Array.from(nameInputs).map((input, i) => ({
        name: input.value.trim() || `P${i + 1}`,
        total: 0
    }));

    gameState.numPlayers = n;
    gameState.startCards = startVal;
    gameState.maxCards = maxVal;
    gameState.currentRound = 0;
    gameState.direction = (startVal >= maxVal) ? -1 : 1;
    gameState.roundCards = startVal;
    gameState.history = [];
    gameState.rounds = [];
    gameState.decks = decksNeeded(n, Math.max(startVal, maxVal));
    gameState.isFinished = false;
    gameState.id = null;
    
    showGameScreen();
    nextRound(true); // "true" means it's the first round, so it won't auto-advance again
}

function resumeGame() {
    if (!gameState) return;

    // If the game is already finished, don't show the play screen
    if (gameState.isFinished) {
        document.getElementById('homeScreen').style.display = 'none';
        endGame(true); // Open the results celebration directly
        return;
    }

    // Otherwise, continue to the live game screen
    document.getElementById('homeScreen').style.display = 'none';
    document.getElementById('gameScreen').style.display = 'grid';
    refreshUI();
}

// 5. CORE GAMEPLAY LOGIC
function nextRound(isFirstRound = false) {
    gameState.currentRound++;

    gameState.isLast = isFirstRound ? (gameState.direction === -1 && gameState.roundCards <= 1) : false;
    if (!isFirstRound) {
        // 1. Move the card count based on direction
        gameState.roundCards += gameState.direction;
        gameState.isLast = (gameState.direction === -1 && gameState.roundCards <= 1); // the 1-card round on the way down ends the cycle

        // 2. Check if we hit the boundaries to flip direction
        if (gameState.direction === 1 && gameState.roundCards >= gameState.maxCards) {
            // We reached the top, now prepare to go down
            gameState.direction = -1;
        } 
        else if (gameState.direction === -1 && gameState.roundCards <= 1) {
            // We reached the bottom (1 card), now prepare to go up
            gameState.direction = 1;
        }
        else if (gameState.direction === -1 && gameState.roundCards <= gameState.startCards && gameState.startCards === gameState.maxCards) {
             // Special case: if we started at max, went down to 1, and now back at max
             // You can choose to end the game here or let it loop.
        }
    }

    // Dealer rotates
    if (gameState.currentRound === 1) {
        gameState.dealerIndex = gameState.numPlayers - 1;
    } else {
        gameState.dealerIndex = (gameState.dealerIndex + 1) % gameState.numPlayers;
    }

    gameState.bids = Array(gameState.numPlayers).fill(null);
    gameState.results = Array(gameState.numPlayers).fill(null);
    gameState.bidsLocked = false;

    saveToLocalStorage();
    refreshUI();
}

function refreshUI() {
    // 1. Header Info (Keep your existing code here)
    const joker = SUITS[(gameState.currentRound - 1) % SUITS.length];
    document.getElementById("roundBadge").innerText = `Round ${gameState.currentRound}`;
    document.getElementById("cardsInfo").innerText = `Cards: ${gameState.roundCards}` + ((gameState.decks || 1) > 1 ? ` · ${gameState.decks} decks` : "");
    
    const suitEl = document.getElementById("jokerSuit");
    suitEl.innerText = joker;
    suitEl.style.color = SUIT_COLORS[joker[0]];
    document.getElementById("dealerName").innerText = gameState.players[gameState.dealerIndex].name;

    // --- NEW LOCK LOGIC START ---
    if (gameState.isFinished) {
        // Hide all input panels
        document.getElementById('bidsPanel').style.display = 'none';
        document.getElementById('resultsPanel').style.display = 'none';
        document.getElementById('btnEndGame').style.display = 'none'; 
        
        // Update status text
        const statusEl = document.querySelector('.status');
        if (statusEl) statusEl.innerHTML = "<strong style='color:var(--good)'>🏆 Match Finished</strong>";
        
        updateScoreTable();
        return; // STOP execution here so panels don't get turned back on below
    }
    // --- NEW LOCK LOGIC END ---

    // 2. Existing Visibility Logic (for active games)
    document.getElementById('bidsPanel').style.display = 'block';
    document.getElementById('resultsPanel').style.display = gameState.bidsLocked ? 'block' : 'none';
    document.getElementById('btnConfirmBids').disabled = !gameState.bids.every(b => b !== null);
    document.getElementById('btnEndGame').style.display = 'block';

    renderBiddingList();
    renderResultsList();
    updateScoreTable();
}

// 6. BIDDING SYSTEM (tap a number — no typing, no pop-ups)
function renderBiddingList() {
    const container = document.getElementById("orderList");
    container.innerHTML = "";
    const n = gameState.numPlayers;
    const order = Array.from({ length: n }, (_, i) => (gameState.dealerIndex + 1 + i) % n);
    const f = dealerRestriction(gameState.bids, gameState.roundCards, gameState.dealerIndex);
    const activeIdx = order.find(i => gameState.bids[i] === null);

    order.forEach((pIdx, pos) => {
        const isLast = (pos === n - 1);
        const bid = gameState.bids[pIdx];
        const div = document.createElement("div");
        div.className = `player-line chips-line ${(pIdx === activeIdx && !gameState.bidsLocked) ? 'active' : ''}`;
        div.innerHTML = `
            <span class="player-name">${pos + 1}. ${esc(gameState.players[pIdx].name)}${isLast ? ' <span class="tagd">dealer · last</span>' : ''}</span>
            <span class="player-meta small bidval">${bid === null ? '—' : 'bid ' + bid}</span>`;
        const chips = makeChips(bid, gameState.roundCards, isLast ? f.val : -1, v => setBid(pIdx, v));
        if (gameState.bidsLocked) chips.querySelectorAll('button').forEach(b => b.disabled = true);
        div.appendChild(chips);
        if (isLast && !gameState.bidsLocked && f.val !== null && f.val >= 0 && f.val <= gameState.roundCards) {
            const note = document.createElement('span');
            note.className = 'player-meta small restrict'; note.textContent = `Restriction: cannot bid ${f.val}`;
            div.appendChild(note);
        }
        container.appendChild(div);
    });
}

function setBid(pIdx, v) {
    gameState.bids[pIdx] = v;
    // if an earlier bid changed and the dealer's bid is now forbidden, clear it
    const f = dealerRestriction(gameState.bids, gameState.roundCards, gameState.dealerIndex);
    if (f.idx !== pIdx && f.val !== null && gameState.bids[f.idx] === f.val) gameState.bids[f.idx] = null;
    saveToLocalStorage();
    refreshUI();
}

function confirmBids() {
    gameState.bidsLocked = true;
    // Pre-fill results with bids as a shortcut
    gameState.results = [...gameState.bids];
    saveToLocalStorage();
    refreshUI();
}

function clearBids() {
    gameState.bids = Array(gameState.numPlayers).fill(null);
    gameState.bidsLocked = false;
    refreshUI();
}

// 7. RESULTS & SCORING
function renderResultsList() {
    const container = document.getElementById("resultsList");
    container.innerHTML = "";
    if (!gameState.bidsLocked) return;

    gameState.players.forEach((player, i) => {
        const div = document.createElement("div");
        div.className = "player-line chips-line";
        const pts = calcPoints(gameState.bids[i], gameState.results[i]);
        div.innerHTML = `
            <span class="player-name">${esc(player.name)} (Bid: ${gameState.bids[i]})</span>
            <span class="player-meta small ${pts >= 0 ? 'positive' : 'negative'}">${pts > 0 ? '+' + pts : pts} pts</span>`;
        div.appendChild(makeChips(gameState.results[i], gameState.roundCards, -1, v => { gameState.results[i] = v; renderResultsList(); }));
        container.appendChild(div);
    });
    validateResultsSum();
}

window.adjustResult = function(idx, delta) {
    let newVal = (gameState.results[idx] || 0) + delta;
    if (newVal >= 0 && newVal <= gameState.roundCards) {
        gameState.results[idx] = newVal;
        document.getElementById(`res_input_${idx}`).value = newVal;
        validateResultsSum();
    }
};

function validateResultsSum() {
    const total = gameState.results.reduce((a, b) => a + (b || 0), 0);
    const btn = document.getElementById('btnSaveResults');
    const required = gameState.roundCards;
    
    // Always keep it enabled so the click event can trigger the alert
    btn.disabled = false; 

    if (total === required) {
        btn.style.background = "var(--good)"; // Green/Success color
        btn.style.opacity = "1";
        btn.innerText = "Save & Next Round";
    } else {
        btn.style.background = "var(--bad)"; // Red/Warning color
        btn.style.opacity = "0.7";
        btn.innerText = `Need ${required} tricks (Current: ${total})`;
    }
}

function saveRoundResults() {
    const totalWon = gameState.results.reduce((a, b) => a + (Number(b) || 0), 0);
    const required = gameState.roundCards;

    // 1. Trigger the popup ONLY when they try to save
    if (totalWon !== required) {
        alert(`🚨 Total tricks must be exactly ${required}.\nYou currently have ${totalWon}.\n\nPlease adjust the tricks before saving.`);
        return; // Stop the save process
    }
   
    const roundPoints = gameState.players.map((_, i) => {
        const bid = gameState.bids[i];
        const won = gameState.results[i];
        return calcPoints(bid, won);
    });

    roundPoints.forEach((pts, i) => { gameState.players[i].total += pts; });
    gameState.history.push(roundPoints);
    (gameState.rounds = gameState.rounds || []).push({
        round: gameState.currentRound, cards: gameState.roundCards, dealer: gameState.dealerIndex, direction: gameState.direction,
        isLast: !!gameState.isLast, bids: [...gameState.bids], results: [...gameState.results]
    });
    saveToLocalStorage();

    if (gameState.isLast && confirm("🎉 That was the final round of the cycle!\nShow the winner now?  (Cancel = keep playing)")) {
        endGame(true);
        return;
    }

    const isAuto = document.getElementById('autoNext').checked;
    
    if (isAuto) {
        nextRound();
    } else {
        if (confirm("Round Saved! Proceed to next?")) {
            nextRound();
        } else {
            refreshUI();
        }
    }
}
// 8. SCOREBOARD TABLE
function updateScoreTable() {
    const table = document.getElementById("scoreTable");
    const roundCount = document.getElementById("roundCount");
    roundCount.innerText = gameState.currentRound - 1; // Show completed rounds
    if (!table) return;

    let html = `<thead><tr><th>Round</th>`;
    gameState.players.forEach(p => html += `<th>${esc(p.name)}</th>`);
    html += `</tr></thead><tbody>`;

    gameState.history.forEach((round, rIdx) => {
        const editable = gameState.rounds && gameState.rounds[rIdx] && !gameState.isFinished;
        html += `<tr class="${editable ? 'clickable' : ''}" data-round="${rIdx}"><td>R${rIdx + 1}</td>`;
        round.forEach(pts => {
            const cls = pts >= 0 ? 'positive' : 'negative';
            html += `<td class="${cls}">${pts > 0 ? '+' + pts : pts}</td>`;
        });
        html += `</tr>`;
    });
    html += `</tbody>`;
    // (totals stay hidden on purpose — they are revealed when the match is finished)
    table.innerHTML = html;
    table.querySelectorAll('tr.clickable').forEach(tr => { tr.onclick = () => openEdit(+tr.dataset.round); });
    const eb = byId('btnEditLast');
    if (eb) eb.disabled = !(gameState.rounds && gameState.rounds.length) || gameState.isFinished;
}

// 9. END GAME
function endGame(isReview = false) {
    if (!isReview && !confirm("Finish this match and crown the winner?")) return;

    if (isReview) {
        gameState.isFinished = true;
        saveToLocalStorage();
    }

    const standings = [...gameState.players].sort((a, b) => b.total - a.total);
    const winner = standings[0];

    const screen = document.getElementById('celebrationScreen');
    const standingsBox = document.getElementById('finalStandings');
    const winnerNameLabel = document.getElementById('winnerName');
    
    standingsBox.innerHTML = "";
    winnerNameLabel.innerText = winner.name;
    screen.style.display = 'flex';

    standings.forEach((p, i) => {
        const row = document.createElement('div');
        row.className = 'final-row';
        row.style.cssText = "display:flex; justify-content:space-between; padding:12px; background:rgba(255,255,255,0.05); margin-bottom:8px; border-radius:8px; opacity:0;";
        row.innerHTML = `<span>${i + 1}. ${p.name}</span> <strong>${p.total} pts</strong>`;
        standingsBox.appendChild(row);
    });

    // GSAP Timeline
    const tl = gsap.timeline();
    tl.fromTo("#winnerContent", { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5 });
    tl.fromTo(".trophy", { rotation: -45, scale: 0 }, { rotation: 0, scale: 1, duration: 0.8, ease: "back.out(2)" });
    tl.to(".final-row", { opacity: 1, x: 0, stagger: 0.1, duration: 0.4 });

    // Confetti Blast!
    confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#f97316', '#3b82f6', '#22c55e']
    });
}
function animateHomePage() {
    // 1. Prepare elements (Hide them instantly before animation starts)
    gsap.set("#homeScreen", { opacity: 1 }); // Container visible
    gsap.set(".home-anim", { opacity: 0, y: -20 }); // Panels hidden and up
    gsap.set(".history-item", { opacity: 0, x: -30 }); // Items hidden and left

    const tl = gsap.timeline();

    // 2. Animate the main panels (Header & Setup)
    tl.to(".home-anim", {
        opacity: 1,
        y: 0,
        stagger: 0.15,
        duration: 0.6,
        ease: "power2.out"
    });

    // 3. ONLY THEN animate the history items
    // This 'stagger' starts after the panels are in place
    tl.to(".history-item", {
        opacity: 1,
        x: 0,
        stagger: 0.08,
        duration: 0.4,
        ease: "power1.out"
    }, "-=0.2"); // Start slightly before the panel finishes for smoothness

    // 4. Logo Pulse
    tl.to(".logo-circle", {
        scale: 1.05,
        duration: 0.8,
        yoyo: true,
        repeat: 1,
        ease: "sine.inOut"
    }, "<"); // Run at the same time as history animation
}
// function createFloatingSuits() {
//     const container = document.getElementById('bg-elements');
//     if (!container) return;
    
//     container.innerHTML = ""; // Clear any old ones
//     const suits = ['♠', '♥', '♣', '♦'];
    
//     // Create 20 suits for a fuller look
//     for (let i = 0; i < 20; i++) {
//         const div = document.createElement('div');
//         div.className = 'floating-suit';
//         div.innerText = suits[Math.floor(Math.random() * suits.length)];
        
//         // Random styles
//         const size = Math.random() * 30 + 20;
//         div.style.cssText = `
//             position: absolute;
//             font-size: ${size}px;
//             color: rgba(255, 255, 255, 0.07);
//             left: ${Math.random() * 100}%;
//             top: ${Math.random() * 100}%;
//             z-index: -1;
//         `;
        
//         container.appendChild(div);

//         // Continuous floating animation
//         gsap.to(div, {
//             x: "random(-150, 150)",
//             y: "random(-150, 150)",
//             rotation: "random(-360, 360)",
//             duration: "random(15, 25)",
//             repeat: -1,
//             yoyo: true,
//             ease: "sine.inOut"
//         });
        
//         // Extra: Subtle fade in/out pulse
//         gsap.to(div, {
//             opacity: 0.3,
//             duration: "random(2, 5)",
//             repeat: -1,
//             yoyo: true,
//             ease: "power1.inOut"
//         });
//     }
// }

// 10. EDIT ANY SAVED ROUND (bids + tricks), or re-open the last one
let editState = null;
function openEdit(idx) {
    const r = (gameState.rounds || [])[idx];
    if (!r) { alert("This round was saved by an older version, so its bids were not stored and it cannot be edited."); return; }
    editState = { idx, bids: [...r.bids], results: [...r.results], cards: r.cards, dealer: r.dealer };
    drawEdit();
    byId('editOverlay').style.display = 'flex';
}
function closeEdit() { byId('editOverlay').style.display = 'none'; editState = null; }
function drawEdit() {
    const E = editState, N = E.cards, n = gameState.numPlayers, body = byId('editBody');
    const sb = E.bids.reduce((a, b) => a + b, 0), sw = E.results.reduce((a, b) => a + b, 0), ok = (sw === N);
    const isLastRound = E.idx === gameState.rounds.length - 1;
    body.innerHTML = `<h3 style="margin:0">Edit round ${E.idx + 1} <span class="small">· ${N} cards</span></h3>
        <div class="row" style="margin:8px 0"><span class="pillx ${sb === N ? 'bad' : 'good'}">Bids ${sb} / ${N}${sb === N ? ' (not allowed in a real game)' : ''}</span>
        <span class="pillx ${ok ? 'good' : 'bad'}">Tricks ${sw} / ${N}</span></div><div id="editRows"></div>
        <div class="row" style="margin-top:10px"><button class="btn" id="editSave" ${ok ? '' : 'disabled'}>Save changes</button>
        <button class="btn ghost" id="editCancel">Cancel</button>${isLastRound ? '<button class="btn ghost" id="editRedo" style="color:#ef4444;border-color:#ef4444">↩ Redo this round</button>' : ''}</div>`;
    for (let k = 0; k < n; k++) {
        const i = (E.dealer + 1 + k) % n, pts = calcPoints(E.bids[i], E.results[i]);
        const line = document.createElement('div');
        line.className = 'player-line chips-line';
        line.innerHTML = `<span class="player-name">${esc(gameState.players[i].name)}</span><span class="player-meta small ${pts >= 0 ? 'positive' : 'negative'}">${pts > 0 ? '+' + pts : pts} pts</span><div class="small" style="width:100%">Bid</div>`;
        line.appendChild(makeChips(E.bids[i], N, -1, v => { E.bids[i] = v; drawEdit(); }));
        const t = document.createElement('div'); t.className = 'small'; t.style.width = '100%'; t.textContent = 'Tricks won'; line.appendChild(t);
        line.appendChild(makeChips(E.results[i], N, -1, v => { E.results[i] = v; drawEdit(); }));
        byId('editRows').appendChild(line);
    }
    byId('editCancel').onclick = closeEdit;
    byId('editSave').onclick = saveEdit;
    const redo = byId('editRedo'); if (redo) redo.onclick = redoLast;
}
function recomputeTotals() {
    gameState.players.forEach((p, i) => { p.total = gameState.history.reduce((s, r) => s + r[i], 0); });
}
function saveEdit() {
    const E = editState, r = gameState.rounds[E.idx];
    r.bids = [...E.bids]; r.results = [...E.results];
    gameState.history[E.idx] = r.bids.map((b, i) => calcPoints(b, r.results[i]));
    recomputeTotals(); saveToLocalStorage(); closeEdit(); refreshUI();
}
function redoLast() {
    if (!confirm("Re-open this round? Any bids you already entered for the current round will be replaced.")) return;
    const r = gameState.rounds.pop();
    gameState.history.pop(); recomputeTotals();
    Object.assign(gameState, {
        currentRound: r.round, roundCards: r.cards, dealerIndex: r.dealer, direction: r.direction, isLast: !!r.isLast,
        bids: [...r.bids], results: [...r.results], bidsLocked: true
    });
    saveToLocalStorage(); closeEdit(); refreshUI();
}
