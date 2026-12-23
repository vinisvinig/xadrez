// Dica simples: olha duas jogadas à frente. Boa pra aprender, não pra ganhar de mestre.
import { Chess } from 'chess.js';
const V = { p: 100, n: 310, b: 320, r: 500, q: 900, k: 0 };
function score(c) {
  let s = 0;
  c.board().forEach((row, r) => row.forEach((p, f) => {
    if (!p) return;
    const mid = 3.5 - Math.max(Math.abs(3.5 - r), Math.abs(3.5 - f)), adv = p.color === 'w' ? 6 - r : r - 1;
    const v = V[p.type] + (p.type === 'k' ? -mid * 8 : p.type === 'p' ? adv * 6 + mid * 6 : p.type === 'q' ? mid * 2 : mid * 12);
    s += p.color === c.turn() ? v : -v;
  }));
  return s;
}
function search(c, depth, a, b) {
  if (c.isCheckmate()) return -1e5 - depth;
  if (depth === 0) return c.isDraw() ? 0 : score(c);
  const ms = c.moves({ verbose: true }).sort((x, y) => (V[y.captured] || 0) - (V[x.captured] || 0));
  if (!ms.length) return 0;
  for (const m of ms) { c.move(m); const s = -search(c, depth - 1, -b, -a); c.undo(); if (s > a) a = s; if (a >= b) break; }
  return a;
}
// Devolve a tela a cada pouquinho, pra não congelar celular mais lento.
export async function bestMove(fen) {
  const c = new Chess(fen); let best = null, a = -1e9, t = performance.now();
  for (const m of c.moves({ verbose: true }).sort((x, y) => (V[y.captured] || 0) - (V[x.captured] || 0))) {
    if (performance.now() - t > 12) { await new Promise(r => setTimeout(r)); t = performance.now(); }
    c.move(m); const s = -search(c, 1, -1e9, -a); c.undo(); if (s > a) { a = s; best = m; }
  }
  return best;
}
