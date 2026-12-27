const KEY = 'kachuful_v2_games';   // same key as the previous version, so saved matches carry over
export const loadAll = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const saveAll = a => { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch { return false; } };
export function saveGame(G) {
  G.updated = Date.now(); const a = loadAll(), i = a.findIndex(g => g.id === G.id);
  if (i > -1) a[i] = G; else a.push(G); return saveAll(a);
}
export const removeGame = id => saveAll(loadAll().filter(g => g.id !== id));
