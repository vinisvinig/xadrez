// Estado da partida. merge() dá o mesmo resultado em qualquer ordem,
// então os dois aparelhos sempre chegam na mesma partida.
import { Chess } from 'chess.js';

export const ALPHABET = 'BCDFGHJKMNPQRSTVWXZ';
export const CODE_LEN = 5;
export const newCode = () => {
  let s = '';
  while (s.length < CODE_LEN) {
    const b = crypto.getRandomValues(new Uint8Array(1))[0];
    if (b < 247) s += ALPHABET[b % 19];
  }
  return s;
};
export const cleanCode = s => String(s).toUpperCase().split('').filter(c => ALPHABET.includes(c)).join('').slice(0, CODE_LEN);

export const newState = (seat) => ({
  g: 0, first: crypto.getRandomValues(new Uint8Array(1))[0] & 1, seats: [seat, null],
  moves: [], res: null, rm: [false, false], score: [0, 0],
});

// índice (0/1) do jogador que está com as brancas
export const whiteSeat = s => (s.first + s.g) % 2;
export const colorOf = (s, i) => (whiteSeat(s) === i ? 'w' : 'b');

export function replay(moves) {
  const c = new Chess();
  for (const m of moves) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
  return c;
}

const seatOk = x => x === null || (x && typeof x.id === 'string' && typeof x.name === 'string' && typeof x.t === 'number' && Number.isInteger(x.av));
const cleanSeat = x => x && ({ id: x.id.slice(0, 40), name: x.name.slice(0, 14), av: Math.abs(x.av), t: x.t });

// Confere o que veio da rede; devolve null se não prestar.
export function validate(s) {
  try {
    if (!Number.isInteger(s.g) || s.g < 0 || (s.first !== 0 && s.first !== 1)) return null;
    if (!Array.isArray(s.seats) || s.seats.length !== 2 || !s.seats.every(seatOk)) return null;
    if (!Array.isArray(s.moves) || s.moves.length > 1200 || !s.moves.every(m => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))) return null;
    replay(s.moves);
    if (s.res !== null && s.res !== 0 && s.res !== 1) return null;
    if (!s.score.every(n => Number.isFinite(n) && n >= 0) || s.score.length !== 2) return null;
    return { g: s.g, first: s.first, seats: s.seats.map(cleanSeat), moves: [...s.moves], res: s.res, rm: [!!s.rm[0], !!s.rm[1]], score: [...s.score] };
  } catch { return null; }
}

const pickSeat = (a, b) => {
  if (!a || !b) return a || b;
  if (a.id === b.id) return a.t >= b.t ? a : b;     // mesma pessoa: dado mais novo
  return a.t < b.t || (a.t === b.t && a.id < b.id) ? a : b; // pessoas diferentes: quem chegou antes
};

export function merge(a, b) {
  const seats = [pickSeat(a.seats[0], b.seats[0]), pickSeat(a.seats[1], b.seats[1])];
  if (a.g !== b.g) return { ...(a.g > b.g ? a : b), seats };
  const longer = a.moves.length !== b.moves.length ? (a.moves.length > b.moves.length ? a : b)
    : (a.moves.join() <= b.moves.join() ? a : b);
  return {
    g: a.g, first: a.first, seats, moves: longer.moves,
    res: a.res === null ? b.res : b.res === null ? a.res : Math.min(a.res, b.res),
    rm: [a.rm[0] || b.rm[0], a.rm[1] || b.rm[1]], score: a.score,
  };
}

// null = em andamento; senão { winner: 0 | 1 | null, why }
export function outcome(s, chess = replay(s.moves)) {
  if (chess.isCheckmate()) return { winner: chess.turn() === 'w' ? 1 - whiteSeat(s) : whiteSeat(s), why: 'mate' };
  if (chess.isStalemate()) return { winner: null, why: 'afogado' };
  if (chess.isInsufficientMaterial()) return { winner: null, why: 'material' };
  if (chess.isThreefoldRepetition()) return { winner: null, why: 'repetição' };
  if (chess.isDraw()) return { winner: null, why: '50 lances' };
  if (s.res !== null) return { winner: 1 - s.res, why: 'desistiu' };
  return null;
}

// Os dois pediram revanche: começa a próxima, trocando as cores.
export function advance(s) {
  if (!(s.rm[0] && s.rm[1])) return s;
  const o = outcome(s);
  if (!o) return { ...s, rm: [false, false] };
  const score = o.winner === null ? s.score : s.score.map((n, i) => n + (i === o.winner ? 1 : 0));
  return { ...s, g: s.g + 1, moves: [], res: null, rm: [false, false], score };
}
