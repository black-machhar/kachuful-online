/**
 * Push-to-talk voice chat (up to 8 people). Audio goes peer-to-peer over WebRTC; the server only keeps the
 * roster and relays the connection messages. Privacy rules: the mic is only requested when the player taps 🎙 AND confirms
 * (asked every single time), it is only available while a game is running, and it is released the moment the game ends,
 * the player leaves the table, the connection drops or the tab is closed.
 */
import { $, toast } from './dom.js';
import { st } from './store.js';
import { send } from './net.js';

let me = 0, ice = [], local = null, pending = false, holding = false, actx = null, poll = null, lan = null, lbuf = null, selfMute = false;
let mode = (() => { try { return localStorage.kmic === 'open' ? 'open' : 'ptt'; } catch { return 'ptt'; } })();   // 'ptt' = hold to talk, 'open' = mic always on
const peers = new Map();            // vid → { pc, audio, an, buf, queue:[ice], ready }
const speaking = new Set(), muted = new Set();

export const active = () => !!me;

/* ---------- joining / leaving ---------- */
export async function toggle() { return me || pending ? leave() : join(); }

async function join() {
  if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return toast('Voice needs HTTPS and a recent browser');
  if (!inGame(st.S)) return toast('Voice chat opens when the game starts');
  if (!confirm('Turn on your microphone for voice chat?\n\n• It is only on during this game.\n• It switches off automatically when the game ends or you leave the table.\n• Other players in the game will hear you.')) return;   // asked every time
  pending = true; paint();
  try { local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch { pending = false; paint(); return toast('Microphone permission was denied'); }
  actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.();
  try { lan = actx.createAnalyser(); lan.fftSize = 512; lbuf = new Uint8Array(lan.fftSize); actx.createMediaStreamSource(local).connect(lan); } catch { lan = null; }
  selfMute = false; applyMic();
  send({ t: 'vjoin' });
}
export function leave() { if (me || pending) send({ t: 'vleave' }); reset(); }

/** Drop everything local (also used when the socket drops: the server removes us from the roster itself). */
export function reset() {
  holding = false; me = 0; pending = false; lan = null;
  for (const id of [...peers.keys()]) closePeer(id);
  local?.getTracks().forEach(t => t.stop()); local = null; speaking.clear(); clearInterval(poll); poll = null; paint(); markTalk();
}
/** After every state push: if the server no longer lists us in voice, clean up. */
const inGame = S => !!S && ['bidding', 'playing', 'trickEnd', 'roundEnd'].includes(S.phase);
export function sync(S) {
  if ((me || pending) && (!inGame(S) || (me && !S.players.some(p => p.vid === me)))) { const was = !!me; reset(); if (was && !inGame(S)) toast('🎙 Game over — microphone turned off'); }
  else markTalk();
}
/** Server says voice is over (game ended / back to lobby). */
export function onError() { if (pending && !me) reset(); }
export function onEnd() { if (me || pending) { reset(); toast('🎙 Game over — microphone turned off'); } }

/* ---------- server messages ---------- */
export function onIce(list) { if (Array.isArray(list)) ice = list; }
export function onVoice({ id, peers: others }) {
  me = id; pending = false; paint();
  others.forEach(pid => { const p = mkPeer(pid); p.pc.createOffer().then(o => p.pc.setLocalDescription(o)).then(() => send({ t: 'rtc', to: pid, d: { sdp: p.pc.localDescription } })).catch(() => {}); });
  poll = poll || setInterval(measure, 140); toast('🎙 Voice on — hold the talk button to speak');
}
export async function onRtc({ from, d }) {
  if (!me || !d) return; const p = mkPeer(from);
  try {
    if (d.sdp) {
      await p.pc.setRemoteDescription(d.sdp); p.ready = true;
      for (const c of p.queue.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
      if (d.sdp.type === 'offer') { await p.pc.setLocalDescription(await p.pc.createAnswer()); send({ t: 'rtc', to: from, d: { sdp: p.pc.localDescription } }); }
    } else if (d.ice) { p.ready ? await p.pc.addIceCandidate(d.ice).catch(() => {}) : p.queue.push(d.ice); }
  } catch { /* a bad message from one peer must never break the game */ }
}
export function onLeft(vid) { closePeer(vid); markTalk(); }

/* ---------- peers ---------- */
function mkPeer(id) {
  if (peers.has(id)) return peers.get(id);
  const pc = new RTCPeerConnection({ iceServers: ice }), p = { pc, queue: [], ready: false, audio: null, an: null, buf: null };
  local?.getTracks().forEach(t => pc.addTrack(t, local));
  pc.onicecandidate = e => { if (e.candidate) send({ t: 'rtc', to: id, d: { ice: e.candidate } }); };
  pc.ontrack = e => {
    const a = new Audio(); a.autoplay = true; a.srcObject = e.streams[0]; a.muted = muted.has(id); p.audio = a; a.play?.().catch(() => {});
    try { const an = actx.createAnalyser(); an.fftSize = 512; actx.createMediaStreamSource(e.streams[0]).connect(an); p.an = an; p.buf = new Uint8Array(an.fftSize); } catch { /* no speaking indicator */ }
  };
  pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) closePeer(id); };
  peers.set(id, p); return p;
}
function closePeer(id) {
  const p = peers.get(id); if (!p) return; peers.delete(id); speaking.delete(id);
  try { p.pc.close(); } catch { /* already closed */ } if (p.audio) { p.audio.srcObject = null; }
}
export function mutePeer(id) {
  muted.has(id) ? muted.delete(id) : muted.add(id); const p = peers.get(id); if (p?.audio) p.audio.muted = muted.has(id);
  toast(muted.has(id) ? '🔇 Muted for you' : '🔊 Unmuted'); markTalk();
}

