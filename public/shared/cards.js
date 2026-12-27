import { DECK_SIZE, RANKS, SUITS } from './constants.js';

/** A card is an integer 0..51: suit = floor(c/13), rank = c % 13 (2..A). */
export const suitOf = c => (c / 13) | 0;
export const rankOf = c => c % 13;
export const isRed = c => suitOf(c) % 2 === 1;
export const labelOf = c => RANKS[rankOf(c)] + SUITS[suitOf(c)];

/** A shoe of `decks` decks; duplicates are allowed (identical card values). */
export const buildShoe = decks => Array.from({ length: DECK_SIZE * decks }, (_, i) => i % DECK_SIZE);

export function shuffle(a, rng = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const sortHand = h => h.sort((a, b) => suitOf(a) - suitOf(b) || rankOf(b) - rankOf(a));
