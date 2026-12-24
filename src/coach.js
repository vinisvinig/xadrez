// Olhos da Pipoca: vê o que está em perigo e explica o xeque-mate.
import { Chess } from 'chess.js';
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
const other = c => (c === 'w' ? 'b' : 'w');

// quanto quem joga agora ganha trocando tudo na casa sq
function swap(c, sq) {
  const m = c.moves({ verbose: true }).filter(x => x.to === sq && x.captured).sort((a, b) => V[a.piece] - V[b.piece])[0];
  if (!m) return 0;
  c.move(m); const got = V[m.captured] - Math.max(0, swap(c, sq)); c.undo();
  return got;
}

// Perigo para as peças de `side`: { mate: true } | { type, square } | null
export function danger(fen, side) {
  const f = fen.split(' ');
  if (f[1] === side) { // é a minha vez: imagina que o outro jogasse agora
    if (new Chess(fen).isCheck()) return null;
    f[1] = other(side); f[3] = '-';
  }
  let c; try { c = new Chess(f.join(' ')); } catch { return null; }
  const ms = c.moves({ verbose: true });
  if (ms.some(m => m.san.endsWith('#'))) return { mate: true };
  let worst = null, loss = 1;
  for (const sq of new Set(ms.filter(m => m.captured && m.captured !== 'p').map(m => m.to))) {
    const n = swap(c, sq); if (n > loss) { loss = n; worst = { type: c.get(sq).type, square: sq }; }
  }
  return worst;
}

// Por que é mate: quem ataca, quem protege o atacante e as casas em volta que estão atacadas
export function explainMate(chess) {
  const side = chess.turn(), foe = other(side), king = chess.findPiece({ type: 'k', color: side })[0];
  const by = chess.attackers(king, foe), f = king.charCodeAt(0), r = +king[1];
  const bare = new Chess(chess.fen()); bare.remove(king); // sem o rei no meio, pra ver as linhas que passam por ele
  const blocked = []; let guard = null;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
    const file = String.fromCharCode(f + i), sq = file + (r + j);
    if (!(i || j) || !/^[a-h][1-8]$/.test(sq) || chess.get(sq)?.color === side) continue;
    const eyes = bare.attackers(sq, foe);
    if (by.includes(sq)) { if (eyes.length) guard = { by: chess.get(eyes[0]).type, square: eyes[0], of: chess.get(sq).type }; } else if (eyes.length) blocked.push(sq);
  }
  return { king, by: by.map(square => ({ square, type: chess.get(square).type })), blocked, guard };
}
