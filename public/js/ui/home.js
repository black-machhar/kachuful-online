import { $, toast } from '../dom.js';
import { send, token, rejoin } from '../net.js';
import { MIN_PLAYERS, MAX_PLAYERS } from '../../shared/constants.js';
import { updateDeckInfo } from './lobby.js';

const showForm = on => { $('modes').hidden = on; $('oform').hidden = !on; };
const askName = () => { const n = $('name').value.trim(); if (!n) { toast('Please enter your name'); return null; } localStorage.kname = n; return n; };

export function initHome() {
  $('name').value = localStorage.kname || '';
  $('mOnline').onclick = () => showForm(true); $('bk').onclick = () => showForm(false);
  $('create').onclick = () => { const n = askName(); if (n) send({ t: 'create', name: n, token }); };
  $('join').onclick = () => {
    const n = askName(); if (!n) return; const c = $('jcode').value.trim().toUpperCase();
    c.length === 4 ? send({ t: 'join', code: c, name: n, token }) : toast('Enter the 4-letter code');
  };
  $('start').onclick = () => send({ t: 'start', start: $('oStart').value, max: $('oMax').value });
  $('oStart').oninput = $('oMax').oninput = updateDeckInfo;
  $('limit').textContent = `${MIN_PLAYERS}–${MAX_PLAYERS} players · bots can fill empty seats`;
  const room = new URLSearchParams(location.search).get('room');          // invite link: /?room=ABCD
  if (room) { showForm(true); $('jcode').value = room.toUpperCase().slice(0, 4); }
}

/** "You were playing at table ABCD" — shown on the home screen whenever a saved table exists (e.g. after being disconnected). */
export function renderRejoin() {
  const code = localStorage.kroom, box = $('rejoin'); if (!box) return;
  box.hidden = !code; if (!code) return;
  box.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:wrap"><div><h3 style="margin:0">Your table is still open</h3><div class="mut" style="font-size:.82rem">Table <b>${code}</b> — jump back in, your seat is kept for you.</div></div><div class="row"><button id="rjb">Rejoin ▶</button><button class="g sm" id="rjx">Forget</button></div></div>`;
  $('rjb').onclick = () => { rejoin(); toast('Rejoining…'); };
  $('rjx').onclick = () => { localStorage.removeItem('kroom'); renderRejoin(); };
}
