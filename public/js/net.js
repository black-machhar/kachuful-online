/** WebSocket client: auto-reconnect with back-off, keep-alive pings, instant reconnect when the tab wakes up. */
let ws = null, hooks = {}, tries = 0, timer = null, pinger = null;
export const token = localStorage.kt || (localStorage.kt = Math.random().toString(36).slice(2) + Date.now().toString(36));
export const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
/** Ask the server to put us back at the table saved in localStorage (works mid-game, any time). */
export const rejoin = () => { const c = localStorage.kroom; if (c) send({ t: 'join', code: c, name: localStorage.kname, token, re: 1 }); };

export function connect(h) {
  hooks = h; open();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });
  addEventListener('online', wake); addEventListener('focus', wake);
}
function wake() { if (!ws || ws.readyState > 1) { clearTimeout(timer); open(); } else if (ws.readyState === 1) rejoin(); }

function open() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => {
    tries = 0; hooks.onStatus?.(true); rejoin();
    clearInterval(pinger); pinger = setInterval(() => send({ t: 'ping' }), 20000);
  };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.react) return hooks.onReact?.(m.react);
    if (m.ice || m.voice || m.rtc || m.vleft || m.vend) return hooks.onVoice?.(m);
    if (m.err) return hooks.onError?.(m);
    hooks.onState?.(m.s);
  };
  ws.onclose = () => { hooks.onStatus?.(false); clearInterval(pinger); timer = setTimeout(open, Math.min(6000, 700 * ++tries)); };
  ws.onerror = () => {};
}
