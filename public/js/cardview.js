import { RANKS, SUITS } from '../shared/constants.js';
import { suitOf, rankOf, isRed } from '../shared/cards.js';

export const cardHTML = (c, up) => `<div class="card${up ? ' up' : ''}"><div class="in"><div class="b"></div><div class="f ${isRed(c) ? 'r' : ''}"><div class="k">${RANKS[rankOf(c)]}<small>${SUITS[suitOf(c)]}</small></div><div class="c">${SUITS[suitOf(c)]}</div></div></div></div>`;
export const cardEl = (c, up) => { const t = document.createElement('div'); t.innerHTML = cardHTML(c, up); return t.firstChild; };
