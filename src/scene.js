import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const COL = { w: 0xffffff, b: 0x43229c, light: 0x9ad9c4, dark: 0x2f8f7c, frame: 0x1f3a4d };
const EDGE = 8.7; // lado do tabuleiro com a moldura
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 28);
const ball = (r, x, y, z) => new THREE.SphereGeometry(r, 18, 14).translate(x, y, z);
const box = (w, h, d, x, y, z) => new RoundedBoxGeometry(w, h, d, 2, .03).translate(x, y, z);
const fuse = list => mergeGeometries(list.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); n.clearGroups(); return n; }));

// base gordinha igual para todas
const foot = r => [[0, 0], [r, 0], [r + .02, .05], [r, .13], [r - .06, .17]];
const ring = (n, r, f) => Array.from({ length: n }, (_, i) => f(Math.cos(i / n * 2 * Math.PI) * r, Math.sin(i / n * 2 * Math.PI) * r, i));

function knight() {
  // cabeça de cavalo de perfil, com o focinho virado para +z
  const s = new THREE.Shape();
  s.moveTo(-.25, 0); s.lineTo(.2, 0);
  s.bezierCurveTo(.2, .14, .06, .2, .09, .3);
  s.bezierCurveTo(.16, .27, .24, .22, .33, .23);
  s.bezierCurveTo(.43, .25, .43, .38, .37, .43);
  s.bezierCurveTo(.28, .51, .24, .62, .12, .68);
  s.lineTo(.06, .82); s.lineTo(-.04, .69);
  s.bezierCurveTo(-.27, .62, -.33, .3, -.25, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: .18, bevelEnabled: true, bevelSize: .045, bevelThickness: .06, bevelSegments: 4, curveSegments: 10 });
  g.translate(0, .16, -.09).rotateY(-Math.PI / 2);
  const mane = [.28, .44, .6, .74].map((y, i) => ball(.075, 0, y + .16, -[.3, .29, .24, .14][i]));
  return fuse([lathe([...foot(.34), [0, .17]]), g, ...mane]);
}

const GEO = {
  p: () => fuse([lathe([...foot(.29), [.17, .22], [.12, .36], [.2, .4], [.19, .44], [0, .45]]), ball(.215, 0, .6, 0)]),
  r: () => fuse([lathe([...foot(.34), [.25, .22], [.22, .62], [.31, .68], [.31, .84], [0, .84]]),
    ...ring(5, .235, (x, z, i) => new RoundedBoxGeometry(.14, .16, .15, 2, .035).rotateY(-i / 5 * 2 * Math.PI).translate(x, .89, z))]),
  n: knight,
  b: () => fuse([lathe([...foot(.32), [.18, .24], [.13, .5], [.23, .55], [.21, .6], [.25, .74], [.2, .92], [.08, 1.06], [0, 1.09]]), ball(.075, 0, 1.13, 0)]),
  q: () => fuse([lathe([...foot(.36), [.22, .26], [.16, .6], [.27, .66], [.22, .71], [.25, .9], [.33, 1.1], [.24, 1.08], [0, 1.02]]),
    ...ring(7, .3, (x, z) => ball(.062, x, 1.14, z)), ball(.1, 0, 1.12, 0)]),
  k: () => fuse([lathe([...foot(.37), [.24, .26], [.18, .64], [.3, .7], [.24, .75], [.26, .95], [.32, 1.12], [.27, 1.17], [0, 1.22]]),
    box(.1, .32, .1, 0, 1.36, 0), box(.27, .1, .1, 0, 1.39, 0)]),
};
const HEAD = { p: .65, r: .8, n: .8, b: .95, q: 1.05, k: 1.15 };
// onde ficam os olhinhos: altura, afastamento, frente
const FACE = { p: [.63, .08, .19], r: [.52, .09, .215], b: [.76, .09, .22], q: [.86, .09, .225], k: [.9, .095, .235] };

