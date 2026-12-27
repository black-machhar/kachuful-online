import { $, toast } from './dom.js';
import { st } from './store.js';
import { connect, rejoin } from './net.js';
import { initTheme, swHTML } from './theme.js';
import { muteUI } from './sound.js';
import { trayUI, showReact } from './ui/chat.js';
import { handle, view, relayout } from './ui/flow.js';
import { initHome, renderRejoin } from './ui/home.js';
import { initActions } from './actions.js';
import * as voice from './voice.js';

$('lsw').innerHTML = swHTML(); initTheme(); trayUI(); muteUI(); initHome(); initActions(); renderRejoin(); voice.initVoice();

/* A failed re-join ("room not found") is retried for ~15 s before we give up — the server may just be waking up / restoring. */
let rejoinTries = 0;
connect({
  onState: s => { rejoinTries = 0; handle(s); },
  onReact: r => showReact(r.from, r.e),
  onVoice: m => { if (m.ice) voice.onIce(m.ice); if (m.voice) voice.onVoice(m.voice); if (m.rtc) voice.onRtc(m.rtc); if (m.vleft) voice.onLeft(m.vleft); if (m.vend) voice.onEnd(); },
  onStatus: ok => { $('conn').hidden = ok; if (!ok) voice.reset(); },
  onError: m => {
    if (m.drop && localStorage.kroom && rejoinTries < 6) { rejoinTries++; setTimeout(rejoin, 2500); return; }
    voice.onError(); toast(m.err);
    if (m.drop) { localStorage.removeItem('kroom'); rejoinTries = 0; st.S = null; view('home'); toast('That table has ended — start a new one or join with a code'); }
  },
});

let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(relayout, 150); });
