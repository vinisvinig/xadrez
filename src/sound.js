let ctx, off = false; try { off = localStorage.getItem('xdz_mute') === '1'; } catch { /* sem armazenamento */ }
export const muted = () => off;
export const mute = v => { off = v; try { localStorage.setItem('xdz_mute', v ? '1' : '0'); } catch { /* sem armazenamento */ } };
const T = { // [nota, início, duração, tipo, volume]
  tap: [[520, 0, .06, 'sine', .12]], pop: [[420, 0, .07, 'sine', .15], [760, .05, .09, 'sine', .13]],
  move: [[240, 0, .07, 'triangle', .3], [180, .05, .08, 'triangle', .25]],
  capture: [[300, 0, .08, 'square', .1], [620, .07, .12, 'triangle', .25], [930, .15, .14, 'triangle', .2]],
  check: [[740, .1, .12, 'triangle', .22], [740, .26, .2, 'triangle', .22]],
  start: [[392, 0, .12, 'triangle', .2], [523, .12, .12, 'triangle', .2], [659, .24, .2, 'triangle', .2]],
  win: [[523, 0, .14, 'triangle', .25], [659, .13, .14, 'triangle', .25], [784, .26, .14, 'triangle', .25], [1047, .4, .5, 'triangle', .28]],
  lose: [[440, 0, .2, 'triangle', .2], [370, .2, .2, 'triangle', .2], [330, .4, .4, 'triangle', .2]],
};
addEventListener('pointerdown', () => { ctx ||= window.AudioContext && new AudioContext(); if (ctx?.state === 'suspended') ctx.resume(); }, { capture: true });
export function play(k) {
  if (off || !ctx || ctx.state !== 'running') return;
  for (const [f, at, d, type, v] of T[k]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + .02);
  }
}
