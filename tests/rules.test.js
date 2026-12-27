import test from 'node:test';
import assert from 'node:assert/strict';
import { decksFor, maxCardsFor, firstRound, nextRound, cycleLength, pointsFor, trickWinner, legalCards, forbiddenBid, biddingOrder } from '../public/shared/rules.js';
import { buildShoe } from '../public/shared/cards.js';

const card = (suit, rank) => suit * 13 + rank;

test('deck sizing: more decks as players grow, up to 20 players', () => {
  assert.equal(decksFor(4, 7), 1);
  assert.equal(decksFor(5, 10), 1);
  assert.equal(decksFor(5, 13), 2);             // 65 cards needed
  assert.equal(decksFor(6, 7), 2);              // 6+ players always use 2 decks
  assert.equal(decksFor(20, 7), 3);             // 140 cards -> 3 decks
  assert.equal(decksFor(20, 13), 5);            // 260 cards -> 5 decks
  assert.equal(maxCardsFor(20), 13);
  for (let n = 3; n <= 20; n++) { const m = maxCardsFor(n); assert.ok(n * m <= 52 * decksFor(n, m), `enough cards for ${n} players`); }
  assert.equal(buildShoe(3).length, 156);
});

test('round cycle goes up to max then down and ends on the 1-card round', () => {
  assert.equal(cycleLength(1, 7), 13);
  assert.equal(cycleLength(1, 2), 3);
  assert.equal(cycleLength(1, 1), 1);
  assert.equal(cycleLength(5, 5), 5);           // start>=max: straight down to 1
  const seq = []; let s = firstRound(1, 3); seq.push(s.cards);
  while (!s.last) { s = nextRound(s, 3); seq.push(s.cards); }
  assert.deepEqual(seq, [1, 2, 3, 2, 1]);
});

test('scoring: exact = bid+10, miss = -bid, zero bid with tricks = -tricks', () => {
  assert.equal(pointsFor(3, 3), 13); assert.equal(pointsFor(0, 0), 10);
  assert.equal(pointsFor(3, 2), -3); assert.equal(pointsFor(0, 2), -2);
});

test('trick winner: trump beats lead suit; identical cards -> the LAST played wins', () => {
  const trump = 3;
  assert.equal(trickWinner([{ p: 0, c: card(0, 12) }, { p: 1, c: card(3, 0) }], trump).p, 1);   // low trump beats ace
  assert.equal(trickWinner([{ p: 0, c: card(0, 5) }, { p: 1, c: card(1, 12) }], trump).p, 0);   // off-suit never wins
  assert.equal(trickWinner([{ p: 0, c: card(3, 12) }, { p: 1, c: card(3, 12) }], trump).p, 1);  // two aces of hearts
  assert.equal(trickWinner([{ p: 0, c: card(0, 9) }, { p: 1, c: card(0, 9) }, { p: 2, c: card(0, 4) }], trump).p, 1);
});

test('follow suit and bidding helpers', () => {
  const hand = [card(0, 1), card(1, 2), card(0, 7)];
  assert.deepEqual(legalCards(hand, 0), [card(0, 1), card(0, 7)]);
  assert.deepEqual(legalCards(hand, 2), hand);
  assert.equal(forbiddenBid(5, 3), 2);
  assert.deepEqual(biddingOrder(2, 4), [3, 0, 1, 2]);
});
