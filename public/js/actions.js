import { $, toast } from './dom.js';
import { st } from './store.js';
import { send } from './net.js';
import { setTheme, setUI, toggleUI, popHTML, currentTable } from './theme.js';
import { toggleMute } from './sound.js';
import { setTab, toggleTray, hideTray } from './ui/chat.js';
import { overlay } from './ui/overlays.js';
import { inviteLink } from './ui/lobby.js';
import { leave } from './ui/flow.js';
import { toggle as voiceToggle, mutePeer } from './voice.js';

/** One delegated click handler: every button declares what it does with data-x="…". */
const ACTIONS = {
  guide: () => { st.panel = 'guide'; overlay(); },
  menu: () => { st.panel = 'menu'; overlay(); },
  close: () => { st.panel = null; overlay(); },
  last: () => { if (st.S && st.S.lastTrick) { st.panel = 'last'; overlay(); } },
  react: () => toggleTray(),
  rtab: t => setTab(t.dataset.k),
  rx: t => { send({ t: 'react', e: t.dataset.e }); hideTray(); },
  mute: () => toggleMute(),
  vmic: () => voiceToggle(),
  pmute: t => mutePeer(+t.dataset.v),
  tb: t => setTheme(t.dataset.k),
  pal: () => { $('thm').innerHTML = popHTML(); setUI(document.documentElement.dataset.th); setTheme(currentTable()); $('thm').hidden = !$('thm').hidden; },
  ui: t => setUI(t.dataset.k),
  uitoggle: () => toggleUI(),
  leave: () => leave(),
  abort: () => { if (confirm('End the game now and show the winner?')) { st.panel = null; st.ovKey = ''; send({ t: 'abort' }); } },
  ready: () => send({ t: 'ready' }),
  copy: () => { navigator.clipboard && navigator.clipboard.writeText(inviteLink()).then(() => toast('Link copied — send it to your friends'), () => toast(inviteLink())); },
  share: () => {
    const d = { title: 'Kachuful', text: `Join my Kachuful table! Code: ${st.S.code}`, url: inviteLink() };
    navigator.share ? navigator.share(d).catch(() => {}) : window.open('https://wa.me/?text=' + encodeURIComponent(d.text + ' ' + d.url));
  },
  qr: () => { $('qrbox').hidden = !$('qrbox').hidden; },
};

export function initActions() {
  document.addEventListener('click', e => {
    if (!e.target.closest('#thm,[data-x=pal]')) $('thm').hidden = true;      // click outside closes the theme popover
    const t = e.target.closest('[data-x]'); if (!t) return;
    const fn = ACTIONS[t.dataset.x]; if (fn) fn(t);
  });
}
