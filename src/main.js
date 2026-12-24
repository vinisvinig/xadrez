import './style.css';
import { Room } from './net.js';
import { Board3D } from './scene.js';
import { newCode, cleanCode, CODE_LEN, newState, colorOf, replay, validate, merge, outcome, advance } from './state.js';
import { summarize, award, load, levelOf, streakNow, missions } from './progress.js';
import { bestMove } from './hint.js';
import * as snd from './sound.js';
import { pipoca } from './pipoca.js';

const $ = s => document.querySelector(s);
const store = { get(k) { try { return JSON.parse(localStorage.getItem('xdz_' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('xdz_' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } } };
const AV = ['🦁', '🐸', '🦊', '🐼', '🦄', '🐙', '🐯', '🐧'];
const NAMES = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
const THE = { p: 'o peão', n: 'o cavalo', b: 'o bispo', r: 'a torre', q: 'a dama', k: 'o rei' };
const TIP = {
  p: 'O peão anda reto pra frente e captura na diagonal.', n: 'O cavalo anda em L e pula por cima de todo mundo.',
  b: 'O bispo desliza na diagonal, até onde quiser.', r: 'A torre anda reto: pra frente, pra trás e pros lados.',
  q: 'A dama anda pra qualquer lado, quantas casas quiser.', k: 'O rei anda uma casa por vez. Proteja ele!',
};
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const GLY = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' };
const EMO = ['👏', '😂', '😮', '🔥', '😭', '👑'];
const HINTS = 5;

// Zerar geral: mude este valor e cada aparelho apaga partidas e XP uma única vez, ao abrir.
// (mude junto a versão em net.js, pra partidas antigas não voltarem pela rede)
const RESET = '2026-12-24';
if (store.get('reset') !== RESET) {
  try { Object.keys(localStorage).filter(k => /^xdz_(progress$|room$|state_|seat_|dicas_usadas_|hints_)/.test(k)).forEach(k => localStorage.removeItem(k)); } catch { /* sem armazenamento */ }
  store.set('reset', RESET);
}

let myId = store.get('id'); if (!myId) { myId = crypto.randomUUID(); store.set('id', myId); }
let me = store.get('me') || { name: '', av: 0 };
let room = null, code = null, S = null, seat = -1, chess = replay([]), shown = null;
let board = null, sel = null, hintSq = null, lastSeen = 0, online = false, everFull = false, notFound = 0, beat = 0, ended = false;

/* ---------- telas ---------- */
const show = id => { $('#toast').classList.remove('on'); document.querySelectorAll('.screen').forEach(e => { e.hidden = e.id !== id; }); document.body.dataset.screen = id; };
const modal = id => { document.querySelectorAll('.modal').forEach(e => { e.hidden = e.id !== id; }); $('#veil').hidden = !id; if (id) $('#' + id).querySelector('button, input')?.focus({ preventScroll: true }); };
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }
document.querySelectorAll('.pipoca').forEach(e => { e.innerHTML = pipoca; });

function home() {
  show('home');
  const p = load(store), l = levelOf(p.xp);
  $('#lvl').textContent = l.level; $('#xpbar').style.setProperty('--v', l.into / l.need); $('#xptext').textContent = `${l.into} de ${l.need} XP`;
  $('#streak').textContent = streakNow(p); $('#wins').textContent = p.wins;
  $('#streakw').textContent = streakNow(p) === 1 ? 'dia seguido' : 'dias seguidos'; $('#winsw').textContent = p.wins === 1 ? 'vitória' : 'vitórias';
  $('#missions').replaceChildren(...missions(p).map(m => {
    const li = document.createElement('li'); li.className = m.done ? 'done' : '';
    li.innerHTML = '<span class="mt"></span><span class="mx"></span><span class="bar"><i></i></span>';
    li.querySelector('.mt').textContent = m.text; li.querySelector('.mx').textContent = m.done ? 'Feita!' : `${m.n}/${m.goal}`;
    li.querySelector('.bar').style.setProperty('--v', m.n / m.goal); return li;
  }));
  const last = store.get('room'), saved = last && validate(store.get('state_' + last) || {});
  $('#resume').hidden = !(saved && saved.seats[1] && !outcome(saved));
  $('#resume').onclick = () => enter(last, false);
}
const avs = $('#avatars');
AV.forEach((a, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = a; b.setAttribute('aria-label', 'Avatar ' + (i + 1));
  b.setAttribute('aria-pressed', i === me.av);
  b.onclick = () => { me.av = i; store.set('me', me); [...avs.children].forEach((c, j) => c.setAttribute('aria-pressed', j === i)); snd.play('tap'); };
  avs.append(b);
});
$('#name').value = me.name;
$('#name').oninput = e => { me.name = e.target.value.trim().slice(0, 14); store.set('me', me); $('#name').classList.remove('bad'); };
const named = () => { if (me.name) return true; $('#name').classList.add('bad'); $('#name').focus(); toast('Escreve seu nome primeiro'); return false; };
$('#create').onclick = () => { if (named()) { snd.play('tap'); enter(newCode(), true); } };
$('#joinform').onsubmit = e => {
  e.preventDefault(); if (!named()) return;
  const c = cleanCode($('#code').value);
  if (c.length < CODE_LEN) { toast(`O código tem ${CODE_LEN} letras`); $('#code').focus(); return; }
  snd.play('tap'); enter(c, false);
};
$('#code').oninput = e => { e.target.value = cleanCode(e.target.value); };

/* ---------- partida ---------- */
const mySeat = () => ({ id: myId, name: me.name || 'Jogador', av: me.av, t: Date.now() });
function enter(c, create) {
  leave(); code = c; ended = false; shown = null; everFull = false; lastSeen = 0; online = false;
  S = create ? newState(mySeat()) : validate(store.get('state_' + c) || {});
  seat = -1; findSeat();
  $('#bigcode').textContent = c; $('#waittext').textContent = create ? 'Esperando o outro jogador entrar' : 'Procurando a partida';
  $('#sharebox').hidden = !create && seat !== 0; $('#lobbytitle').textContent = create || seat === 0 ? 'Mande este código' : 'Entrando na partida';
  $('#nofind').hidden = true;
  show('lobby'); history.replaceState(null, '', '#' + c);
  room = new Room(c, { getState: () => S, onState, onEvent, onStatus });
  room.open().catch(() => toast('Este navegador não conseguiu conectar'));
  if (S) { persist(); render(); }
  clearTimeout(notFound); notFound = setTimeout(() => { if (!S) $('#nofind').hidden = false; }, 9000);
  clearInterval(beat); beat = setInterval(() => { if (seat >= 0) room?.event({ k: 'ping', i: seat }); presence(); }, 8000);
}
function leave() {
  room?.close(); room = null; clearInterval(beat); clearTimeout(notFound); modal(null); S = null; code = null; sel = null; document.title = 'Xadrez dos Primos';
}
function goHome() { leave(); history.replaceState(null, '', location.pathname); home(); }
function findSeat() {
  if (!S) return;
  const claimed = store.get('seat_' + code);
  seat = claimed === 0 || claimed === 1 ? claimed : S.seats.findIndex(x => x?.id === myId);
}
const persist = () => { store.set('state_' + code, S); store.set('room', code); };
function commit(next) { S = advance(next); persist(); render(); room?.publish(); }

let lastRaw = '';
function onState(raw) {
  const text = JSON.stringify(raw);
  if (S && text === lastRaw && text === JSON.stringify(S)) return;
  lastRaw = text;
  const inc = validate(raw); if (!inc) return;
  clearTimeout(notFound); $('#nofind').hidden = true;
  let next = S ? merge(S, inc) : inc;
  if (next.seats[0] && !next.seats[1] && next.seats[0].id !== myId && me.name) next = { ...next, seats: [next.seats[0], mySeat()] };
  next = advance(next);
  const differs = JSON.stringify(next) !== JSON.stringify(inc);
  S = next; findSeat(); persist();
  if (differs) room?.publish();
  room?.event({ k: 'ping', i: seat });
  if (seat < 0) {
    if (S.seats[0] && S.seats[1]) askWho();
    return;
  }
  render();
}
function askWho() {
  if (!$('#who').hidden) return;
  $('#whobtns').replaceChildren(...S.seats.map((x, i) => {
    const b = document.createElement('button'); b.className = 'btn white'; b.textContent = `${AV[x.av % 8]} Sou ${x.name}`;
    b.onclick = () => { store.set('seat_' + code, i); seat = i; modal(null); render(); }; return b;
  }));
  modal('who');
}
function onEvent(d) {
  if (!d || seat < 0 && d.k !== 'hello') return;
  if (d.k === 'hello') { if (S) room.publish(); room.event({ k: 'ping', i: seat }); }
  if (d.i === 1 - seat) { lastSeen = Date.now(); presence(); }
  if (d.k === 'emo' && d.i === 1 - seat && EMO[d.e]) { fly(EMO[d.e], true); snd.play('pop'); }
}
function onStatus(ok) { online = ok; if (ok && seat >= 0) room?.event({ k: 'ping', i: seat }); presence(); }
function presence() {
  const on = Date.now() - lastSeen < 22000;
  $('#them .dot').className = 'dot ' + (on ? 'on' : ''); $('#them .st').textContent = on ? 'no jogo' : 'ausente';
  $('#net').hidden = online || !S;
}

function render() {
  if (!S) return;
  if (!S.seats[1]) return;
  if (seat < 0) return;
  if (!everFull) { everFull = true; show('game'); modal(null); }
  const mine = colorOf(S, seat), other = S.seats[1 - seat], self = S.seats[seat];
  try { board ||= new Board3D($('#board'), { onTap, choices }); }
  catch { $('#board').innerHTML = '<p class="nogl">Este aparelho não consegue mostrar 3D. Tenta outro navegador.</p>'; return; }
  const key = S.g + ':' + seat, prev = shown;
  const step = prev && prev.key === key && S.moves.length === prev.n + 1;
  chess = replay(S.moves);
  if (!prev || prev.key !== key) { ended = false; board.setPosition(chess.board()); board.resize(); board.view(mine, false); $('#view .lb').textContent = 'Ver de cima'; hintsLeft(); modal(null); say(prev && prev.key !== key ? 'Revanche! As cores trocaram.' : S.moves.length ? (chess.turn() === mine ? 'De volta! É a sua vez.' : `De volta! É a vez de ${other.name}.`) : mine === 'w' ? 'Você é das claras e começa!' : 'Você é das roxas. Espera a vez!'); if (prev?.key !== key) snd.play('start'); }
  if (step) { const m = chess.history({ verbose: true }).at(-1); board.move(m); react(m, m.color === mine); }
  else if (prev && prev.key === key && prev.n !== S.moves.length) board.setPosition(chess.board());
  if (!prev || prev.key !== key || prev.n !== S.moves.length) { sel = null; hintSq = null; }
  shown = { key, n: S.moves.length };

  for (const [el, p, c] of [['#them', other, mine === 'w' ? 'b' : 'w'], ['#mine', self, mine]]) {
    $(el + ' .av').textContent = AV[p.av % 8]; $(el + ' .nm').textContent = p.name; $(el).dataset.color = c;
    const got = chess.history({ verbose: true }).filter(m => m.color === c && m.captured).map(m => m.captured).sort((a, b) => VAL[b] - VAL[a]);
    $(el + ' .got').textContent = got.map(x => GLY[x] + '\uFE0E').join('');
    $(el + ' .got').hidden = !got.length; $(el + ' .got').setAttribute('aria-label', got.length ? 'Capturou ' + got.map(x => NAMES[x]).join(', ') : 'Nenhuma captura');
  }
  $('#score').textContent = `${S.score[seat]} x ${S.score[1 - seat]}`;
  const o = outcome(S, chess), my = !o && chess.turn() === mine;
  $('#them').classList.toggle('turn', !o && !my); $('#mine').classList.toggle('turn', my);
  $('#turn').textContent = o ? 'Fim de jogo' : my ? 'Sua vez!' : `Vez de ${other.name}`; $('#turn').classList.toggle('my', my);
  $('#hint').disabled = !my || !hintN(); $('#quit').hidden = !!o;
  document.title = my ? 'Sua vez! Xadrez dos Primos' : 'Xadrez dos Primos';
  marks(); presence();
  if (o) finish(o, step ? 1300 : 300); 
}

function marks() {
  const L = [], last = S.moves.at(-1);
  if (last) L.push({ sq: last.slice(0, 2), kind: 'last' }, { sq: last.slice(2, 4), kind: 'last' });
  if (chess.isCheck()) L.push({ sq: chess.findPiece({ type: 'k', color: chess.turn() })[0], kind: 'check' });
  if (hintSq) hintSq.forEach(sq => L.push({ sq, kind: 'hint' }));
  if (sel) {
    L.push({ sq: sel, kind: 'sel' });
    new Set(chess.moves({ square: sel, verbose: true }).map(m => m.to + (m.captured ? 'x' : ''))).forEach(t => L.push({ sq: t.slice(0, 2), kind: t[2] ? 'take' : 'move' }, { sq: t.slice(0, 2), kind: t[2] ? 'ring' : 'dot' }));
  }
  board.mark(L);
}
// O que dá pra tocar agora: minhas peças e, com uma escolhida, as casas aonde ela vai.
function choices() {
  if (!S || ended || !$('#veil').hidden || outcome(S, chess) || chess.turn() !== colorOf(S, seat)) return { owns: [], targets: [] };
  return {
    owns: chess.board().flat().filter(p => p && p.color === chess.turn()).map(p => p.square),
    targets: sel ? [...new Set(chess.moves({ square: sel, verbose: true }).map(m => m.to))] : [],
  };
}
function onTap(sq, own) {
  if (!S || ended || outcome(S, chess)) return;
  if (chess.turn() !== colorOf(S, seat)) { say(`Agora é a vez de ${S.seats[1 - seat].name}.`); return; }
  if (sq && !own && sel) return play(sel, sq, chess.moves({ square: sel, verbose: true }));
  if (!sq || sq === sel) { sel = null; board.select(null); marks(); return; }
  sel = sq; board.select(sq); marks(); snd.play('tap');
  const n = chess.moves({ square: sq }).length;
  say(n ? TIP[chess.get(sq).type] : chess.isCheck() ? 'Seu rei está em xeque! Essa peça não ajuda agora.' : 'Essa peça está sem saída agora. Tenta outra!');
}
function play(from, to, legal) {
  const go = p => { modal(null); sel = null; commit({ ...S, moves: [...S.moves, from + to + (p || '')] }); };
  if (!legal.some(m => m.to === to && m.promotion)) return go();
  const g = S.g, n = S.moves.length;
  $('#promo').querySelectorAll('[data-p]').forEach(b => { b.onclick = () => { if (S && S.g === g && S.moves.length === n) go(b.dataset.p); else modal(null); }; });
  modal('promo');
}
function react(m, mine) {
  const who = S.seats[1 - seat].name;
  const chk = chess.isCheck() && !chess.isCheckmate();
  if (m.captured) {
    snd.play('capture'); navigator.vibrate?.(mine ? 30 : 60);
    if (mine) fly('+' + VAL[m.captured], false);
    say(mine ? `Nhac! Você capturou ${THE[m.captured]}.` : `${who} capturou ${THE[m.captured]}.`);
  } else snd.play('move');
  if (m.promotion) say(mine ? `Seu peão virou ${NAMES[m.promotion]}!` : `O peão de ${who} virou ${NAMES[m.promotion]}!`);
  else if (/[kq]/.test(m.flags)) say(mine ? 'Roque! Rei protegido.' : `${who} fez o roque.`);
  if (chk) { snd.play('check'); say(mine ? 'Xeque! O rei de lá está em perigo.' : 'Xeque! Proteja seu rei.'); }
  else if (!m.captured && !m.promotion && !/[kq]/.test(m.flags)) say(mine ? ['Boa! Agora é esperar.', 'Jogada feita!', 'Hmm, gostei dessa.', 'Mandou bem!'][S.moves.length >> 1 & 3] : `${who} moveu ${THE[m.piece]}. Sua vez!`);
}
function say(t) { const e = $('#say'); e.textContent = t; const p = $('#bubble'); p.classList.remove('bop'); void p.offsetWidth; p.classList.add('bop'); }
function fly(t, them) { const e = document.createElement('span'); e.className = 'fly' + (them ? ' them' : ''); e.textContent = t; e.setAttribute('aria-hidden', 'true'); $('#stage').append(e); setTimeout(() => e.remove(), 1900); }

const hintKey = () => `dicas_usadas_${code}_${S.g}`;
const hintN = () => Math.max(0, HINTS - (store.get(hintKey()) || 0));
const hintsLeft = () => { $('#hintn').textContent = hintN(); };
$('#hint').onclick = async () => {
  if (!S || !hintN() || chess.turn() !== colorOf(S, seat)) return;
  if (!hintSq) {
    const at = [code, S.g, S.moves.length].join(); $('#hint').disabled = true; say('Deixa eu pensar...');
    const m = await bestMove(chess.fen());
    if (!S || at !== [code, S.g, S.moves.length].join() || !m) return;
    store.set(hintKey(), HINTS - hintN() + 1); hintsLeft(); hintSq = [m.from, m.to]; $('#hint').disabled = false;
  }
  sel = null; board.select(null); marks(); board.jump(hintSq[0]); snd.play('pop');
  say(`Que tal mexer ${THE[chess.get(hintSq[0]).type]} pra casa rosa?`);
};
$('#view').onclick = () => { if (board && S) { const top = board.moved ? board.top : !board.top; board.view(colorOf(S, seat), top); $('#view .lb').textContent = top ? 'Ver em 3D' : 'Ver de cima'; } };
EMO.forEach((e, i) => { const b = document.createElement('button'); b.textContent = e; b.setAttribute('aria-label', 'Mandar ' + e); b.onclick = () => { room?.event({ k: 'emo', i: seat, e: i }); fly(e, false); snd.play('pop'); $('#emos').hidden = true; $('#emo').setAttribute('aria-expanded', false); }; $('#emos').append(b); });
$('#emo').onclick = () => { const h = $('#emos').hidden = !$('#emos').hidden; $('#emo').setAttribute('aria-expanded', !h); };
$('#menu').onclick = () => { $('#gamecode').textContent = code; modal('menubox'); };
$('#quit').onclick = () => modal('sure');
$('#sureyes').onclick = () => { modal(null); if (!outcome(S, chess)) commit({ ...S, res: seat }); };
document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => modal(null); });
document.querySelectorAll('[data-home]').forEach(b => { b.onclick = goHome; });
const muteLabel = () => { document.querySelectorAll('.mute').forEach(b => { b.textContent = snd.muted() ? 'Ligar som' : 'Desligar som'; }); };
document.querySelectorAll('.mute').forEach(b => { b.onclick = () => { snd.mute(!snd.muted()); muteLabel(); }; }); muteLabel();

