import { maxCardsFor, decksFor, firstRound, nextRound, pointsFor, biddingOrder, forbiddenBid, cycleLength } from '../../shared/rules.js';

/** Pure helpers around a game object G (no DOM). */
export function newGame({ names, start, max, hide }) {
  const n = names.length, cap = maxCardsFor(n); max = Math.min(max, cap); start = Math.min(start, cap);
  const fr = firstRound(start, max);
  return { id: Date.now(), names, n, start, max, decks: decksFor(n, Math.max(start, max)), hide: !!hide, cards: fr.cards, dir: fr.dir, last: fr.last,
    round: 1, dealer: n - 1, rounds: [], bids: Array(n).fill(null), won: null, stage: 'bid', finished: false };
}
export const restart = G => newGame({ names: G.names, start: G.start, max: G.max, hide: G.hide });
export const decksOf = G => G.decks || decksFor(G.n, Math.max(G.start, G.max));
export const totalRounds = G => cycleLength(G.start, G.max);
export const points = (r, i) => pointsFor(r.bids[i], r.won[i]);
export const totals = G => G.names.map((_, i) => G.rounds.reduce((s, r) => s + points(r, i), 0));
export const hits = (G, i) => G.rounds.filter(r => r.bids[i] === r.won[i]).length;
export const streak = (G, i) => { let s = 0; for (let k = G.rounds.length - 1; k >= 0 && G.rounds[k].bids[i] === G.rounds[k].won[i]; k--) s++; return s; };
export const sum = a => a.reduce((s, x) => s + (x || 0), 0);
export const order = (G, dealer = G.dealer) => biddingOrder(dealer, G.n);
/** Which number is the dealer (last bidder) not allowed to bid? v = -1 while others are still bidding. */
export function dealerForbid(G, bids = G.bids, cards = G.cards, dealer = G.dealer) {
  const o = order(G, dealer), last = o[G.n - 1];
  if (o.slice(0, -1).some(i => bids[i] == null)) return { i: last, v: -1 };
  return { i: last, v: forbiddenBid(cards, sum(o.slice(0, -1).map(i => bids[i]))) };
}
export function commitRound(G) {
  G.rounds.push({ round: G.round, cards: G.cards, dealer: G.dealer, dir: G.dir, last: G.last, bids: [...G.bids], won: [...G.won] });
}
export function advance(G) {
  Object.assign(G, nextRound({ cards: G.cards, dir: G.dir }, G.max));
  G.round++; G.dealer = (G.dealer + 1) % G.n; G.bids = Array(G.n).fill(null); G.won = null; G.stage = 'bid';
}
export function reopenLast(G) {
  const r = G.rounds.pop();
  Object.assign(G, { round: r.round, cards: r.cards, dealer: r.dealer, dir: r.dir, last: r.last, bids: [...r.bids], won: [...r.won], stage: 'won' });
}
