import { legalCards, forbiddenBid } from '../../public/shared/rules.js';

/** What one player is allowed to see. Totals/history stay hidden until the game is finished. */
export function viewFor(room, p) {
  const fin = room.phase === 'finished';
  const myTurn = room.turn === p.id;
  const legal = room.phase === 'playing' && myTurn ? legalCards(p.hand, room.lead) : [];
  return {
    code: room.code, seq: room.seq, phase: room.phase, me: p.id, host: room.host === p.token,
    round: room.round, cards: room.cards, trump: room.trump, dealer: room.dealer, turn: room.turn,
    trick: room.trick, trickNo: room.trickNo, winner: room.winner, dealId: room.dealId, msg: room.msg,
    hand: p.hand, legal, start: room.start, max: room.max, decks: room.decks,
    lastTrick: room.lastTrick || null, early: !!room.early, history: fin ? room.history : [],
    forbid: room.phase === 'bidding' && myTurn && p.id === room.dealer ? room.forbidFor(p) : -1,
    players: room.players.map(q => ({
      name: q.name, av: q.av, bot: q.bot, bid: q.bid, won: q.won, n: q.hand.length,
      on: q.bot || !!q.conn, vid: room.voice.has(q) ? q.vid : 0, ready: !!q.bot || !!q.ready, total: fin ? q.total : null,
    })),
  };
}
export { forbiddenBid };
