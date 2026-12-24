import assert from 'node:assert/strict'; import { Chess } from 'chess.js'; import { danger, explainMate } from '../src/coach.js';
import { newState, merge, askUndo, answerUndo, pendingAsk, undoTo, validate } from '../src/state.js';
const at = s => { const c = new Chess(); s.split(' ').filter(Boolean).forEach(m => c.move(m)); return c; };
assert.deepEqual(danger(at('e4 e5 Qh5 Nc6 Bc4').fen(), 'b'), { mate: true });          // ameaça na minha vez
assert.deepEqual(danger(at('e4 e5 Qh5 Nc6 Bc4 Nf6').fen(), 'b'), { mate: true });      // o "Mandou bem!" errado
assert.deepEqual(danger(at('e4 e5 Qh5 Nf6').fen(), 'w'), { type: 'q', square: 'h5' }); // dama atacada
assert.equal(danger(at('e4 e5').fen(), 'w'), null); assert.equal(danger(at('e4 e5 Nf3 Nc6 Bb5').fen(), 'b'), null); // troca igual não assusta
let x = explainMate(at('e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#')); assert.deepEqual([x.king, x.by[0].square, x.guard.by], ['e8', 'f7', 'b']); assert(x.blocked.includes('e7'));
x = explainMate(at('f3 e5 g4 Qh4#')); assert.deepEqual([x.king, x.by[0].square, x.guard, x.blocked], ['e1', 'h4', null, ['f2']]);
// voltar: resultado igual em qualquer ordem, e jogada antiga não volta
const p = i => ({ id: 'p' + i, name: 'x', av: 0, t: i }); let s = { ...newState(p(0)), first: 0, seats: [p(0), p(1)], moves: ['e2e4', 'e7e5', 'd1h5'] };
assert.equal(undoTo(s, 0), 2); assert.equal(undoTo(s, 1), 1); assert.equal(undoTo({ ...s, moves: ['e2e4'] }, 1), null);
const q = askUndo(s, 0); assert(pendingAsk(q)); const yes = answerUndo(q, true), no = answerUndo(q, false);
for (const [a, b] of [[yes, q], [q, yes], [yes, s], [s, yes]]) { const m = merge(a, b); assert.equal(m.moves.length, 2); assert.equal(pendingAsk(m), null); }
assert.equal(pendingAsk(merge(q, no)), null); assert.equal(merge(q, no).moves.length, 3); assert.equal(pendingAsk({ ...q, moves: [...q.moves, 'b8c6'] }), null);
assert(validate(yes)); const { u, ask, done, ...old } = s; assert.equal(validate(old).u, 0, 'partida salva na versão anterior continua valendo');
console.log('OK: Pipoca e voltar');
