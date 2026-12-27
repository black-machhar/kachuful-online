import { $, esc } from '../dom.js';
import { st } from '../store.js';
import { pos, rel } from '../geometry.js';
import { tick } from '../sound.js';

/** Quick-chat phrases. Add your own lines here — no other file needs to change. */
export const REACT = {
  emoji: ['😂', '👏', '😱', '🔥', '😎', '🤯', '🥲', '💀', '🙏', '🤝', '😴', '🥳'],
  hi: ['अरे वाह! 👌', 'क्या बात है! 🤩', 'एक नंबर! 💯', 'झक्कास! 🔥', 'भाई, ये क्या किया? 🤦', 'पैसा वसूल 💰', 'मौज कर दी! 🎉', 'धत तेरे की! 😤',
    'सब मोह माया है 🧘', 'जल्दी कर, कल सुबह पनवेल जाना है! ⏩', 'कितने आदमी थे? 🔫', 'मोगैम्बो खुश हुआ! 😈', 'पिक्चर अभी बाकी है मेरे दोस्त! 🎬', 'ऑल इज़ वेल! 😇',
    'ये बाबूराव का स्टाइल है! 😎', '२५ दिन में पैसा डबल! 💰', 'कंट्रोल उदय, कंट्रोल! 😅', 'मेरे पास माँ है 🥹', 'बेटा तुमसे न हो पाएगा 😏', 'शर्मा जी का बेटा फिर जीत गया 😩',
    'रुक जा भाई, रुक जा! ✋', 'अब बोल, कौन जीता? 😎', 'टेंशन लेने का नहीं, देने का! 😎', 'चाय पी लो, सब ठीक हो जाएगा ☕', 'नेटवर्क नहीं आ रहा 📶', 'मम्मी देख रही है 😳',
    'किस्मत का खेल है 🎲', 'हार नहीं मानूँगा 💪', 'कमाल कर दिया! 🙌', 'अब आएगा मज़ा 😏'],
  gu: ['વાહ! શું વાત છે! 🤩', 'જોરદાર! 🔥', 'મજા પડી ગઈ! 🎉', 'અરે બાપ રે! 😱', 'ચકલો કદી બાજ ના બને! 🐦', 'કેમ છો? મજામાં? 😎', 'આજે તો જલસા પડી ગયા! 🥳',
    'ભાઈ, તારાથી નહીં થાય! 😅', 'જલ્દી કર, કાલે સવારે સુરત જવું છે! ⏩', 'ડાયરો જામ્યો છે! 🎤', 'ભાઈ વાહ ભાઈ વાહ! 👏', 'પૈસા ઉડાવો પૈસા! 💸', 'હવે તો ગયા કામથી! 💀',
    'ચાલો ચાલો, જલ્દી! ⏩', 'બહુ સરસ! 👏', 'ધીમે ધીમે ભાઈ 😅', 'આજે તો ખલાસ! 💀', 'આ તો કમાલ થઈ ગઈ! 🤯', 'નસીબનો ખેલ છે 🎲', 'હવે જોવા જેવી થશે 😏',
    'ચિંતા ન કર, ચાલશે 🙏', 'શાબાશ! 💪', 'ફાફડા-જલેબી જેવી મજા! 😋', 'બોલો જય માતાજી! 🙏', 'સાહેબ, આપણે તો સીધા માણસ 🙇', 'શું વાત કરે છે યાર! 😲',
    'ઘરે જઈને વાત કરીએ 😬', 'બાજી હજી બાકી છે! 🎲', 'ગુજરાતી છું, હાર નહીં માનું! 💪'],
  hing: ['Arre wah! 👌', 'Kya baat hai! 🤩', 'Ek number! 💯', 'Jhakaas! 🔥', 'Bhai, kya kar raha hai tu? 🤦', 'Jaldi kar, kal subah Panvel jana hai! ⏩', 'Kitne aadmi the? 🔫',
    'Mogambo khush hua! 😈', 'Picture abhi baaki hai mere dost! 🎬', 'All is well! 😇', 'Ye Baburao ka style hai! 😎', '25 din mein paisa double! 💰', 'Control Uday, control! 😅',
    'Mere paas maa hai 🥹', 'Beta tumse na ho payega 😏', 'Sharma ji ka beta phir jeet gaya 😩', 'Rukja bhai, rukja! ✋', 'Ab bol, kaun jeeta? 😎', 'Tension lene ka nahi, dene ka! 😎',
    'Chai pi lo, sab theek ho jayega ☕', 'Network nahi aa raha 📶', 'Mummy dekh rahi hai 😳', 'Bade bade deshon mein aisi chhoti baatein hoti rehti hain 😌', 'Hawa mein udd gaya 🚀',
    'Paisa vasool 💰', 'Thoda dheere bhai 😅', 'Mauj kardi! 🎉', 'Dhat tere ki! 😤', 'Sab moh maya hai 🧘', 'Bas kar pagle, rulayega kya? 😭', 'Jugaad lagao, jeet jao 🛠️', 'Ek baar toh maar ke dikha 😤'],
};
const TABS = [['emoji', '😀 Emoji'], ['hi', 'हिन्दी'], ['gu', 'ગુજરાતી'], ['hing', 'Hinglish']];
let tab = REACT[localStorage.krt] ? localStorage.krt : 'hi';

export function trayUI() {
  $('tray').innerHTML = `<div class="rtabs">${TABS.map(([k, n]) => `<button class="sw${k === tab ? ' on' : ''}" data-x="rtab" data-k="${k}">${n}</button>`).join('')}</div>` +
    `<div class="rgrid">${REACT[tab].map(e => `<button class="g rx${e.length < 4 ? ' e' : ''}" data-x="rx" data-e="${esc(e)}">${esc(e)}</button>`).join('')}</div>`;
}
export function setTab(k) { tab = k; localStorage.krt = k; trayUI(); }
export const toggleTray = () => { $('tray').hidden = !$('tray').hidden; };
export const hideTray = () => { $('tray').hidden = true; };

/** Floating speech bubble above a player's seat (game) or lobby seat. */
export function showReact(from, e) {
  if (!st.S) return;
  const b = document.createElement('div'); b.className = 'bub'; b.textContent = e;
  if (!$('game').hidden && st.GEO) {
    const q = pos(rel(from)); b.style.left = q.x + 'px'; b.style.top = (q.y - st.GEO.sz.h / 2 - 2) + 'px'; $('table').appendChild(b);
  } else if (!$('lobby').hidden) {
    const s = document.querySelector(`.ls[data-p="${from}"]`); if (!s) return;
    b.style.left = s.style.left; b.style.top = `calc(${s.style.top} - 44px)`; $('lt').appendChild(b);
  } else return;
  setTimeout(() => b.remove(), 2800); tick(820, .08);
}