/* ---------- push to talk ---------- */
/** Is my microphone currently sending? (hold-to-talk: only while held · open mic: unless I muted myself) */
const live = () => mode === 'open' ? !selfMute : holding;
function applyMic() {
  local?.getAudioTracks().forEach(t => { t.enabled = live(); });
  const t = $('ptt'); if (!t) return;
  t.classList.toggle('on', !!me && live()); t.classList.toggle('open', mode === 'open');
  t.querySelector('small').textContent = mode === 'open' ? (selfMute ? 'Muted · tap' : 'Mic on · tap') : 'Hold to talk';
  const m = $('vmode'); if (m) m.textContent = mode === 'open' ? '🎚 Open mic' : '🎚 Push to talk';
}
export function hold(on) {
  if (!me || mode !== 'ptt' || holding === on) return; holding = on; applyMic(); if (on && navigator.vibrate) navigator.vibrate(15);
}
export function tapMic() { if (!me || mode !== 'open') return; selfMute = !selfMute; applyMic(); }
export function setMode(m) {
  mode = m; holding = false; selfMute = false; try { localStorage.kmic = m; } catch { /* private mode */ }
  applyMic(); toast(m === 'open' ? '🎙 Open mic — everyone hears you. Tap the button to mute.' : '🎙 Push to talk — hold the button to speak');
}
export const flipMode = () => setMode(mode === 'open' ? 'ptt' : 'open');
function measure() {
  let changed = false;
  if (me && lan) {
    lan.getByteTimeDomainData(lbuf); let s = 0; for (const x of lbuf) { const y = (x - 128) / 128; s += y * y; }
    const loud = live() && Math.sqrt(s / lbuf.length) > 0.02; if (loud !== speaking.has(me)) { loud ? speaking.add(me) : speaking.delete(me); changed = true; }
  }
  for (const [id, p] of peers) {
    if (!p.an) continue; p.an.getByteTimeDomainData(p.buf);
    let s = 0; for (const v of p.buf) { const x = (v - 128) / 128; s += x * x; }
    const loud = Math.sqrt(s / p.buf.length) > 0.02 && !muted.has(id);
    if (loud !== speaking.has(id)) { loud ? speaking.add(id) : speaking.delete(id); changed = true; }
  }
  if (changed) markTalk();
}

/* ---------- UI ---------- */
export function markTalk() {
  document.querySelectorAll('.seat').forEach(e => {
    const v = +e.dataset.vid; e.classList.toggle('talk', !!v && speaking.has(v));
    const m = e.querySelector('.mic'); if (m) m.classList.toggle('mu', muted.has(v));
  });
}
export function paint() {
  const b = $('vb'), t = $('ptt'); if (!b || !t) return;
  b.classList.toggle('live', !!me); b.classList.toggle('wait', pending); b.title = me ? 'Leave voice chat' : 'Join voice chat';
  document.body.classList.toggle('invoice', !!me); t.hidden = !me; if ($('vmode')) $('vmode').hidden = !me; if (!me) t.classList.remove('on'); else applyMic();
}
export function initVoice() {
  const t = $('ptt'); paint();
  const down = e => { if (mode !== 'ptt') return; e.preventDefault(); hold(true); }, up = e => { if (mode !== 'ptt') return; e.preventDefault(); hold(false); };
  t.addEventListener('pointerdown', down); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => t.addEventListener(n, up));
  t.addEventListener('click', tapMic); $('vmode').addEventListener('click', flipMode);
  t.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat && me && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) { e.preventDefault(); mode === 'open' ? tapMic() : hold(true); } });
  addEventListener('keyup', e => { if (e.code === 'Space' && mode === 'ptt') hold(false); });
  addEventListener('blur', () => hold(false));
  addEventListener('pagehide', () => reset());                       // closing / leaving the page always releases the mic
  applyMic();
}
