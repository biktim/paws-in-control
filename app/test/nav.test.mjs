import test from 'node:test';
import assert from 'node:assert/strict';

const N = await import('../src/nav.js');
const ev = (code, extra = {}) => ({ code, key: extra.key ?? '', target: extra.target ?? { tagName: 'DIV' }, ctrlKey: false, metaKey: false, altKey: false, preventDefault() { this.prevented = true; }, ...extra });

test('keyAction maps WASD to panning and the arrows/QE to turning and tilting', () => {
  assert.equal(N.keyAction(ev('KeyW')), 'panF');
  assert.equal(N.keyAction(ev('KeyS')), 'panB');
  assert.equal(N.keyAction(ev('KeyA')), 'panL');
  assert.equal(N.keyAction(ev('KeyD')), 'panR');
  assert.equal(N.keyAction(ev('ArrowLeft')), 'turnL');
  assert.equal(N.keyAction(ev('ArrowRight')), 'turnR');
  assert.equal(N.keyAction(ev('ArrowUp')), 'tiltUp');
  assert.equal(N.keyAction(ev('ArrowDown')), 'tiltDown');
  assert.equal(N.keyAction(ev('KeyQ')), 'turnL');
  assert.equal(N.keyAction(ev('KeyE')), 'turnR');
  assert.equal(N.keyAction(ev('Equal')), 'zoomIn');
  assert.equal(N.keyAction(ev('Minus')), 'zoomOut');
  assert.equal(N.keyAction(ev('KeyR')), 'reset');
  assert.equal(N.keyAction(ev('KeyZ')), null);
});

test('keyAction ignores typing in fields and shortcut combinations', () => {
  for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) assert.equal(N.keyAction(ev('KeyW', { target: { tagName } })), null, tagName);
  assert.equal(N.keyAction(ev('KeyW', { target: { tagName: 'DIV', isContentEditable: true } })), null);
  assert.equal(N.keyAction(ev('KeyW', { ctrlKey: true })), null);
  assert.equal(N.keyAction(ev('KeyD', { metaKey: true })), null);
});

test('hold/release tracks held actions; releaseAll clears them; reset is a one-shot', () => {
  N.releaseAll();
  N.hold('panF'); N.hold('turnL');
  assert.deepEqual([...N.held()].sort(), ['panF', 'turnL']);
  N.release('panF');
  assert.deepEqual([...N.held()], ['turnL']);
  N.releaseAll();
  assert.equal(N.held().size, 0);
  assert.equal(N.takeReset(), false);
  N.hold('reset');
  assert.equal(N.takeReset(), true);
  assert.equal(N.takeReset(), false, 'consumed');
  assert.equal(N.held().size, 0, 'reset is not a held action');
});

test('install: key down holds, key up releases, blur releases, disabled gate blocks', () => {
  N.releaseAll();
  const l = {}; const target = { addEventListener: (t, f) => { l[t] = f; }, removeEventListener: (t) => { delete l[t]; } };
  let on = true;
  const off = N.installKeys(target, () => on);
  const e = ev('KeyA'); l.keydown(e);
  assert.ok(N.held().has('panL')); assert.ok(e.prevented);
  l.keyup(ev('KeyA')); assert.equal(N.held().size, 0);
  l.keydown(ev('ArrowUp')); l.blur?.();
  assert.equal(N.held().size, 0, 'blur releases');
  on = false; l.keydown(ev('KeyW')); assert.equal(N.held().size, 0, 'gate off');
  off(); assert.equal(l.keydown, undefined);
});

test('orbit math: step() clamps tilt, wraps nothing, pans relative to the heading', () => {
  const s = { yaw: 0, tilt: 0, px: 0, pz: 0, zoom: 1 };
  N.step(s, new Set(['turnR']), 1);
  assert.ok(s.yaw > 0);
  for (let i = 0; i < 40; i++) N.step(s, new Set(['tiltUp']), 0.1);
  assert.equal(s.tilt, N.LIMITS.tiltMax);
  for (let i = 0; i < 80; i++) N.step(s, new Set(['tiltDown']), 0.1);
  assert.equal(s.tilt, N.LIMITS.tiltMin);
  const p = { yaw: 0, tilt: 0, px: 0, pz: 0, zoom: 1 };
  N.step(p, new Set(['panF']), 1);
  assert.ok(p.pz < 0 && Math.abs(p.px) < 1e-9, 'forward at yaw 0 heads north (-z)');
  const q = { yaw: Math.PI / 2, tilt: 0, px: 0, pz: 0, zoom: 1 };
  N.step(q, new Set(['panF']), 1);
  assert.ok(Math.abs(q.pz) < 1e-9 && q.px < 0, 'after a quarter turn forward heads west');
  const z = { yaw: 0, tilt: 0, px: 0, pz: 0, zoom: 1 };
  for (let i = 0; i < 80; i++) N.step(z, new Set(['zoomIn']), 0.1);
  assert.equal(z.zoom, N.LIMITS.zoomMin);
  for (let i = 0; i < 80; i++) N.step(z, new Set(['zoomOut']), 0.1);
  assert.equal(z.zoom, N.LIMITS.zoomMax);
});

test('subscribe is told when something is held, and can unsubscribe', () => {
  N.releaseAll();
  let n = 0; const off = N.subscribe(() => { n++; });
  N.hold('panF'); N.hold('reset');
  assert.equal(n, 2);
  off(); N.hold('panL'); assert.equal(n, 2);
  N.releaseAll(); N.takeReset();
});
