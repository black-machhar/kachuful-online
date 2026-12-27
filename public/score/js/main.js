import { $ } from '../../js/dom.js';
import { ctx } from './state.js';
import { saveGame } from './storage.js';
import { applyTheme, popHTML, initFloating } from './themes.js';
import { initHome, showHome } from './ui/home.js';
import { draw, showGame } from './ui/game.js';
import { results } from './ui/results.js';
import { ask, showRules } from './ui/dialogs.js';
import { editRound } from './ui/edit.js';

ctx.fn = { draw, show: showGame, home: showHome, results };
applyTheme(document.documentElement.dataset.sk); initFloating(); initHome(); showHome();

$('el').onclick = () => ctx.G.rounds.length && editRound(ctx.G.rounds.length - 1);
$('fin').onclick = () => ask('Finish match?', 'The winner is decided by the rounds saved so far.', [['🏁 Show winner', () => { ctx.G.finished = true; saveGame(ctx.G); results(); }], ['Cancel', () => {}]]);
$('mn').onclick = () => { const G = ctx.G; ask('Menu', 'Your game is saved automatically.', [['▶ Resume', () => {}],
  [G.hide ? '👁 Show totals (turn off suspense)' : '🎭 Hide totals (suspense mode)', () => { G.hide = !G.hide; saveGame(G); draw(); }],
  ['🏠 Back to start', () => { saveGame(G); showHome(); }], ['📖 Scoring rules', showRules]]); };

/* theme popover: 🎨 button opens it, picking a theme applies instantly, click outside closes */
document.addEventListener('click', e => {
  if (!e.target.closest('#thm,[data-x=pal]')) $('thm').hidden = true;
  const t = e.target.closest('[data-x]'); if (!t) return;
  if (t.dataset.x === 'pal') { $('thm').innerHTML = popHTML(); $('thm').hidden = !$('thm').hidden; }
  else if (t.dataset.x === 'sk') applyTheme(t.dataset.k);
});
