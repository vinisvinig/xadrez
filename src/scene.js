import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const COL = { w: 0xfff3dc, b: 0x4a3aa0, light: 0xf1ecc4, dark: 0x4fb37b, frame: 0x8a5a35, side: 0x6b4226 };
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
    ...ring(5, .235, (x, z, i) => new THREE.BoxGeometry(.13, .15, .15).rotateY(-i / 5 * 2 * Math.PI).translate(x, .89, z))]),
  n: knight,
  b: () => fuse([lathe([...foot(.32), [.18, .24], [.13, .5], [.23, .55], [.21, .6], [.25, .74], [.2, .92], [.08, 1.06], [0, 1.09]]), ball(.075, 0, 1.13, 0)]),
  q: () => fuse([lathe([...foot(.36), [.22, .26], [.16, .6], [.27, .66], [.22, .71], [.25, .9], [.33, 1.1], [.24, 1.08], [0, 1.02]]),
    ...ring(7, .3, (x, z) => ball(.062, x, 1.14, z)), ball(.1, 0, 1.12, 0)]),
  k: () => fuse([lathe([...foot(.37), [.24, .26], [.18, .64], [.3, .7], [.24, .75], [.26, .95], [.32, 1.12], [.27, 1.17], [0, 1.22]]),
    box(.1, .32, .1, 0, 1.36, 0), box(.27, .1, .1, 0, 1.39, 0)]),
};
// onde ficam os olhinhos: altura, afastamento, frente
const FACE = { p: [.63, .08, .19], r: [.52, .09, .215], b: [.76, .09, .22], q: [.86, .09, .225], k: [.9, .095, .235] };

export const sqPos = sq => new THREE.Vector3(sq.charCodeAt(0) - 97 - 3.5, 0, 4.5 - +sq[1]);
const ease = t => 1 - (1 - t) ** 3;

