import { MAX_CARDS, MAX_DECKS, DECK_SIZE, EXACT_BONUS } from './constants.js';
import { suitOf, rankOf } from './cards.js';

/* ---------- deck sizing ---------- */
/** Highest cards-per-player allowed for n players. */
export const maxCardsFor = n => Math.max(1, Math.min(MAX_CARDS, Math.floor(DECK_SIZE * MAX_DECKS / n)));
/** Decks needed: 1 for up to 5 players, 2+ from 6 players, more whenever n * maxCards needs it. */
export const decksFor = (n, maxCards) => Math.min(MAX_DECKS, Math.max(n >= 6 ? 2 : 1, Math.ceil(n * maxCards / DECK_SIZE)));

/* ---------- round progression (cards go up to max, then back down to 1) ---------- */
export function firstRound(start, max) {
  const dir = start >= max ? -1 : 1;
  return { cards: start, dir, last: dir === -1 && start <= 1 };
}
export function nextRound({ cards, dir }, max) {
  cards += dir;
  const last = dir === -1 && cards <= 1;          // the 1-card round on the way down ends the game
  if (dir === 1 && cards >= max) dir = -1; else if (dir === -1 && cards <= 1) dir = 1;
  return { cards, dir, last };
}
export function cycleLength(start, max) {
  let s = firstRound(start, max), n = 1;
  while (!s.last && n < 1000) { s = nextRound(s, max); n++; }
  return n;
}
export const trumpOf = round => (round - 1) % 4;

/* ---------- bidding ---------- */
export const biddingOrder = (dealer, n) => Array.from({ length: n }, (_, k) => (dealer + 1 + k) % n);
/** The number the dealer (last bidder) may NOT bid. */
export const forbiddenBid = (cards, othersSum) => cards - othersSum;

/* ---------- scoring ---------- */
export const pointsFor = (bid, won) => bid === won ? bid + EXACT_BONUS : bid === 0 ? -won : -bid;

/* ---------- tricks ---------- */
/** Does card c beat the current winning card w? Same suit: higher or EQUAL rank wins (later identical card wins). */
export const beats = (c, w, trump) => {
  const a = suitOf(c), b = suitOf(w);
  return a === b ? rankOf(c) >= rankOf(w) : a === trump;
};
export function trickWinner(trick, trump) {
  let w = trick[0];
  for (let i = 1; i < trick.length; i++) if (beats(trick[i].c, w.c, trump)) w = trick[i];
  return w;
}
export function legalCards(hand, leadSuit) {
  if (leadSuit == null) return hand;
  const f = hand.filter(c => suitOf(c) === leadSuit);
  return f.length ? f : hand;
}
