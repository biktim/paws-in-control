// Kamera gezintisi: klavye (WASD kaydırır, oklar döndürür/eğer, +/- yakınlaştırır, R sıfırlar) ve sol alttaki
// fare düğmeleri aynı "basılı tutulan eylemler" kümesini kullanır. Saf mantık: three.js ve DOM'a bağlı değil.
export const ACTIONS = ['panF', 'panB', 'panL', 'panR', 'turnL', 'turnR', 'tiltUp', 'tiltDown', 'zoomIn', 'zoomOut'];
export const LIMITS = { tiltMin: -0.6, tiltMax: 0.55, zoomMin: 0.35, zoomMax: 2.5 };
export const RATE = { turn: 1.4, tilt: 0.9, pan: 12, zoom: 0.9 }; // rad/s, rad/s, birim/s, e-tabanlı/s

const KEYS = {
  KeyW: 'panF', KeyS: 'panB', KeyA: 'panL', KeyD: 'panR',
  ArrowLeft: 'turnL', ArrowRight: 'turnR', ArrowUp: 'tiltUp', ArrowDown: 'tiltDown',
  KeyQ: 'turnL', KeyE: 'turnR', Equal: 'zoomIn', NumpadAdd: 'zoomIn', Minus: 'zoomOut', NumpadSubtract: 'zoomOut', KeyR: 'reset',
};
const TYPING = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

// Tuşa karşılık gelen eylem; yazı alanında ya da Ctrl/Cmd/Alt ile basılıysa null.
export function keyAction(e) {
  const t = e.target;
  if (t && (TYPING.has(t.tagName) || t.isContentEditable)) return null;
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  return KEYS[e.code] ?? null;
}

const down = new Set();
let resetFlag = false;
const subs = new Set();
export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); } // hold/reset çağrılınca haber verir (çizim döngüsünü uyandırmak için)
const ping = () => subs.forEach((f) => { try { f(); } catch {} });
export const held = () => down;
export function hold(a) { if (a === 'reset') resetFlag = true; else down.add(a); ping(); }
export function release(a) { down.delete(a); }
export function releaseAll() { down.clear(); }
export function takeReset() { const r = resetFlag; resetFlag = false; return r; }
export const isMoving = () => down.size > 0 || resetFlag;

// Klavye dinleyicileri. enabled() false iken (Patron modu, sinema) hiçbir tuş alınmaz.
export function installKeys(target = window, enabled = () => true) {
  const onDown = (e) => {
    if (!enabled()) return;
    const a = keyAction(e);
    if (!a) return;
    e.preventDefault();
    hold(a);
  };
  const onUp = (e) => { const a = keyAction(e); if (a) release(a); };
  const onBlur = () => releaseAll();
  target.addEventListener('keydown', onDown);
  target.addEventListener('keyup', onUp);
  target.addEventListener('blur', onBlur);
  return () => { target.removeEventListener('keydown', onDown); target.removeEventListener('keyup', onUp); target.removeEventListener('blur', onBlur); releaseAll(); };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// s = { yaw, tilt, px, pz, zoom } durumunu dtSec saniye ilerletir. yaw=0: kamera hedefin güneyinde, kuzeye bakar.
export function step(s, actions, dtSec) {
  const has = (a) => actions.has(a);
  const dt = Math.max(0, Math.min(dtSec, 0.25));
  s.yaw += ((has('turnR') ? 1 : 0) - (has('turnL') ? 1 : 0)) * RATE.turn * dt;
  s.tilt = clamp(s.tilt + ((has('tiltUp') ? 1 : 0) - (has('tiltDown') ? 1 : 0)) * RATE.tilt * dt, LIMITS.tiltMin, LIMITS.tiltMax);
  s.zoom = clamp(s.zoom * Math.exp(((has('zoomOut') ? 1 : 0) - (has('zoomIn') ? 1 : 0)) * RATE.zoom * dt), LIMITS.zoomMin, LIMITS.zoomMax);
  const f = (has('panF') ? 1 : 0) - (has('panB') ? 1 : 0), r = (has('panR') ? 1 : 0) - (has('panL') ? 1 : 0);
  if (f || r) {
    const v = RATE.pan * dt * s.zoom;
    s.px += (-Math.sin(s.yaw) * f + Math.cos(s.yaw) * r) * v;
    s.pz += (-Math.cos(s.yaw) * f - Math.sin(s.yaw) * r) * v;
  }
  return s;
}
