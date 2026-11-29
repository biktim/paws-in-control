// Klavye (WASD/oklar) ve sol alttaki düğmelerle kamera gezintisi. OrbitControls'ün üstüne biner:
// oklar hedef etrafında döndürür/eğer, WASD hedefi yerde kaydırır, +/- yaklaştırır, R genel bakışa döner.
import { useEffect } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useOffice } from './store.js';
import { held, takeReset, installKeys, step } from './nav.js';
import { userTouched, goOverview } from './CameraRig.jsx';

const sph = new THREE.Spherical(), off = new THREE.Vector3();
const free = () => { const s = useOffice.getState(); return !s.boss && !s.cinema; };

export default function NavRig() {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);

  useEffect(() => installKeys(window, free), []);

  useFrame((_, dt) => {
    if (!controls || !free()) return;
    if (takeReset()) { goOverview(true); return; }
    const h = held();
    if (!h.size) return;
    userTouched(); // açılış uçuşu ya da oda yakınlaşması varsa bırak
    off.copy(camera.position).sub(controls.target);
    sph.setFromVector3(off);
    const t = { yaw: sph.theta, tilt: 0, px: 0, pz: 0, zoom: 1 };
    step(t, h, dt);
    sph.theta = t.yaw;
    sph.phi = Math.min(controls.maxPolarAngle ?? 1.2, Math.max(0.15, sph.phi - t.tilt));
    sph.radius = Math.min(controls.maxDistance ?? 200, Math.max(controls.minDistance ?? 6, sph.radius * t.zoom));
    const k = sph.radius / 30; // uzaktayken daha hızlı kayar
    controls.target.x += t.px * k; controls.target.z += t.pz * k;
    off.setFromSpherical(sph);
    camera.position.copy(controls.target).add(off);
    controls.update();
  });
  return null;
}
