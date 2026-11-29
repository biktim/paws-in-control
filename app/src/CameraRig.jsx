// Kamera ön ayarları: giriş, genel bakış, arşiv salonu. Kamera hedefe yumuşakça süzülür;
// kullanıcı fareyle tutarsa süzülme hemen bırakılır.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useOffice } from './store.js';

const DIR = new THREE.Vector3(9, 21, 25).normalize();
const S = () => useOffice.getState();
let touched = false; // kullanıcı kamerayı kendisi yönlendirdiyse açılış uçuşu araya girmesin

function goal(target, dist, dir = DIR) {
  const t = new THREE.Vector3(...target);
  return { target: t, pos: t.clone().add(dir.clone().multiplyScalar(dist)) };
}

export function goEntrance(auto) {
  if (auto === true && touched) return;
  const L = S().layout;
  const [x, z] = L.toWorld(L.bossStart ?? [13, 10.5]);
  S().setCamGoal({ ...goal([x + 3, 0, z - 6], 30), kind: 'entrance' });
}
// Klavye/düğme gezintisi başladı: açılış uçuşu araya girmesin, süren hedefe süzülme dursun.
export function userTouched() { touched = true; if (S().camGoal) S().setCamGoal(null); }
export function goOverview(e) {
  if (e) touched = true;
  S().setCamGoal({ kind: 'overview' });
}
// Bir odaya yakınlaş (oda etiketine tıklayınca).
export function goRoom(id) {
  touched = true;
  const L = S().layout;
  const r = L.rooms.find((x) => x.id === id);
  if (!r) return;
  const [x, z] = L.toWorld([(r.x[0] + r.x[1]) / 2, (r.z[0] + r.z[1]) / 2]);
  const size = Math.max(r.x[1] - r.x[0], r.z[1] - r.z[0]);
  S().setCamGoal({ ...goal([x, 0.6, z + 0.5], Math.max(15, size * 1.05)), kind: 'room' });
}
// Tepeden: mandalayı ve yin-yangı tam yukarıdan gösterir.
export function goTop() {
  touched = true;
  const L = S().layout;
  S().setCamGoal({ ...goal([0, 0, 0], Math.max(L.W, L.H) * 1.78, new THREE.Vector3(0, 1, 0.012).normalize()), kind: 'top' });
}
export function goArchive() {
  touched = true;
  const L = S().layout;
  if (!L.hall) return;
  const [x, z] = L.toWorld([(L.hall.x0 + L.hall.x1) / 2, (L.hall.z0 + L.hall.z1) / 2]);
  S().setCamGoal({ ...goal([x + 4, 0.8, z + 1.5], 34, new THREE.Vector3(-6, 18, 24).normalize()), kind: 'archive' });
}

export default function CameraRig() {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const size = useThree((s) => s.size);
  const camGoal = useOffice((s) => s.camGoal);
  const boss = useOffice((s) => s.boss);
  const cinema = useOffice((s) => s.cinema);
  const layoutKey = useOffice((s) => s.layout.key);
  const W = useOffice((s) => s.layout.W);
  const intro = useRef(false);
  const live = useRef(null);

  // ilk ekip geldiğinde: genel bakış, sonra girişe süzül
  useEffect(() => {
    if (intro.current || W < 40) return;
    intro.current = true;
    goOverview();
    const t = setTimeout(() => goEntrance(true), 3200);
    return () => clearTimeout(t);
  }, [layoutKey, W]);

  useEffect(() => {
    if (!camGoal) { live.current = null; return; }
    if (camGoal.kind === 'overview') {
      const aspect = size.width / Math.max(1, size.height);
      const vfov = (camera.fov * Math.PI) / 180;
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
      const Hh = S().layout.H;
      const dist = Math.max(30, ((W / 2 + 2) / Math.tan(hfov / 2)) * 1.02, ((Hh / 2 + 6) / Math.tan(vfov / 2)) * 0.95);
      live.current = goal([0, 0, 3], dist, new THREE.Vector3(0, 30, 18).normalize());
    } else live.current = { target: camGoal.target, pos: camGoal.pos };
    live.current.started = performance.now();
  }, [camGoal, camera, size, W]);

  useEffect(() => {
    if (!controls) return;
    const stop = () => { touched = true; live.current = null; if (S().camGoal) S().setCamGoal(null); };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  useFrame((_, dt) => {
    const g = live.current;
    if (!g || !controls || boss || cinema) return;
    const k = 1 - Math.pow(0.0025, Math.min(dt, 0.1));
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.target, k);
    controls.update();
    const done = camera.position.distanceTo(g.pos) < 0.05 && controls.target.distanceTo(g.target) < 0.05;
    if (done || performance.now() - g.started > 5000) {
      live.current = null;
      S().setCamGoal(null);
    }
  });
  return null;
}
