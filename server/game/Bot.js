import { suitOf, rankOf } from '../../public/shared/cards.js';
import { legalCards, beats, trickWinner } from '../../public/shared/rules.js';

/**
 * Bot brain. It plays like a careful human: it counts the cards already played (room.seen), estimates how
 * likely each card is to win a trick, bids that number, and then plays to land EXACTLY on its bid —
 * winning tricks while it still needs them and ducking once it has enough.
 * It only uses information a real player has (own hand + cards already shown).
 */
const strength = (c, trump) => (suitOf(c) === trump ? 100 : 0) + rankOf(c);
const BID_SCALE = .9;   // < 1 = slightly cautious bidder (tuned by playing bots against each other)
const count = (arr, v) => arr.reduce((n, x) => n + (x === v), 0);

/** copies of card value c that are still hidden from p (not in p's hand, not yet played) */
const unseen = (room, p, c) => Math.max(0, room.decks - room.seen[c] - count(p.hand, c));
/** weighted number of hidden cards that could beat c (an equal card played later also beats it → counts half) */
function threats(room, p, c) {
  const s = suitOf(c), r = rankOf(c); let t = 0;
  for (let k = r + 1; k < 13; k++) t += unseen(room, p, s * 13 + k);
  return t + unseen(room, p, c) * .5;
}
const hiddenTotal = (room, p) => Math.max(1, room.decks * 52 - room.seen.reduce((a, b) => a + b, 0) - p.hand.length);
/** chance that one given opponent holds a trump while being void in suit s (and so can trump in) */
const trumpIn = left => Math.pow(.75, left) * (1 - Math.pow(.75, left));

/** Expected number of tricks this hand wins → the bid. */
export function botBid(room, p, rng = room.rng) {
  const n = room.players.length, cards = room.cards, trump = room.trump;
  const q = ((n - 1) * cards) / hiddenTotal(room, p);                       // a hidden card sits in an opponent's hand with this chance
  const nobodyTrumps = Math.pow(1 - trumpIn(cards), n - 1);
  const led = 1 - Math.pow(.75, cards) * (1 - 1 / n);                        // chance the suit gets led at some point
  let e = 0;
  for (const c of p.hand) {
    let pw = Math.pow(1 - q, threats(room, p, c) * .85);
    if (suitOf(c) !== trump) pw *= nobodyTrumps * led;
    e += pw;
  }
  let v = Math.max(0, Math.min(cards, Math.round(e * BID_SCALE + (rng() - .5) * .3)));
  if (p.id === room.dealer && v === room.forbidFor(p)) {                    // dealer may not make the total equal the card count
    const up = v + 1 <= cards, down = v - 1 >= 0;
    v = up && (!down || e - v > 0) ? v + 1 : v - 1;
  }
  return v;
}

export function botPlay(room, p) {
  const trump = room.trump, trick = room.trick, left = p.hand.length, need = p.bid - p.won;
  const legal = legalCards(p.hand, room.lead);
  const w = trick.length ? trickWinner(trick, trump) : null;
  const asc = [...legal].sort((a, b) => strength(a, trump) - strength(b, trump));
  if (asc.length === 1) return asc[0];

  // chance that nobody still to play beats card c
  const waiting = room.players.filter(q => q.id !== p.id && !trick.some(t => t.p === q.id));
  const qAfter = waiting.reduce((s, q) => s + q.hand.length, 0) / hiddenTotal(room, p);
  const trumpRisk = Math.pow(1 - trumpIn(left), waiting.length);
  const pSafe = c => Math.pow(1 - qAfter, threats(room, p, c) * .85) * (suitOf(c) === trump ? 1 : trumpRisk);
  const wins = c => (w ? beats(c, w.c, trump) : true);
  const best = list => list.reduce((a, b) => (pSafe(b) > pSafe(a) + 1e-9 || (Math.abs(pSafe(b) - pSafe(a)) < 1e-9 && strength(b, trump) < strength(a, trump)) ? b : a));
  const loseBest = () => asc.reduce((a, b) => (threats(room, p, b) > threats(room, p, a) ? b : a));   // the card most certain to lose

  if (need <= 0) {                                                            // bid reached: stop winning
    if (!w) return loseBest();
    const safe = asc.filter(c => !wins(c));
    return safe.length ? safe[safe.length - 1] : asc[0];                     // dump the highest card that still loses; if forced to win, win as cheaply as possible
  }
  const desperate = need >= left;                                             // must win every remaining trick
  if (!w) {                                                                   // leading
    if (desperate || need / left >= .5) return best(asc);                     // lead the most certain winner
    return loseBest();                                                        // can afford to lose this one
  }
  const winners = asc.filter(wins);
  if (!winners.length) return asc[0];                                         // cannot win → throw the lowest card
  if (waiting.length === 0) return winners[0];                                // last to play: cheapest winning card
  if (desperate) return best(winners);
  const sure = winners.filter(c => pSafe(c) >= .55);
  if (sure.length) return sure[0];                                            // cheap and reasonably safe win
  return need / left >= .6 ? best(winners) : (asc.filter(c => !wins(c)).pop() || winners[0]);
}