/* ---------- fim ---------- */
function finish(o, wait) {
  $('#again').disabled = S.rm[seat];
  $('#again').textContent = S.rm[seat] ? `Esperando ${S.seats[1 - seat].name}` : S.rm[1 - seat] ? 'Aceitar revanche' : 'Revanche';
  $('#rmnote').hidden = !S.rm[1 - seat] || S.rm[seat]; $('#rmnote').textContent = `${S.seats[1 - seat].name} quer revanche!`;
  if (ended) return; ended = true;
  const won = o.winner === seat, draw = o.winner === null, mine = colorOf(S, seat);
  const sum = summarize(chess.history({ verbose: true }), mine, won, draw), res = award(store, `${code}:${S.g}:${S.first}`, sum);
  const at = shown.key;
  setTimeout(() => {
    if (!S || shown?.key !== at) return;
    const who = S.seats[1 - seat].name;
    $('#endt').textContent = won ? 'Você venceu!' : draw ? 'Empate!' : 'Quase!';
    $('#ends').textContent = { mate: won ? 'Xeque-mate! O rei não tinha pra onde fugir.' : `${who} deu xeque-mate. Na próxima é sua!`, afogado: 'Rei afogado: ninguém tinha jogada.', material: 'Sobraram poucas peças pra dar mate.', 'repetição': 'A mesma posição apareceu três vezes.', '50 lances': 'Muitas jogadas sem captura.', desistiu: won ? `${who} desistiu da partida.` : 'Você desistiu desta.' }[o.why];
    $('#rows').replaceChildren(...[...sum.rows, ...res.bonus].map(([t, n]) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = t; b.textContent = '+' + n; li.append(a, b); return li; }));
    const l = levelOf(res.p.xp);
    $('#endlvl').textContent = res.up ? `Subiu para o nível ${l.level}!` : `Nível ${l.level}`; $('#endbar').style.setProperty('--v', 0);
    $('#endstreak').textContent = `${streakNow(res.p)} ${streakNow(res.p) === 1 ? 'dia' : 'dias'} seguidos`.replace(/^1 dia seguidos/, '1 dia de sequência');
    modal('end'); $('#end').dataset.r = won ? 'won' : draw ? 'draw' : 'lost';
    requestAnimationFrame(() => requestAnimationFrame(() => $('#endbar').style.setProperty('--v', l.into / l.need)));
    snd.play(won ? 'win' : draw ? 'start' : 'lose'); if (won) confetti();
  }, wait);
}
$('#again').onclick = () => { if (!S) return; const rm = [...S.rm]; rm[seat] = true; commit({ ...S, rm }); };
$('#seeboard').onclick = () => { modal(null); $('#reopen').hidden = false; };
$('#reopen').onclick = () => { $('#reopen').hidden = true; if (S && outcome(S, chess)) modal('end'); };
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = $('#confetti'), C = ['#ffc93c', '#ff6b5e', '#4fb37b', '#7a63e8', '#3fa9f5'];
  box.replaceChildren(...Array.from({ length: 70 }, (_, i) => { const e = document.createElement('i'); e.style.cssText = `left:${Math.random() * 100}%;background:${C[i % 5]};animation-delay:${Math.random() * .9}s;animation-duration:${2 + Math.random() * 1.6}s;--r:${Math.random() * 900}deg`; return e; }));
  setTimeout(() => box.replaceChildren(), 4800);
}

