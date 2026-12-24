// Joga partidas de verdade entre dois navegadores (celular e computador) num servidor local.
import http from 'node:http'; import { readFileSync, existsSync, mkdirSync } from 'node:fs'; import { extname } from 'node:path';
import assert from 'node:assert/strict'; import { Aedes } from 'aedes'; import { WebSocketServer, createWebSocketStream } from 'ws'; import { chromium } from 'playwright-core';
const shots = process.env.SHOTS; if (shots) mkdirSync(shots, { recursive: true });
const aedes = await Aedes.createBroker(), mq = http.createServer(); 
const wss = new WebSocketServer({ server: mq, handleProtocols: () => 'mqtt' }); wss.on('connection', (s, r) => aedes.handle(createWebSocketStream(s), r)); mq.listen(8899);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const web = http.createServer((q, r) => { const u = q.url.split('?')[0], f = '.test' + (u === '/' ? '/index.html' : u); if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[extname(f)] || '' }); r.end(readFileSync(f)); }).listen(8898);
const br = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [], URL0 = 'http://127.0.0.1:8898/';
async function dev(name, o) { const c = await br.newContext({ reducedMotion: 'reduce', ...o }), p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push(name + ': ' + m.text())); p.who = name; return p; }
const shot = (p, n) => shots && p.screenshot({ path: `${shots}/${n}.jpg`, type: 'jpeg', quality: 80 });
const moves = p => p.evaluate(() => __x.S.moves.join(' '));
const ply = (p, n) => p.waitForFunction(n => __x.S.moves.length === n, n);
async function tap(p, sq) { const [x, y] = await p.evaluate(s => __x.screen(s), sq); p.touch ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y); }
async function mv(p, m) { const n = await p.evaluate(() => __x.S.moves.length); await tap(p, m.slice(0, 2)); await tap(p, m.slice(2, 4)); await ply(p, n + 1); }
try {
  const a = await dev('celular', { viewport: { width: 390, height: 780 }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true }); a.touch = true;
  if (process.env.SLOW) await (await a.context().newCDPSession(a)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
  const b = await dev('computador', { viewport: { width: 1280, height: 760 } });
  await a.goto(URL0);
  // zerar geral: apaga partida e XP antigos, mantém nome, e só uma vez
  await a.evaluate(() => { localStorage.clear(); localStorage.setItem('xdz_me', '{"name":"Velho","av":2}'); localStorage.setItem('xdz_progress', '{"xp":500,"wins":9}'); localStorage.setItem('xdz_room', '"BCDFG"'); localStorage.setItem('xdz_state_BCDFG', '{}'); localStorage.setItem('outro-site', '1'); });
  await a.reload(); await a.waitForSelector('#home:not([hidden])');
  assert.deepEqual(await a.evaluate(() => Object.keys(localStorage).sort()), ['outro-site', 'xdz_id', 'xdz_me', 'xdz_reset']); assert.equal(await a.textContent('#xptext'), '0 de 100 XP'); assert.equal(await a.inputValue('#name'), 'Velho');
  await a.evaluate(() => localStorage.setItem('xdz_progress', '{"xp":40}')); await a.reload(); await a.waitForSelector('#home:not([hidden])'); assert.equal(await a.textContent('#xptext'), '40 de 100 XP');
  await a.evaluate(() => { localStorage.removeItem('xdz_progress'); localStorage.removeItem('xdz_me'); }); await a.reload();
  await shot(a, '1-home-cel');
  await a.click('#create'); assert(await a.isVisible('#home'), 'sem nome não cria');
  await a.fill('#name', 'Vini'); await a.click('#create'); await a.waitForSelector('#lobby:not([hidden])');
  const code = await a.textContent('#bigcode'); assert.match(code, /^[BCDFGHJKMNPQRSTVWXZ]{5}$/); await shot(a, '2-lobby-cel');
  await b.goto(URL0); await b.fill('#name', 'Primo'); await b.click('#avatars button:nth-child(3)'); await b.fill('#code', code.toLowerCase()); await shot(b, '3-home-pc'); await b.click('#joinform button');
  for (const p of [a, b]) await p.waitForSelector('#game:not([hidden])');
  const sides = async () => { const w = await a.evaluate(() => (__x.S.first + __x.S.g) % 2 === __x.seat); return w ? [a, b] : [b, a]; };
  let [w, k] = await sides(); await a.waitForTimeout(300); await shot(a, '4-jogo-cel'); await shot(b, '4-jogo-pc');
  await tap(k, 'e7'); await tap(k, 'e5'); assert.equal(await moves(k), '', 'fora da vez não joga');
  await tap(w, 'e2'); await tap(w, 'e5'); assert.equal(await moves(w), '', 'lance ilegal não passa');
  // roque, en passant e capturas
  const g1 = 'e2e4 a7a6 e4e5 d7d5 e5d6 c7d6 g1f3 b8c6 f1c4 g8f6'.split(' ');
  for (let i = 0; i < g1.length; i++) { await mv(i % 2 ? k : w, g1[i]); await ply(i % 2 ? w : k, i + 1); }
  await tap(w, 'b1'); await w.waitForTimeout(200); await shot(w, '5-selecionada');
  await mv(w, 'e1g1'); await ply(k, 11); assert.equal(await moves(a), await moves(b));
  // reação e dica
  await w.click('#emo'); await w.click('#emos button:nth-child(4)'); await k.waitForSelector('.fly.them');
  await k.click('#hint'); await k.waitForFunction(() => /casa rosa/.test(document.querySelector('#say').textContent)); assert.equal(await k.textContent('#hintn'), '4'); await shot(k, '6-dica');
  // recarregar volta pra mesma partida
  await k.reload(); await k.waitForFunction(() => window.__x?.S?.moves.length === 11); 
  // cair a internet, jogar e voltar
  await k.context().setOffline(true); await mv(k, 'h7h6'); await k.context().setOffline(false); await ply(w, 12);
  // adversário fechado: jogada fica guardada
  await k.goto('about:blank'); await mv(w, 'd2d4'); await k.goto(URL0 + '#' + code); await k.waitForFunction(() => window.__x?.S?.moves.length === 13);
  // terceiro aparelho escolhe quem é
  const c = await dev('outro', { viewport: { width: 700, height: 360 } }); await c.goto(URL0); await c.fill('#name', 'Vini'); await c.fill('#code', code); await c.click('#joinform button');
  await c.waitForSelector('#who:not([hidden])'); await c.click('#whobtns button:first-child'); await c.waitForSelector('#game:not([hidden])'); await c.waitForTimeout(300); await shot(c, '7-deitado');
  assert.equal(await moves(c), await moves(a)); await c.context().close();
  // toque torto (quase meia casa fora) e arrastar também valem
  const near = async (p, sq, dx) => { const [x, y] = await p.evaluate(s => __x.screen(s), sq), [x2] = await p.evaluate(s => __x.screen(s), 'b4'), [x3] = await p.evaluate(s => __x.screen(s), 'c4'); return [x + Math.abs(x3 - x2) * dx, y]; };
  const hit = async (p, [x, y]) => p.touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y);
  await hit(k, await near(k, 'b7', .35)); await hit(k, await near(k, 'b5', .4)); await ply(w, 14); assert((await moves(w)).endsWith('b7b5'));
  if (b === w) { const [x, y] = await near(b, 'd4', 0), [X, Y] = await near(b, 'd5', .2); await b.mouse.move(x, y); await b.mouse.down(); await b.mouse.move((x + X) / 2, (y + Y) / 2 - 6, { steps: 4 }); await b.mouse.move(X, Y, { steps: 4 }); await b.mouse.up(); await ply(a, 15); assert((await moves(a)).endsWith('d4d5')); console.log('arrastar: ok'); }
  // o celular descarta o 3D em segundo plano: tem que voltar a desenhar
  const ink = () => a.evaluate(() => { const g = __x.board.renderer.getContext(), d = new Uint8Array(4); __x.board.frame(); g.readPixels(g.drawingBufferWidth / 2, g.drawingBufferHeight / 2, 1, 1, g.RGBA, g.UNSIGNED_BYTE, d); return d[3]; });
  await a.evaluate(async () => { const x = __x.board.renderer.getContext().getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise(r => setTimeout(r, 200)); let n = 0; const B = __x.board, old = B.frame; B.frame = function () { n++; old.call(this); }; x.restoreContext(); await new Promise(r => setTimeout(r, 500)); delete B.frame; window.__redrew = n > 0; });
  assert(await a.evaluate(() => __redrew), 'redesenha sozinho depois de perder o 3D'); assert.equal(await ink(), 255);
  // conexão morta sem aviso + volta do segundo plano: reconecta
  await a.evaluate(async () => { const r = __x.room; r.clients.forEach(c => { c.removeAllListeners('message'); }); r.hiddenAt = Date.now() - 5000; document.dispatchEvent(new Event('visibilitychange')); });
  const n0 = await b.evaluate(() => __x.S.moves.length), turnB = await b.evaluate(() => /Sua vez/.test(document.querySelector('#turn').textContent));
  if (turnB) { await mv(b, b === w ? 'a2a3' : 'a6a5'); await ply(a, n0 + 1); }
  // pedir para voltar: recusar e depois aceitar
  const len = p => p.evaluate(() => __x.S.moves.length); const n1 = await len(a);
  await a.click('#undo'); await b.waitForSelector('#askbox:not([hidden])'); await shot(b, '13-pedido'); await b.click('#askno');
  await a.waitForFunction(() => /não quis/.test(document.querySelector('#say').textContent)); assert.equal(await len(a), n1);
  await a.click('#undo'); await b.waitForSelector('#askbox:not([hidden])'); await b.click('#askyes');
  await a.waitForFunction(n => __x.S.moves.length < n, n1); await a.waitForFunction(() => /deixou/.test(document.querySelector('#say').textContent));
  const n2 = await len(a); assert(n1 - n2 === 1 || n1 - n2 === 2); assert.equal(await moves(a), await moves(b)); assert(await a.evaluate(() => /Sua vez/.test(document.querySelector('#turn').textContent)), 'volta a ser a vez de quem pediu');
  await b.reload(); await b.waitForFunction(n => window.__x?.S?.moves.length === n, n2); await a.waitForTimeout(1600); assert.equal(await len(a), n2, 'jogada desfeita não ressuscita');
  // desistir
  await k.click('#menu'); await k.click('#quit'); await k.click('#sureyes'); for (const p of [a, b]) await p.waitForSelector('#end:not([hidden])');
  assert.equal(await w.textContent('#endt'), 'Você venceu!'); assert.equal(await k.textContent('#endt'), 'Quase!'); await shot(w, '8-venceu');
  // revanche troca as cores
  await a.click('#again'); await b.waitForSelector('#rmnote:not([hidden])'); await b.click('#again');
  for (const p of [a, b]) await p.waitForFunction(() => __x.S.g === 1 && __x.S.moves.length === 0);
  const [w2, k2] = await sides(); assert.equal(w2, k); assert.equal(await w.textContent('#score'), '1 x 0'); w = w2; k = k2;
  // promoção e mate
  await w.click('#view'); await k.click('#view');
  const g2 = 'h2h4 g7g5 h4g5 h7h6 g5h6 a7a6 h6h7 a6a5'.split(' ');
  for (let i = 0; i < g2.length; i++) { await mv(i % 2 ? k : w, g2[i]); await ply(i % 2 ? w : k, i + 1); }
  await shot(w, '9-de-cima'); await tap(w, 'h7'); await tap(w, 'g8'); await w.waitForSelector('#promo:not([hidden])'); await w.click('[data-p=q]'); await ply(k, 9);
  assert((await moves(k)).endsWith('h7g8q')); await mv(k, 'a5a4'); await ply(w, 10); await shot(k, '10-promovida');
  await w.click('#menu'); await w.click('#quit'); await w.click('#sureyes'); for (const p of [a, b]) await p.waitForSelector('#end:not([hidden])');
  await a.click('#again'); await b.click('#again'); for (const p of [a, b]) await p.waitForFunction(() => __x.S.g === 2);
  [w, k] = await sides(); const g3 = 'f2f3 e7e5 g2g4 d8h4'.split(' '); for (let i = 0; i < 4; i++) { await mv(i % 2 ? k : w, g3[i]); await ply(i % 2 ? w : k, i + 1); }
  for (const p of [a, b]) { await p.waitForSelector('#reopen:not([hidden])'); assert(await p.isHidden('#end'), 'explica antes do resultado'); assert.match(await p.textContent('#say'), /Xeque-mate! A dama ataca/); }
  await shot(a, '14-explica-cel'); await shot(b, '14-explica-pc'); for (const p of [a, b]) { await p.click('#reopen'); await p.waitForSelector('#end:not([hidden])'); } assert.match(await k.textContent('#ends'), /Xeque-mate/); await shot(w, '11-mate');
  await a.click('#end [data-home]'); await shot(a, '12-home-xp'); assert.notEqual(await a.textContent('#xptext'), '0 de 100 XP');
  const over = await a.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(over <= 0, 'sem rolagem lateral');
  // código que não existe
  await a.fill('#code', 'ZZZZZ'); await a.click('#joinform button'); await a.waitForSelector('#nofind:not([hidden])');
  // convite: quem abre o link vê só a tela de entrar
  const d = await dev('convidado', { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true }), e = await dev('dono', { viewport: { width: 1000, height: 700 } });
  await e.goto(URL0); await e.fill('#name', 'Dono'); await e.keyboard.press('Enter'); await e.waitForSelector('#lobby:not([hidden])'); const c2 = await e.textContent('#bigcode');
  await d.goto(URL0 + '#' + c2); await d.waitForSelector('#invite:not([hidden])'); assert(await d.isHidden('#create')); await shot(d, '15-convite');
  await d.fill('#invname', 'Convidado'); await d.keyboard.press('Enter'); for (const p of [d, e]) await p.waitForSelector('#game:not([hidden])'); await d.waitForTimeout(300); await shot(d, '16-jogo-pequeno');
  const real = errs.filter(e => !/ERR_INTERNET_DISCONNECTED|WebSocket/.test(e)); assert.deepEqual(real, []); console.log('OK: tudo passou');
} catch (e) { console.error(e, errs); process.exitCode = 1; } finally { await br.close(); process.exit(); }
