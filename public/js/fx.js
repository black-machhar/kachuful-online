const COLORS = ['#ffd36b', '#ff6b7a', '#43e3c6', '#fff3dc', '#f2a81d'];
/** Falling confetti burst (CSS class .cf lives in components.css). */
export function confetti(count = 80) {
  if (!document.body.animate) return;
  for (let i = 0; i < count; i++) {
    const e = document.createElement('div'); e.className = 'cf';
    e.style.left = Math.random() * 100 + 'vw'; e.style.background = COLORS[i % COLORS.length]; document.body.appendChild(e);
    e.animate([{ transform: 'translateY(0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.random() * 160 - 80}px,${innerHeight + 40}px) rotate(${Math.random() * 720}deg)`, opacity: .9 }],
      { duration: 2200 + Math.random() * 1800, delay: Math.random() * 900, easing: 'cubic-bezier(.3,.6,.5,1)' }).onfinish = () => e.remove();
  }
}
