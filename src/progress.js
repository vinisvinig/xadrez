// XP, nível, sequência de dias e missões. Fica guardado em cada aparelho.
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return day(d); };
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const M = [['games', 1, 'Termine 1 partida', 20], ['caps', 8, 'Capture 8 peças', 20], ['checks', 3, 'Dê 3 xeques', 30]];
const blank = () => ({ xp: 0, wins: 0, streak: 0, last: '', today: { day: day(), games: 0, caps: 0, checks: 0 }, seen: [] });

export function load(store) {
  const p = { ...blank(), ...(store.get('progress') || {}) };
  if (p.today.day !== day()) p.today = blank().today;
  return p;
}
export function levelOf(xp) { let level = 1, need = 100; while (xp >= need) { xp -= need; level++; need += 50; } return { level, into: xp, need }; }
export const streakNow = p => (p.last === day() || p.last === yesterday() ? p.streak : 0);
export const missions = p => M.map(([k, goal, text]) => ({ text, goal, n: Math.min(goal, p.today[k]), done: p.today[k] >= goal }));

export function summarize(history, color, won, draw) {
  const mine = history.filter(m => m.color === color), caps = mine.filter(m => m.captured), checks = mine.filter(m => /[+#]/.test(m.san)).length;
  // partida sem jogada não vale XP, senão dava pra ganhar só desistindo
  const base = mine.length < 2 ? 0 : won ? 50 : draw ? 30 : 20;
  const rows = [[won ? 'Vitória' : draw ? 'Empate' : 'Jogou até o fim', base]];
  const pts = caps.reduce((n, m) => n + VAL[m.captured], 0);
  if (pts) rows.push([`Capturas (${caps.length})`, pts]);
  if (checks) rows.push([`Xeques (${checks})`, checks * 3]);
  return { rows, caps: caps.length, checks, won, played: base > 0 };
}
export function award(store, key, s) {
  const p = load(store), bonus = [];
  if (p.seen.includes(key)) return { p, bonus, up: false };
  const before = levelOf(p.xp).level, had = missions(p).map(m => m.done);
  p.seen = [...p.seen, key].slice(-200);
  if (s.played) {
    p.today.games++; p.today.caps += s.caps; p.today.checks += s.checks; if (s.won) p.wins++;
    if (p.last !== day()) { p.streak = p.last === yesterday() ? p.streak + 1 : 1; p.last = day(); }
  }
  missions(p).forEach((m, i) => { if (m.done && !had[i]) bonus.push(['Missão: ' + M[i][2], M[i][3]]); });
  p.xp += [...s.rows, ...bonus].reduce((n, r) => n + r[1], 0);
  store.set('progress', p);
  return { p, bonus, up: levelOf(p.xp).level > before };
}
