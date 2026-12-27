/** Single mutable client state (kept in one object so modules can share it without globals). */
export const st = {
  S: null,            // latest server view of the table
  sel: null,          // index of the raised card in my hand
  anim: false,        // deal animation running
  lastDeal: null, lastPhase: '', wasMine: false, prev: null,
  seen: new Set(), collected: new Set(), armed: new Set(), flash: {},
  panel: null, ovKey: '', qrFor: '',
  GEO: null, LGEO: null,   // table geometry (game / lobby)
};
