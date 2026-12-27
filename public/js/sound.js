import { $, qsa } from './dom.js';
let mute = localStorage.km === '1', ac = null;
export const isMuted = () => mute;
export function tick(f = 500, d = .05) {
  if (mute) return;
  try {
    ac = ac || new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = f + Math.random() * 60;
    g.gain.setValueAtTime(.05, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
  } catch { /* audio not available */ }
}
export function muteUI() {
  const b = $('mb'); if (b) b.textContent = mute ? '🔇' : '🔊';
  qsa('.mt').forEach(e => { e.textContent = mute ? '🔇 Sound off' : '🔊 Sound on'; });
}
export function toggleMute() { mute = !mute; localStorage.km = mute ? 1 : 0; muteUI(); }