const paint = (g, hex) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
// junta corpo e olhos numa malha só (leve para o celular)
function dress(geo, type, color) {
  const eyes = [], eye = (x, y, z, px, pz) => eyes.push(paint(ball(.058, x, y, z), color === 'w' ? 0xbfe3ff : 0xffffff), paint(ball(.038, x + px, y, z + pz), 0x120c2c));
  if (type === 'n') { eye(-.145, .72, .12, -.028, .012); eye(.145, .72, .12, .028, .012); }
  else { const [y, x, z] = FACE[type]; eye(-x, y, z - .02, 0, .032); eye(x, y, z - .02, 0, .032); }
  return fuse([paint(geo.clone(), COL[color]), ...eyes]);
}
// contorno de desenho animado: a mesma forma, um pouco maior, vista por dentro
function outline(color) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .03;'); };
  return m;
}

export const sqPos = sq => new THREE.Vector3(sq.charCodeAt(0) - 97 - 3.5, 0, 4.5 - +sq[1]);
const ease = t => 1 - (1 - t) ** 3;

export class Board3D {
  constructor(el, { onTap, choices }) {
    this.el = el; this.onTap = onTap; this.choices = choices; this.pieces = new Map(); this.tweens = []; this.side = 'w'; this.top = false; this.moved = false;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    el.append(r.domElement);
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(26, 1, 1, 80);
    this.ctl = new OrbitControls(this.cam, r.domElement);
    // no celular um dedo só joga; girar e dar zoom é com dois
    this.ctl.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE };
    Object.assign(this.ctl, { enablePan: false, enableDamping: false, maxPolarAngle: 1.25, minDistance: 7, maxDistance: 60, rotateSpeed: .7 });
    this.ctl.addEventListener('start', () => { this.moved = true; });
    this.ctl.addEventListener('change', () => this.wake());

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb7d6c0, 1.7));
    const sun = new THREE.DirectionalLight(0xfff2d8, 2.3);
    sun.position.set(-5, 11, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 26 });
    r.shadowMap.autoUpdate = false;
    this.scene.add(sun);
    this.buildBoard();
    this.marks = new THREE.Group(); this.scene.add(this.marks);

    this.geo = {}; for (const k in GEO) this.geo[k] = GEO[k]();
    this.mat = {
      body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42 }),
      w: new THREE.MeshBasicMaterial({ color: COL.w }), b: new THREE.MeshBasicMaterial({ color: COL.b }),
      line: { w: outline(0x1b1440), b: outline(0xffffff) },
    };
    this.skin = {};
    for (const k in this.geo) for (const c of ['w', 'b']) this.skin[k + c] = dress(this.geo[k], k, c);

    // captura: decide antes do OrbitControls se o toque é na peça ou para girar
    const cv = r.domElement;
    el.addEventListener('pointerdown', e => this.pressStart(e), true);
    cv.addEventListener('pointermove', e => this.pressMove(e));
    cv.addEventListener('pointerup', e => this.pressEnd(e));
    cv.addEventListener('pointercancel', () => this.pressCancel());
    cv.addEventListener('contextmenu', e => e.preventDefault());
    // O celular pode descartar o 3D ou o quadro pendente quando a página sai da tela.
    const revive = () => { cancelAnimationFrame(this.raf); this.raf = 0; this.dirty = true; this.resize(); this.wake(); };
    cv.addEventListener('webglcontextrestored', () => setTimeout(revive));
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && revive());
    addEventListener('pageshow', revive);
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
  }
  buildBoard() {
    const b = new THREE.Mesh(new RoundedBoxGeometry(EDGE + .25, .7, EDGE + .25, 4, .22), new THREE.MeshStandardMaterial({ color: COL.frame, roughness: .6 }));
    b.position.y = -.4; b.receiveShadow = true; this.scene.add(b);
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const x = c.getContext('2d'), u = 1024 / EDGE, o = (EDGE - 8) / 2;
    const hex = n => '#' + n.toString(16).padStart(6, '0');
    x.fillStyle = hex(COL.frame); x.fillRect(0, 0, 1024, 1024);
    for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
      x.fillStyle = hex((f + r) % 2 ? COL.dark : COL.light);
      x.fillRect((f + o) * u, (r + o) * u, u + 1, u + 1);
    }
    x.fillStyle = '#ffffff'; x.font = `700 ${u * .27}px "Baloo 2", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const put = (t, px, py, flip) => { x.save(); x.translate(px, py); if (flip) x.rotate(Math.PI); x.fillText(t, 0, 0); x.restore(); };
    for (let i = 0; i < 8; i++) {
      const p = (i + o + .5) * u, far = (EDGE - o / 2 + .02) * u, near = (o / 2 - .02) * u;
      put('abcdefgh'[i], p, far); put('abcdefgh'[i], p, near, true);
      put(String(8 - i), near, p); put(String(8 - i), far, p, true);
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(EDGE, EDGE), new THREE.MeshStandardMaterial({ map: tex, roughness: .75 }));
    top.rotation.x = -Math.PI / 2; top.position.y = -.045; top.receiveShadow = true;
    this.scene.add(top); this.floor = top;
  }
  make(type, color, sq) {
    const g = new THREE.Group(), m = new THREE.Mesh(this.skin[type + color], this.mat.body);
    m.castShadow = m.receiveShadow = true;
    g.add(m, new THREE.Mesh(this.geo[type], this.mat.line[color]));
    g.position.copy(sqPos(sq)); g.position.y = -.04; g.rotation.y = color === 'w' ? Math.PI : 0;
    g.userData = { type, color, sq, yaw: g.rotation.y };
    this.scene.add(g); return g;
  }
  setPosition(board) {
    this.tweens = [];
    [...this.scene.children].filter(o => o.userData.type || o.userData.bit).forEach(o => this.scene.remove(o));
    this.pieces.clear(); this.sel = null; this.press = null; this.ctl.enabled = true;
    board.flat().forEach(p => p && this.pieces.set(p.square, this.make(p.type, p.color, p.square)));
    this.dirty = true;
    this.wake();
  }
  tween(ms, fn, done, delay = 0) { this.tweens.push({ t0: performance.now() + (calm.matches ? 0 : delay), ms: calm.matches ? 1 : ms, fn, done }); this.wake(); }
  move(m) {
    this.select(null);
    const slide = (from, to, hop) => {
      const o = this.pieces.get(from); if (!o) return;
      this.pieces.delete(from); this.pieces.set(to, o); o.userData.sq = to;
      const a = o.position.clone(), b = sqPos(to);
      this.tween(420, t => { const e = ease(t); o.position.set(a.x + (b.x - a.x) * e, -.04 + Math.sin(Math.PI * e) * hop, a.z + (b.z - a.z) * e); });
      return o;
    };
    if (m.captured) {
      const s = m.flags.includes('e') ? m.to[0] + m.from[1] : m.to, v = this.pieces.get(s);
      this.pieces.delete(s);
      if (v) {
        this.tween(520, t => { v.position.y = -.04 + Math.sin(t * Math.PI * .6) * 2; v.rotation.y = v.userData.yaw + t * 9; v.scale.setScalar(Math.max(.001, 1 - t * t)); }, () => this.scene.remove(v), 170);
        this.burst(sqPos(s), v.userData.color);
      }
    }
    const o = slide(m.from, m.to, m.piece === 'n' ? 1.3 : .55);
    if (m.flags.includes('k')) slide('h' + m.from[1], 'f' + m.from[1], .3);
    if (m.flags.includes('q')) slide('a' + m.from[1], 'd' + m.from[1], .3);
    if (m.promotion && o) {
      const n = this.make(m.promotion, m.color, m.to); n.scale.setScalar(.001); this.pieces.set(m.to, n);
      this.tween(380, t => { n.scale.setScalar(Math.max(.001, ease(t))); n.rotation.y = n.userData.yaw + (1 - ease(t)) * 6; }, () => this.scene.remove(o), 380);
    }
  }
  burst(p, color) {
    if (calm.matches) return;
    this.bit ||= new THREE.SphereGeometry(.07, 8, 6);
    for (let i = 0; i < 9; i++) {
      const o = new THREE.Mesh(this.bit, this.mat[color]), a = i / 9 * 6.28; o.userData.bit = true; o.visible = false; this.scene.add(o);
      this.tween(600, t => { o.visible = true; o.position.set(p.x + Math.cos(a) * t * 1.1, .3 + t * 1.9 - t * t * 2.2, p.z + Math.sin(a) * t * 1.1); o.scale.setScalar(Math.max(.001, 1 - t)); }, () => this.scene.remove(o), 200);
    }
  }
  select(sq) {
    if (this.sel) { const o = this.sel, y = o.position.y, r = o.rotation.y, a = o.position.clone(), h = sqPos(o.userData.sq); this.tween(160, t => { o.position.x = a.x + (h.x - a.x) * t; o.position.z = a.z + (h.z - a.z) * t; o.position.y = y + (-.04 - y) * t; o.rotation.y = r + (o.userData.yaw - r) * t; }); this.sel = null; }
    const o = sq && this.pieces.get(sq); if (!o) return;
    this.sel = o; const r = o.rotation.y; // a peça escolhida pula e vira pra olhar pra você
    this.tween(300, t => { if (this.held === o) return; o.position.y = -.04 + ease(t) * .22 + Math.sin(t * Math.PI) * .2; o.rotation.y = r + Math.PI * ease(t); });
  }
  jump(sq) { const o = this.pieces.get(sq); if (o) this.tween(500, t => { o.position.y = -.04 + Math.abs(Math.sin(t * Math.PI * 2)) * .35; }); }
  // marks: [{sq, kind: 'last' | 'sel' | 'move' | 'dot' | 'ring' | 'take' | 'check' | 'hint' | 'danger' | 'x' | 'line'}]
  mark(list) {
    this.marks.clear();
    this.mg ||= { tile: new THREE.PlaneGeometry(1, 1), dot: new THREE.CircleGeometry(.2, 28), ring: new THREE.RingGeometry(.37, .49, 36), x: mergeGeometries([1, -1].map(s => new THREE.PlaneGeometry(.14, .8).rotateZ(s * Math.PI / 4))) };
    const C = { last: [0xd7c6ff, .6], sel: [0xff9a1f, 1], move: [0xffe04a, .8], dot: [0x1b1440, .9], take: [0xff8a7a, .85], ring: [0xc4161c, 1], check: [0xff3b30, .95], hint: [0xff5fb0, .95], danger: [0xff7a00, 1], x: [0xc4161c, 1], line: [0xc4161c, .95] };
    this.mm ||= Object.fromEntries(Object.entries(C).map(([k, [color, opacity]]) => [k, new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false })]));
    list.forEach(({ sq, kind, to }, i) => {
      const o = new THREE.Mesh(kind === 'danger' ? this.mg.ring : this.mg[kind] || this.mg.tile, this.mm[kind]);
      if (kind === 'line') { // risco no chão, do atacante até o rei
        const a = sqPos(sq), b = sqPos(to), g = new THREE.Group(); o.scale.set(.16, a.distanceTo(b), 1); o.rotation.x = -Math.PI / 2; o.renderOrder = i;
        g.add(o); g.position.lerpVectors(a, b, .5).setY(-.015); g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); this.marks.add(g); return;
      }
      o.rotation.x = -Math.PI / 2; o.position.copy(sqPos(sq)); o.position.y = ['dot', 'ring', 'x', 'danger'].includes(kind) ? -.02 : -.035; o.renderOrder = i; this.marks.add(o);
    });
    this.wake();
  }
  px(v) { const r = this.box, p = v.project(this.cam); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; }
  // Toque com folga: vale a peça ou casa possível mais perto do dedo, não só a que ele acertou em cheio.
  pick(x, y) {
    const { owns, targets } = this.choices(); this.box = this.renderer.domElement.getBoundingClientRect();
    let best = null, bd = .72;
    const test = (sq, own) => {
      const o = this.pieces.get(sq), [ax] = this.px(sqPos(sq).add(new THREE.Vector3(-.5, 0, 0))), [bx] = this.px(sqPos(sq).add(new THREE.Vector3(.5, 0, 0))),
        size = Math.abs(bx - ax) || 1, [, ay] = this.px(sqPos(sq).add(new THREE.Vector3(0, 0, -.5))), [, by] = this.px(sqPos(sq).add(new THREE.Vector3(0, 0, .5)));
      const tall = Math.abs(by - ay) || 1, top = o ? HEAD[o.userData.type] : 0;
      for (const h of o ? [0, top / 2, top] : [0]) {
        const [px, py] = this.px(sqPos(sq).setY(h)), d = Math.hypot((px - x) / size, (py - y) / tall) * (own ? 1 : .9);
        if (d < bd) { bd = d; best = { sq, own }; }
      }
    };
    owns.forEach(s => test(s, true)); targets.forEach(s => test(s, false));
    return best;
  }
  floorAt(x, y) {
    const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), this.cam);
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
  }
  pressStart(e) {
    if (e.target !== this.renderer.domElement) return;
    if (!e.isPrimary) { if (this.press && !this.press.drag) this.press = null; return; }
    if (e.button) return;
    const hit = this.pick(e.clientX, e.clientY);
    this.press = { x: e.clientX, y: e.clientY, hit, drag: false, id: e.pointerId };
    this.ctl.enabled = !hit; // em cima de peça, arrastar move a peça em vez da câmera
    if (hit) try { e.target.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
  }
  pressMove(e) {
    const p = this.press; if (!p || e.pointerId !== p.id || !p.hit?.own) return;
    if (!p.drag) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < (e.pointerType === 'mouse' ? 8 : 16)) return;
      p.drag = true; if (this.sel?.userData.sq !== p.hit.sq) this.onTap(p.hit.sq, true);
    }
    const o = this.sel, f = this.floorAt(e.clientX, e.clientY); if (!o || !f) return;
    o.position.set(THREE.MathUtils.clamp(f.x, -4.3, 4.3), .3, THREE.MathUtils.clamp(f.z, -4.3, 4.3)); this.dirty = true; this.held = o; this.wake();
  }
  pressEnd(e) {
    const p = this.press; if (!p || e.pointerId !== p.id) { if (!p) this.ctl.enabled = true; return; }
    this.press = null; this.ctl.enabled = true;
    if (!p.drag) { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 24) this.onTap(p.hit?.sq ?? null, !!p.hit?.own); return; }
    this.held = null;
    const f = this.floorAt(e.clientX, e.clientY), sq = this.sel?.userData.sq;
    const to = f && this.choices().targets.map(s => [s, sqPos(s).distanceTo(f)]).filter(a => a[1] < .8).sort((a, b) => a[1] - b[1])[0];
    if (to) this.onTap(to[0], false); else if (sq) this.home();
  }
  pressCancel() { const d = this.press?.drag; this.press = null; this.held = null; this.ctl.enabled = true; if (d) this.home(); }
  home() { const o = this.sel; if (!o) return; const a = o.position.clone(), h = sqPos(o.userData.sq).setY(.18); this.tween(180, t => o.position.lerpVectors(a, h, ease(t))); }
  view(side, top = this.top) { this.side = side; this.top = top; this.moved = false; this.fit(); }
  fit() {
    const portrait = this.cam.aspect < 1.15, el = this.top ? 1.5 : portrait ? 1.14 : 1.02, z = this.side === 'w' ? 1 : -1;
    const dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el) * z), pts = [];
    for (const x of [-1, 1]) for (const q of [-1, 1]) pts.push(new THREE.Vector3(x * 4.45, -.05, q * 4.45), new THREE.Vector3(x * 4.4, -.7, q * 4.4), new THREE.Vector3(x * 3.7, 1.2, q * 3.5));
    this.ctl.target.set(0, 0, 0);
    let lo = 7, hi = 60;
    for (let i = 0; i < 18; i++) {
      const d = (lo + hi) / 2; this.cam.position.copy(dir).multiplyScalar(d); this.cam.lookAt(0, 0, 0); this.cam.updateMatrixWorld();
      pts.every(p => { const v = p.clone().project(this.cam); return Math.abs(v.x) < .99 && Math.abs(v.y) < .98; }) ? hi = d : lo = d;
    }
    this.ctl.maxDistance = hi * 1.3; this.ctl.minDistance = hi * .5;
    this.cam.position.copy(dir).multiplyScalar(hi); this.ctl.update(); this.wake();
  }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.moved ? this.wake() : this.fit();
  }
  wake() { if (!this.raf) this.raf = requestAnimationFrame(() => this.frame()); }
  frame() {
    this.raf = 0; const now = performance.now(), live = this.tweens; this.tweens = [];
    for (const w of live) {
      const t = (now - w.t0) / w.ms;
      if (t < 0) { this.tweens.push(w); continue; }
      w.fn(Math.min(1, t)); if (t >= 1) w.done?.(); else this.tweens.push(w);
    }
    if (live.length || this.dirty) { this.renderer.shadowMap.needsUpdate = true; this.dirty = false; }
    this.renderer.render(this.scene, this.cam);
    if (this.tweens.length) this.wake();
  }
  screen(sq) { // usado nos testes: ponto na tela de uma casa
    const v = sqPos(sq).setY(this.pieces.has(sq) ? .5 : 0).project(this.cam), r = this.renderer.domElement.getBoundingClientRect();
    return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
  }
}