/* ---------- convite ---------- */
const link = () => location.origin + location.pathname + '#' + code;
async function copy(t, msg) { try { await navigator.clipboard.writeText(t); toast(msg); } catch { prompt2(t); } }
const prompt2 = t => { $('#manual').hidden = false; $('#manual').value = t; $('#manual').select(); toast('Copie o link que apareceu'); };
document.querySelectorAll('.share').forEach(b => { b.onclick = async () => {
  const text = `Vem jogar xadrez comigo! Código: ${code}`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: 'Xadrez dos Primos', text, url: link() }); } catch { /* fechou */ } } else copy(link(), 'Link copiado!');
}; });
$('#bigcode').onclick = () => copy(code, 'Código copiado!');

addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#veil').hidden && $('#end').hidden && $('#who').hidden) modal(null); });
addEventListener('hashchange', boot);
function boot() {
  const c = cleanCode(location.hash.slice(1));
  if (c === code && code) return;
  if (S || room) leave();
  home();
  if (c.length === CODE_LEN) { $('#code').value = c; if (me.name) enter(c, false); else { $('#name').focus(); toast('Escreve seu nome pra entrar na partida'); } }
}
document.fonts?.load('700 40px "Baloo 2"').finally(boot);
if (__DEBUG__) window.__x = { screen: s => board.screen(s), get S() { return S; }, get seat() { return seat; }, get board() { return board; }, get room() { return room; } };