export class Board3D {
  constructor(el, onTap) {
    this.el = el; this.onTap = onTap; this.pieces = new Map(); this.tweens = []; this.side = 'w'; this.top = false; this.moved = false;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    el.append(r.domElement);
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(32, 1, 1, 80);
    this.ctl = new OrbitControls(this.cam, r.domElement);
    Object.assign(this.ctl, { enablePan: false, enableDamping: false, maxPolarAngle: 1.25, minDistance: 7, maxDistance: 32, rotateSpeed: .7 });
    this.ctl.addEventListener('start', () => { this.moved = true; });
    this.ctl.addEventListener('change', () => this.wake());

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb7d6c0, 1.7));
    const sun = new THREE.DirectionalLight(0xfff2d8, 2.3);
    sun.position.set(-5, 11, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 26 });
    this.scene.add(sun);
    this.buildBoard();
    this.marks = new THREE.Group(); this.scene.add(this.marks);

    this.geo = {}; for (const k in GEO) this.geo[k] = GEO[k]();
    this.mat = {
      w: new THREE.MeshStandardMaterial({ color: COL.w, roughness: .42 }),
      b: new THREE.MeshStandardMaterial({ color: COL.b, roughness: .38 }),
      ink: new THREE.MeshBasicMaterial({ color: 0x1d1838 }), eye: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    };
    this.eyeGeo = new THREE.SphereGeometry(.052, 12, 10); this.pupGeo = new THREE.SphereGeometry(.033, 10, 8);

    let down = null;
    r.domElement.addEventListener('pointerdown', e => { down = e.isPrimary ? [e.clientX, e.clientY] : null; });
    r.domElement.addEventListener('pointerup', e => {
      if (!down || !e.isPrimary) return;
      const far = Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 9; down = null;
      if (!far) this.tap(e);
    });
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
  }
  buildBoard() {
    const b = new THREE.Mesh(new RoundedBoxGeometry(9.1, .7, 9.1, 4, .22), new THREE.MeshStandardMaterial({ color: COL.frame, roughness: .6 }));
    b.position.y = -.4; b.receiveShadow = true; this.scene.add(b);
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const x = c.getContext('2d'), u = 1024 / 9;
    const hex = n => '#' + n.toString(16).padStart(6, '0');
    x.fillStyle = hex(COL.frame); x.fillRect(0, 0, 1024, 1024);
    for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
      x.fillStyle = hex((f + r) % 2 ? COL.dark : COL.light);
      x.fillRect((f + .5) * u, (r + .5) * u, u + 1, u + 1);
    }
    x.fillStyle = '#ffe3b8'; x.font = `700 ${u * .3}px "Baloo 2", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const put = (t, px, py, flip) => { x.save(); x.translate(px, py); if (flip) x.rotate(Math.PI); x.fillText(t, 0, 0); x.restore(); };
    for (let i = 0; i < 8; i++) {
      const p = (i + 1) * u;
      put('abcdefgh'[i], p, 8.76 * u); put('abcdefgh'[i], p, .24 * u, true);
      put(String(8 - i), .25 * u, p); put(String(8 - i), 8.75 * u, p, true);
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ map: tex, roughness: .75 }));
    top.rotation.x = -Math.PI / 2; top.position.y = -.045; top.receiveShadow = true;
    this.scene.add(top); this.floor = top;
    b.scale.set(1.03, 1, 1.03);
  }
  make(type, color, sq) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(this.geo[type], this.mat[color]); m.castShadow = m.receiveShadow = true; g.add(m);
    const eye = (x, y, z, px, pz) => {
      const a = new THREE.Mesh(this.eyeGeo, this.mat.eye); a.position.set(x, y, z);
      const b = new THREE.Mesh(this.pupGeo, this.mat.ink); b.position.set(x + px, y, z + pz); g.add(a, b);
    };
    if (type === 'n') { eye(-.145, .72, .12, -.028, .012); eye(.145, .72, .12, .028, .012); }
    else { const [y, x, z] = FACE[type]; eye(-x, y, z - .02, 0, .03); eye(x, y, z - .02, 0, .03); }
    g.position.copy(sqPos(sq)); g.position.y = -.04; g.rotation.y = color === 'w' ? Math.PI : 0;
    g.userData = { type, color, sq, yaw: g.rotation.y };
    this.scene.add(g); return g;
  }
  setPosition(board) {
    this.tweens = [];
    [...this.scene.children].filter(o => o.userData.type || o.userData.bit).forEach(o => this.scene.remove(o));
    this.pieces.clear(); this.sel = null;
    board.flat().forEach(p => p && this.pieces.set(p.square, this.make(p.type, p.color, p.square)));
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
    if (this.sel) { const o = this.sel, y = o.position.y, r = o.rotation.y; this.tween(160, t => { o.position.y = y + (-.04 - y) * t; o.rotation.y = r + (o.userData.yaw - r) * t; }); this.sel = null; }
    const o = sq && this.pieces.get(sq); if (!o) return;
    this.sel = o; const r = o.rotation.y; // a peça escolhida pula e vira pra olhar pra você
    this.tween(300, t => { o.position.y = -.04 + ease(t) * .22 + Math.sin(t * Math.PI) * .2; o.rotation.y = r + Math.PI * ease(t); });
  }
  jump(sq) { const o = this.pieces.get(sq); if (o) this.tween(500, t => { o.position.y = -.04 + Math.abs(Math.sin(t * Math.PI * 2)) * .35; }); }
  // marks: [{sq, kind: 'last' | 'sel' | 'dot' | 'ring' | 'check' | 'hint'}]
  mark(list) {
    this.marks.clear();
    this.mg ||= { tile: new THREE.PlaneGeometry(1, 1), dot: new THREE.CircleGeometry(.17, 28), ring: new THREE.RingGeometry(.38, .48, 36) };
    const C = { last: [0xffc93c, .7], sel: [0xffb400, .9], dot: [0x23508f, .75], ring: [0xe8453c, .95], check: [0xff3b30, .8], hint: [0x2f9bff, .75] };
    this.mm ||= Object.fromEntries(Object.entries(C).map(([k, [color, opacity]]) => [k, new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false })]));
    list.forEach(({ sq, kind }, i) => {
      const o = new THREE.Mesh(this.mg[kind] || this.mg.tile, this.mm[kind]);
      o.rotation.x = -Math.PI / 2; o.position.copy(sqPos(sq)); o.position.y = kind === 'dot' || kind === 'ring' ? -.025 : -.035; o.renderOrder = i; this.marks.add(o);
    });
    this.wake();
  }
  tap(e) {
    const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), this.cam);
    const hit = ray.intersectObjects([...this.pieces.values()], true)[0];
    const fl = ray.intersectObject(this.floor)[0];
    let square = null;
    if (fl) { const f = Math.floor(fl.point.x + 4), k = Math.floor(4 - fl.point.z); if (f >= 0 && f < 8 && k >= 0 && k < 8) square = 'abcdefgh'[f] + (k + 1); }
    this.onTap({ piece: hit ? hit.object.parent.userData.sq : null, square });
  }
  view(side, top = this.top) { this.side = side; this.top = top; this.moved = false; this.fit(); }
  fit() {
    const portrait = this.cam.aspect < 1.15, el = this.top ? 1.5 : portrait ? 1.08 : .98, z = this.side === 'w' ? 1 : -1;
    const dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el) * z), pts = [];
    for (const x of [-1, 1]) for (const q of [-1, 1]) pts.push(new THREE.Vector3(x * 4.7, -.05, q * 4.7), new THREE.Vector3(x * 4.6, -.7, q * 4.6), new THREE.Vector3(x * 3.8, 1.3, q * 3.6));
    this.ctl.target.set(0, 0, 0);
    let lo = 7, hi = 40;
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
    this.renderer.render(this.scene, this.cam);
    if (this.tweens.length) this.wake();
  }
  screen(sq) { // usado nos testes: ponto na tela de uma casa
    const v = sqPos(sq).setY(this.pieces.has(sq) ? .5 : 0).project(this.cam), r = this.renderer.domElement.getBoundingClientRect();
    return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
  }
}
