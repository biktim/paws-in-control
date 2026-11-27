// Odalara özel eşyalar. Her oda kendi karakterini taşır:
// avukatın maun odası, muhasebenin kasası, projenin kanban duvarı, İK'nın görüşme masası,
// sosyal medyanın stüdyosu, sanatçının sürrealist atölyesi, IT'nin karanlık sığınağı, SOC'un
// kamera duvarı, trader'ın grafik ekranları, terapistin sıcak odası ve gizli dolabı,
// gamer'ın RGB odası, seranın çiçekleri, sınıf, lobi, avlu ve "Skill aranıyor" odaları.
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useOffice } from './store.js';
import { tr } from './i18n.js';

const M = (color, rest = {}) => <meshStandardMaterial color={color} roughness={0.7} {...rest} />;
const rnd = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.canvas = c;
  return t;
}
const useTex = (w, h, draw, deps = []) => useMemo(() => canvasTex(w, h, draw), deps); // eslint-disable-line

// ---------------- Lobi ----------------
export function ReceptionCounter() {
  return (
    <group position-z={0.5}>
      <RoundedBox args={[3.3, 1.05, 0.35]} radius={0.05} position-y={0.52} castShadow>{M('#f4f1ec')}</RoundedBox>
      <RoundedBox args={[3.45, 0.06, 0.55]} radius={0.02} position={[0, 1.08, -0.08]}>{M('#a77b52', { roughness: 0.4 })}</RoundedBox>
      <mesh position={[0, 0.55, 0.18]}><boxGeometry args={[3.0, 0.08, 0.01]} /><meshStandardMaterial color="#c084fc" emissive="#c084fc" emissiveIntensity={0.8} /></mesh>
    </group>
  );
}
export function MailShelf() {
  const cols = ['#f2f2f0', '#fde68a', '#bfdbfe', '#fecaca'];
  return (
    <group position-z={-0.25}>
      <mesh position-y={0.8} castShadow><boxGeometry args={[1.9, 1.6, 0.4]} />{M('#8a6a4a')}</mesh>
      {Array.from({ length: 4 }).map((_, r) => Array.from({ length: 5 }).map((_, c) => (
        <group key={`${r}${c}`} position={[-0.72 + c * 0.36, 0.2 + r * 0.38, 0.12]}>
          <mesh><boxGeometry args={[0.32, 0.32, 0.2]} />{M('#3b2a1a')}</mesh>
          {(r * 5 + c) % 3 !== 0 && <mesh position={[0, -0.06, 0.06]} rotation-x={-0.3}><boxGeometry args={[0.24, 0.16, 0.01]} />{M(cols[(r + c) % 4])}</mesh>}
        </group>
      )))}
    </group>
  );
}
export function Sofa({ cells, color = '#6b7a8f' }) {
  const len = Math.max(1, cells?.length ?? 2) * 0.95;
  return (
    <group>
      <RoundedBox args={[len, 0.32, 0.85]} radius={0.08} position-y={0.24} castShadow>{M(color, { roughness: 0.95 })}</RoundedBox>
      <RoundedBox args={[len, 0.5, 0.22]} radius={0.08} position={[0, 0.58, -0.33]} castShadow>{M(color, { roughness: 0.95 })}</RoundedBox>
      {[-1, 1].map((s) => <RoundedBox key={s} args={[0.2, 0.46, 0.85]} radius={0.07} position={[s * (len / 2), 0.36, 0]}>{M(color, { roughness: 0.95 })}</RoundedBox>)}
    </group>
  );
}

// ---------------- Avlu ve bahçe ----------------
export function Fountain() {
  const drops = useRef([]);
  useFrame(() => {
    const t = performance.now() / 1000;
    drops.current.forEach((d, i) => {
      if (!d) return;
      const p = (t * 0.9 + i / 12) % 1;
      const a = (i / 12) * Math.PI * 2;
      d.position.set(Math.cos(a) * 0.55 * p, 1.35 + 0.35 * Math.sin(p * Math.PI) - p * 0.7, Math.sin(a) * 0.55 * p);
    });
  });
  return (
    <group>
      <mesh position-y={0.2} castShadow receiveShadow><cylinderGeometry args={[1.0, 1.08, 0.4, 32]} />{M('#b8b0a2', { roughness: 0.9 })}</mesh>
      <mesh position-y={0.36}><cylinderGeometry args={[0.9, 0.9, 0.05, 32]} /><meshStandardMaterial color="#4fa3d8" emissive="#2a6fa0" emissiveIntensity={0.3} roughness={0.1} metalness={0.2} /></mesh>
      <mesh position-y={0.8}><cylinderGeometry args={[0.1, 0.14, 0.9, 12]} />{M('#b8b0a2')}</mesh>
      <mesh position-y={1.25}><cylinderGeometry args={[0.38, 0.12, 0.12, 20]} />{M('#b8b0a2')}</mesh>
      {Array.from({ length: 12 }).map((_, i) => (
        <mesh key={i} ref={(r) => (drops.current[i] = r)}><sphereGeometry args={[0.035, 6, 6]} /><meshStandardMaterial color="#9fd3f5" emissive="#4fa3d8" emissiveIntensity={0.6} transparent opacity={0.85} /></mesh>
      ))}
    </group>
  );
}
export function Tree({ big, small }) {
  const s = big ? 1.7 : small ? 0.7 : 1.1;
  return (
    <group scale={s}>
      <mesh position-y={0.55} castShadow><cylinderGeometry args={[0.08, 0.12, 1.1, 8]} />{M('#6b4a2e', { roughness: 1 })}</mesh>
      <mesh position-y={1.35} castShadow><icosahedronGeometry args={[0.55, 2]} />{M('#4d9e4a', { roughness: 0.8 })}</mesh>
      <mesh position={[0.25, 1.7, 0.1]} castShadow><icosahedronGeometry args={[0.38, 2]} />{M('#62b35c', { roughness: 0.8 })}</mesh>
      <mesh position={[-0.22, 1.6, -0.15]} castShadow><icosahedronGeometry args={[0.35, 2]} />{M('#3f8a3d', { roughness: 0.8 })}</mesh>
    </group>
  );
}
export function FlowerBed({ cells, L }) {
  const flowers = useMemo(() => {
    const r = rnd((cells?.[0]?.[0] ?? 1) * 97 + (cells?.[0]?.[1] ?? 1));
    const cols = ['#ef4444', '#f59e0b', '#ec4899', '#a855f7', '#fde047', '#ffffff', '#fb7185'];
    return (cells || [[0, 0]]).flatMap((c) => Array.from({ length: 6 }).map(() => ({ c, x: (r() - 0.5) * 0.7, z: (r() - 0.5) * 0.7, h: 0.25 + r() * 0.25, col: cols[Math.floor(r() * cols.length)] })));
  }, [cells]);
  const [cx, cz] = L.toWorld([(cells || [[0, 0]]).reduce((s, c) => s + c[0], 0) / (cells?.length || 1), (cells || [[0, 0]]).reduce((s, c) => s + c[1], 0) / (cells?.length || 1)]);
  return (cells || []).map((c, i) => {
    const [x, z] = L.toWorld(c);
    return (
      <group key={i} position={[x - cx, 0, z - cz]}>
        <mesh position-y={0.12} castShadow receiveShadow><boxGeometry args={[0.95, 0.24, 0.95]} />{M('#7a5236')}</mesh>
        <mesh position-y={0.245}><boxGeometry args={[0.85, 0.02, 0.85]} />{M('#4a3626', { roughness: 1 })}</mesh>
        {flowers.filter((f) => f.c === c).map((f, k) => (
          <group key={k} position={[f.x, 0.25, f.z]}>
            <mesh position-y={f.h / 2}><cylinderGeometry args={[0.012, 0.012, f.h, 4]} />{M('#3f8a3d')}</mesh>
            <mesh position-y={f.h}><sphereGeometry args={[0.06, 8, 6]} />{M(f.col, { roughness: 0.5 })}</mesh>
          </group>
        ))}
      </group>
    );
  });
}
export function Hedges({ L, cells }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    cells.forEach((c, i) => { const [x, z] = L.toWorld(c); m.makeTranslation(x, 0.4, z); ref.current.setMatrixAt(i, m); });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [cells, L]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, cells.length]} castShadow receiveShadow>
      <boxGeometry args={[1, 0.8, 1]} /><meshStandardMaterial color="#3f7d3a" roughness={0.95} />
    </instancedMesh>
  );
}
export function Lawn({ L, x0, x1, z0, z1 }) {
  const [ax, az] = L.toWorld([x0, z0]);
  const [bx, bz] = L.toWorld([x1, z1]);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[(ax + bx) / 2, 0.004, (az + bz) / 2]} receiveShadow>
      <planeGeometry args={[bx - ax + 1, bz - az + 1]} /><meshStandardMaterial color="#7fae5c" roughness={1} />
    </mesh>
  );
}
export function WateringCan() {
  return (
    <group position-y={0.02}>
      <mesh position-y={0.18} castShadow><cylinderGeometry args={[0.14, 0.16, 0.32, 16]} />{M('#2f9e64', { metalness: 0.3 })}</mesh>
      <mesh position={[0.2, 0.26, 0]} rotation-z={-0.9}><cylinderGeometry args={[0.02, 0.03, 0.34, 8]} />{M('#2f9e64')}</mesh>
      <mesh position={[0, 0.38, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.1, 0.015, 6, 16, Math.PI]} />{M('#2f9e64')}</mesh>
    </group>
  );
}
export function SunLamp() {
  return (
    <group position-y={2.4}>
      <mesh><boxGeometry args={[3.6, 0.05, 0.25]} />{M('#2a2e35')}</mesh>
      <mesh position-y={-0.035}><boxGeometry args={[3.4, 0.02, 0.18]} /><meshBasicMaterial color="#e879f9" toneMapped={false} /></mesh>
      {[-1.6, 1.6].map((x) => <mesh key={x} position={[x, 0.6, 0]}><cylinderGeometry args={[0.008, 0.008, 1.2, 4]} />{M('#2a2e35')}</mesh>)}
    </group>
  );
}

// ---------------- Skill aranıyor ----------------
export function SkillSign() {
  const tex = useTex(512, 384, (g, w, h) => {
    g.fillStyle = '#fef3c7'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#92400e'; g.font = '800 58px Inter, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(tr('SKILL WANTED'), w / 2, 120);
    g.font = '800 120px Inter, system-ui, sans-serif'; g.fillText('?', w / 2, 260);
    g.font = '500 30px Inter, system-ui, sans-serif'; g.fillStyle = '#b45309';
    g.fillText(tr('This room is waiting for a new talent'), w / 2, 330);
  }, []);
  return (
    <group>
      {[-0.55, 0.55].map((x) => <mesh key={x} position={[x, 0.65, 0]} rotation-x={0.12}><boxGeometry args={[0.05, 1.3, 0.05]} />{M('#8a6a4a')}</mesh>)}
      <mesh position={[0, 0.95, 0.03]} rotation-x={-0.12}><boxGeometry args={[1.3, 0.98, 0.03]} />{M('#8a6a4a')}</mesh>
      <mesh position={[0, 0.95, 0.05]} rotation-x={-0.12}><planeGeometry args={[1.2, 0.9]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}

// ---------------- Avukat ----------------
export function Scales() {
  const beam = useRef();
  useFrame(() => { if (beam.current) beam.current.rotation.z = Math.sin(performance.now() / 1400) * 0.08; });
  const gold = { color: '#c9a227', metalness: 0.8, roughness: 0.3 };
  return (
    <group>
      <mesh position-y={0.45} castShadow><cylinderGeometry args={[0.2, 0.26, 0.9, 16]} />{M('#efe8de')}</mesh>
      <mesh position-y={1.2}><cylinderGeometry args={[0.018, 0.018, 0.6, 8]} /><meshStandardMaterial {...gold} /></mesh>
      <group ref={beam} position-y={1.48}>
        <mesh><boxGeometry args={[0.7, 0.02, 0.02]} /><meshStandardMaterial {...gold} /></mesh>
        {[-0.33, 0.33].map((x) => (
          <group key={x} position-x={x}>
            <mesh position-y={-0.12}><cylinderGeometry args={[0.004, 0.004, 0.24, 4]} /><meshStandardMaterial {...gold} /></mesh>
            <mesh position-y={-0.25}><cylinderGeometry args={[0.1, 0.06, 0.03, 16]} /><meshStandardMaterial {...gold} /></mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
export function Chesterfield() {
  const leather = '#1f4d3a';
  const tufts = useMemo(() => { const out = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) out.push([-0.8 + i * 0.27, 0.6 + j * 0.16]); return out; }, []);
  return (
    <group>
      <RoundedBox args={[1.9, 0.36, 0.85]} radius={0.08} position-y={0.26} castShadow>{M(leather, { roughness: 0.45 })}</RoundedBox>
      <RoundedBox args={[1.9, 0.42, 0.2]} radius={0.08} position={[0, 0.62, -0.33]} castShadow>{M(leather, { roughness: 0.45 })}</RoundedBox>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.92, 0.5, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.14, 0.14, 0.85, 16]} />{M(leather, { roughness: 0.45 })}</mesh>)}
      {tufts.map(([x, y], i) => <mesh key={i} position={[x, y, -0.22]}><sphereGeometry args={[0.012, 6, 4]} />{M('#0f2a1f')}</mesh>)}
    </group>
  );
}
export function Wainscot({ len = 10 }) {
  return (
    <group position={[0, 0, 0.12]}>
      <mesh position-y={0.55}><boxGeometry args={[len - 0.2, 1.1, 0.05]} />{M('#5a3b22', { roughness: 0.55 })}</mesh>
      {Array.from({ length: Math.floor(len / 1.2) }).map((_, i) => (
        <mesh key={i} position={[-len / 2 + 0.8 + i * 1.2, 0.55, 0.03]}><boxGeometry args={[0.9, 0.8, 0.02]} />{M('#6e4a2c', { roughness: 0.5 })}</mesh>
      ))}
      <mesh position-y={1.12}><boxGeometry args={[len - 0.1, 0.06, 0.09]} />{M('#3e2814')}</mesh>
    </group>
  );
}

// ---------------- Muhasebe ----------------
export function FilingCabinets({ cells }) {
  const n = cells?.length ?? 3;
  return (
    <group position-z={-0.1}>
      {Array.from({ length: n }).map((_, i) => (
        <group key={i} position-x={(i - (n - 1) / 2) * 0.98}>
          <mesh position-y={0.65} castShadow><boxGeometry args={[0.9, 1.3, 0.6]} />{M('#8d96a3', { metalness: 0.4, roughness: 0.4 })}</mesh>
          {[0, 1, 2, 3].map((d) => (
            <group key={d} position={[0, 0.18 + d * 0.31, 0.305]}>
              <mesh><boxGeometry args={[0.84, 0.27, 0.01]} />{M('#9ea7b3', { metalness: 0.4 })}</mesh>
              <mesh position-z={0.02}><boxGeometry args={[0.22, 0.03, 0.03]} />{M('#2a2e35')}</mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}
export function VaultDoor() {
  const wheel = useRef();
  useFrame(() => { if (wheel.current) wheel.current.rotation.z = performance.now() / 4000; });
  const steel = { color: '#a3aab3', metalness: 0.85, roughness: 0.28 };
  return (
    <group position={[0, 0.85, 0.14]}>
      <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.72, 0.72, 0.1, 40]} /><meshStandardMaterial {...steel} /></mesh>
      <mesh position-z={0.06} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.6, 0.6, 0.04, 40]} /><meshStandardMaterial {...steel} color="#8b939d" /></mesh>
      {Array.from({ length: 12 }).map((_, i) => { const a = (i / 12) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0.06]}><sphereGeometry args={[0.025, 8, 6]} /><meshStandardMaterial {...steel} /></mesh>; })}
      <group ref={wheel} position-z={0.12}>
        <mesh><torusGeometry args={[0.22, 0.025, 8, 24]} /><meshStandardMaterial {...steel} color="#c9ced6" /></mesh>
        {[0, 1, 2].map((i) => <mesh key={i} rotation-z={(i * Math.PI) / 3}><boxGeometry args={[0.5, 0.03, 0.03]} /><meshStandardMaterial {...steel} color="#c9ced6" /></mesh>)}
      </group>
    </group>
  );
}
export function Safe() {
  return (
    <group>
      <RoundedBox args={[0.6, 0.7, 0.55]} radius={0.03} position-y={0.35} castShadow>{M('#22252b', { metalness: 0.5 })}</RoundedBox>
      <mesh position={[0.1, 0.42, 0.28]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.07, 0.07, 0.03, 20]} />{M('#c9a227', { metalness: 0.8 })}</mesh>
      <mesh position={[-0.15, 0.42, 0.28]}><boxGeometry args={[0.03, 0.16, 0.03]} />{M('#c9a227', { metalness: 0.8 })}</mesh>
    </group>
  );
}

// ---------------- Proje ----------------
export function Kanban() {
  const tex = useTex(1024, 330, (g, w, h) => {
    g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h);
    const cols = [[tr('TO DO'), '#fde68a'], [tr('DOING'), '#bfdbfe'], [tr('DONE'), '#bbf7d0']];
    const r = rnd(7);
    cols.forEach(([t, c], i) => {
      const x = 20 + i * (w - 40) / 3;
      g.fillStyle = '#1f2937'; g.font = '800 30px Inter, system-ui, sans-serif'; g.fillText(t, x + 10, 40);
      g.fillStyle = '#d1d5db'; g.fillRect(x + (w - 40) / 3 - 6, 10, 2, h - 20);
      for (let k = 0; k < 6 - i; k++) { g.fillStyle = c; g.fillRect(x + 10 + (k % 3) * 100, 64 + Math.floor(k / 3) * 120, 86, 96); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let l = 0; l < 3; l++) g.fillRect(x + 18 + (k % 3) * 100, 82 + Math.floor(k / 3) * 120 + l * 20, 50 + r() * 20, 5); }
    });
  }, []);
  return (
    <group position={[0, 0.9, 0.12]}>
      <mesh><boxGeometry args={[3.5, 1.15, 0.04]} />{M('#9aa0a8', { metalness: 0.5 })}</mesh>
      <mesh position-z={0.025}><planeGeometry args={[3.4, 1.07]} /><meshBasicMaterial map={tex} /></mesh>
    </group>
  );
}
export function StandupTable() {
  return (
    <group>
      <mesh position-y={1.05}><cylinderGeometry args={[0.45, 0.45, 0.05, 24]} />{M('#f4f1ec')}</mesh>
      <mesh position-y={0.52}><cylinderGeometry args={[0.04, 0.04, 1.04, 8]} />{M('#2a2e35')}</mesh>
      <mesh position-y={0.03}><cylinderGeometry args={[0.3, 0.3, 0.05, 16]} />{M('#2a2e35')}</mesh>
      <group position={[0, 1.09, 0]} rotation-y={0.4}>
        <mesh><boxGeometry args={[0.36, 0.015, 0.25]} />{M('#9aa0a8', { metalness: 0.6 })}</mesh>
        <mesh position={[0, 0.12, -0.12]} rotation-x={-0.25}><boxGeometry args={[0.36, 0.24, 0.01]} /><meshStandardMaterial color="#14b8a6" emissive="#14b8a6" emissiveIntensity={0.6} /></mesh>
      </group>
    </group>
  );
}

// ---------------- İK ----------------
export function RoundTable() {
  return (
    <group>
      <mesh position-y={0.74} castShadow><cylinderGeometry args={[0.75, 0.75, 0.05, 32]} />{M('#c99f76', { roughness: 0.45 })}</mesh>
      <mesh position-y={0.37}><cylinderGeometry args={[0.06, 0.3, 0.74, 12]} />{M('#2a2e35')}</mesh>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        return (
          <group key={i} position={[Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05]} rotation-y={-a - Math.PI / 2}>
            <RoundedBox args={[0.46, 0.08, 0.44]} radius={0.04} position-y={0.46}>{M('#e0a03a', { roughness: 0.9 })}</RoundedBox>
            <RoundedBox args={[0.44, 0.4, 0.06]} radius={0.03} position={[0, 0.7, 0.22]}>{M('#e0a03a', { roughness: 0.9 })}</RoundedBox>
            <mesh position-y={0.22}><cylinderGeometry args={[0.03, 0.12, 0.44, 8]} />{M('#2a2e35')}</mesh>
          </group>
        );
      })}
      <mesh position={[0.1, 0.78, 0.1]}><boxGeometry args={[0.3, 0.01, 0.4]} />{M('#ffffff')}</mesh>
    </group>
  );
}
export function GreenWall() {
  const leaves = useMemo(() => { const r = rnd(3); return Array.from({ length: 60 }).map(() => [(r() - 0.5) * 2.4, 0.3 + r() * 1.05, r()]); }, []);
  return (
    <group position-z={0.14}>
      <mesh position-y={0.85}><boxGeometry args={[2.6, 1.25, 0.04]} />{M('#3b2a1a')}</mesh>
      {leaves.map(([x, y, k], i) => <mesh key={i} position={[x, y, 0.05]}><icosahedronGeometry args={[0.09 + k * 0.05, 0]} />{M(k > 0.5 ? '#4d9e4a' : '#2f7a3a', { roughness: 0.8 })}</mesh>)}
    </group>
  );
}

// ---------------- Sosyal medya ----------------
export function RingLight() {
  return (
    <group>
      {[0, 1, 2].map((i) => <mesh key={i} position={[Math.cos((i * 2 * Math.PI) / 3) * 0.2, 0.4, Math.sin((i * 2 * Math.PI) / 3) * 0.2]} rotation={[Math.sin((i * 2 * Math.PI) / 3) * 0.4, 0, -Math.cos((i * 2 * Math.PI) / 3) * 0.4]}><cylinderGeometry args={[0.012, 0.012, 0.85, 6]} />{M('#1f232a')}</mesh>)}
      <mesh position-y={1.1}><cylinderGeometry args={[0.012, 0.012, 0.7, 6]} />{M('#1f232a')}</mesh>
      <mesh position={[0, 1.55, 0]}><torusGeometry args={[0.28, 0.035, 10, 36]} /><meshStandardMaterial color="#ffffff" emissive="#fff7ed" emissiveIntensity={2.2} toneMapped={false} /></mesh>
      <mesh position={[0, 1.55, 0.01]}><boxGeometry args={[0.08, 0.16, 0.01]} />{M('#111')}</mesh>
    </group>
  );
}
export function PhoneTripod() {
  return (
    <group>
      {[0, 1, 2].map((i) => <mesh key={i} position={[Math.cos((i * 2 * Math.PI) / 3) * 0.12, 0.3, Math.sin((i * 2 * Math.PI) / 3) * 0.12]} rotation={[Math.sin((i * 2 * Math.PI) / 3) * 0.35, 0, -Math.cos((i * 2 * Math.PI) / 3) * 0.35]}><cylinderGeometry args={[0.008, 0.008, 0.62, 6]} />{M('#1f232a')}</mesh>)}
      <mesh position-y={0.68}><boxGeometry args={[0.09, 0.17, 0.01]} />{M('#111')}</mesh>
      <mesh position={[0, 0.68, 0.006]}><planeGeometry args={[0.08, 0.15]} /><meshBasicMaterial color="#f472b6" /></mesh>
    </group>
  );
}
export function Backdrop() {
  return (
    <group position-z={0.12}>
      <mesh position={[0, 1.55, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.07, 0.07, 2.4, 12]} />{M('#fbcfe8')}</mesh>
      <mesh position={[0, 0.78, 0.05]}><planeGeometry args={[2.3, 1.55]} />{M('#fbcfe8', { side: THREE.DoubleSide, roughness: 1 })}</mesh>
      <mesh position={[0, 0.006, 0.6]} rotation-x={-Math.PI / 2}><planeGeometry args={[2.3, 1.1]} />{M('#fbcfe8', { roughness: 1 })}</mesh>
    </group>
  );
}
export function NeonHeart() {
  const ref = useRef();
  useFrame(() => { if (ref.current) ref.current.emissiveIntensity = 1.6 + Math.sin(performance.now() / 300) * 0.4; });
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.3); s.bezierCurveTo(-0.45, 0, -0.35, 0.35, 0, 0.18); s.bezierCurveTo(0.35, 0.35, 0.45, 0, 0, -0.3);
    return s;
  }, []);
  return (
    <group position={[0, 1.1, 0.15]}>
      <mesh><shapeGeometry args={[shape]} /><meshStandardMaterial ref={ref} color="#ff4fa3" emissive="#ff2d95" emissiveIntensity={1.8} toneMapped={false} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

// ---------------- Sanatçı (sürrealist atölye) ----------------
export function GiantEye() {
  const eye = useRef();
  useFrame(() => {
    if (!eye.current) return;
    const t = performance.now() / 1000;
    eye.current.rotation.y = Math.sin(t * 0.6) * 0.7;
    eye.current.rotation.x = Math.sin(t * 0.43) * 0.25;
  });
  return (
    <group>
      <mesh position-y={0.35} castShadow><cylinderGeometry args={[0.25, 0.32, 0.7, 6]} />{M('#1f1f1f')}</mesh>
      <group ref={eye} position-y={1.1}>
        <mesh castShadow><sphereGeometry args={[0.42, 32, 24]} />{M('#f8f5ef', { roughness: 0.25 })}</mesh>
        <mesh position-z={0.36}><sphereGeometry args={[0.16, 24, 16]} />{M('#2563eb', { roughness: 0.2 })}</mesh>
        <mesh position-z={0.47}><sphereGeometry args={[0.075, 16, 12]} />{M('#050505', { roughness: 0.1 })}</mesh>
      </group>
    </group>
  );
}
export function StairsNowhere() {
  return (
    <group rotation-y={Math.PI / 2}>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[0, 0.12 + i * 0.22, -0.7 + i * 0.2]} castShadow><boxGeometry args={[0.8, 0.08, 0.22]} />{M(i % 2 ? '#f5f5f5' : '#1f1f1f')}</mesh>
      ))}
      <mesh position={[0, 2.05, 1.0]}><boxGeometry args={[0.8, 0.08, 0.22]} />{M('#f5f5f5')}</mesh>
    </group>
  );
}
export function LoneDoor() {
  const sky = useTex(256, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#60a5fa'); gr.addColorStop(1, '#fef3c7');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [x, y, r] of [[70, 120, 30], [110, 110, 40], [150, 125, 28], [160, 300, 22], [190, 292, 30]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  }, []);
  return (
    <group rotation-y={-0.5}>
      <mesh position={[-0.47, 1.0, 0]}><boxGeometry args={[0.08, 2.0, 0.12]} />{M('#7c2d12')}</mesh>
      <mesh position={[0.47, 1.0, 0]}><boxGeometry args={[0.08, 2.0, 0.12]} />{M('#7c2d12')}</mesh>
      <mesh position={[0, 2.02, 0]}><boxGeometry args={[1.02, 0.08, 0.12]} />{M('#7c2d12')}</mesh>
      <mesh position={[0, 1.0, 0]}><planeGeometry args={[0.86, 1.98]} /><meshBasicMaterial map={sky} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      <mesh position={[0.43, 1.0, 0.35]} rotation-y={1.1}><boxGeometry args={[0.86, 1.96, 0.04]} />{M('#b45309')}</mesh>
    </group>
  );
}
export function Piano() {
  return (
    <group position-z={-0.05}>
      <mesh position-y={0.6} castShadow><boxGeometry args={[1.7, 1.2, 0.5]} />{M('#111214', { roughness: 0.2, metalness: 0.3 })}</mesh>
      <mesh position={[0, 0.74, 0.32]}><boxGeometry args={[1.6, 0.06, 0.2]} />{M('#f8f8f4')}</mesh>
      {Array.from({ length: 16 }).map((_, i) => <mesh key={i} position={[-0.72 + i * 0.1, 0.78, 0.29]}><boxGeometry args={[0.04, 0.03, 0.12]} />{M('#111')}</mesh>)}
    </group>
  );
}
export function FloatingThings() {
  const refs = useRef([]);
  const items = useMemo(() => [
    { t: 'book', c: '#dc2626', x: -1.2, y: 2.0, z: 0.2 }, { t: 'rock', c: '#a8a29e', x: 0.6, y: 2.4, z: -0.6 },
    { t: 'apple', c: '#16a34a', x: 1.4, y: 1.9, z: 0.7 }, { t: 'clock', c: '#facc15', x: -0.3, y: 2.6, z: 1.0 },
    { t: 'fish', c: '#f97316', x: 0.2, y: 2.1, z: -1.4 }, { t: 'book', c: '#2563eb', x: -1.6, y: 2.5, z: -1.0 },
  ], []);
  useFrame(() => {
    const t = performance.now() / 1000;
    refs.current.forEach((r, i) => { if (!r) return; r.position.y = items[i].y + Math.sin(t * 0.8 + i) * 0.15; r.rotation.y = t * 0.3 + i; r.rotation.z = Math.sin(t * 0.5 + i) * 0.3; });
  });
  return items.map((it, i) => (
    <group key={i} ref={(r) => (refs.current[i] = r)} position={[it.x, it.y, it.z]}>
      {it.t === 'book' && <mesh><boxGeometry args={[0.32, 0.06, 0.24]} />{M(it.c)}</mesh>}
      {it.t === 'rock' && <mesh><dodecahedronGeometry args={[0.28, 0]} />{M(it.c, { roughness: 1 })}</mesh>}
      {it.t === 'apple' && <><mesh><sphereGeometry args={[0.14, 16, 12]} />{M(it.c)}</mesh><mesh position-y={0.15}><cylinderGeometry args={[0.01, 0.01, 0.08, 4]} />{M('#5b3a1e')}</mesh></>}
      {it.t === 'clock' && <><mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.2, 0.2, 0.04, 24]} />{M(it.c, { metalness: 0.6 })}</mesh><mesh position-y={0.025} rotation-x={-Math.PI / 2}><circleGeometry args={[0.17, 24]} />{M('#fffdf5')}</mesh></>}
      {it.t === 'fish' && <><mesh scale={[1, 0.6, 0.35]}><sphereGeometry args={[0.18, 16, 10]} />{M(it.c)}</mesh><mesh position-x={-0.22} rotation-z={Math.PI / 2}><coneGeometry args={[0.1, 0.14, 3]} />{M(it.c)}</mesh></>}
    </group>
  ));
}

// ---------------- IT (karanlık sığınak) ----------------
export function DarkPanels({ len = 10 }) {
  const strip = useRef();
  useFrame(() => { if (strip.current) strip.current.emissiveIntensity = 1.2 + Math.sin(performance.now() / 700) * 0.3; });
  return (
    <group position-z={0.12}>
      <mesh position-y={0.72}><boxGeometry args={[len - 0.2, 1.44, 0.06]} />{M('#0d0f12', { roughness: 0.6, metalness: 0.4 })}</mesh>
      {Array.from({ length: Math.floor(len / 1.25) }).map((_, i) => <mesh key={i} position={[-len / 2 + 0.7 + i * 1.25, 0.72, 0.035]}><boxGeometry args={[0.02, 1.4, 0.01]} />{M('#22262c')}</mesh>)}
      <mesh position={[0, 1.38, 0.04]}><boxGeometry args={[len - 0.4, 0.025, 0.01]} /><meshStandardMaterial ref={strip} color="#ff2d3a" emissive="#ff2d3a" emissiveIntensity={1.2} toneMapped={false} /></mesh>
    </group>
  );
}
export function NetworkBoard() {
  const tex = useTex(512, 320, (g, w, h) => {
    g.fillStyle = '#101317'; g.fillRect(0, 0, w, h);
    const r = rnd(11); const nodes = Array.from({ length: 9 }).map(() => [40 + r() * (w - 80), 40 + r() * (h - 80)]);
    g.strokeStyle = 'rgba(255,45,58,0.75)'; g.lineWidth = 2;
    nodes.forEach((a, i) => nodes.slice(i + 1).forEach((b) => { if (r() < 0.35) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } }));
    nodes.forEach(([x, y], i) => { g.fillStyle = i === 0 ? '#ff2d3a' : '#e5e7eb'; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = '#9ca3af'; g.font = '600 20px "JetBrains Mono", monospace'; g.fillText('NET MAP', 14, 26);
  }, []);
  return (
    <group position={[0, 1.0, 0.16]}>
      <mesh><boxGeometry args={[1.7, 1.05, 0.03]} />{M('#2a2e35')}</mesh>
      <mesh position-z={0.02}><planeGeometry args={[1.62, 0.98]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}
export function HangingLamp() {
  return (
    <group position-y={2.7}>
      <mesh position-y={0.5}><cylinderGeometry args={[0.008, 0.008, 1.0, 4]} />{M('#111')}</mesh>
      <mesh><coneGeometry args={[0.3, 0.25, 20, 1, true]} /><meshStandardMaterial color="#111317" side={THREE.DoubleSide} metalness={0.5} /></mesh>
      <mesh position-y={-0.08}><sphereGeometry args={[0.07, 10, 8]} /><meshBasicMaterial color="#fff3d6" toneMapped={false} /></mesh>
      <mesh position-y={-1.2}><coneGeometry args={[1.1, 2.2, 24, 1, true]} /><meshBasicMaterial color="#fff3d6" transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

// ---------------- SOC ----------------
export function CctvWall() {
  const tex = useTex(768, 320, () => {}, []);
  const last = useRef(0);
  useFrame(() => {
    const now = performance.now();
    if (now - last.current < 600) return;
    last.current = now;
    const c = tex.userData.canvas; const g = c.getContext('2d');
    g.fillStyle = '#05070a'; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 6; i++) {
      const x = 8 + (i % 3) * 252, y = 8 + Math.floor(i / 3) * 156;
      g.fillStyle = `hsl(210, 15%, ${12 + Math.random() * 6}%)`; g.fillRect(x, y, 244, 148);
      g.fillStyle = 'rgba(160,180,200,0.35)'; g.fillRect(x + 40 + Math.random() * 6, y + 60, 60, 70); g.fillRect(x + 140, y + 30, 70, 100);
      g.fillStyle = '#ef4444'; g.beginPath(); g.arc(x + 228, y + 14, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#9ca3af'; g.font = '600 14px "JetBrains Mono", monospace'; g.fillText(`CAM ${i + 1}`, x + 8, y + 18);
    }
    tex.needsUpdate = true;
  });
  return (
    <group position={[0, 0.98, 0.15]}>
      <mesh><boxGeometry args={[2.5, 1.08, 0.05]} />{M('#111317')}</mesh>
      <mesh position-z={0.03}><planeGeometry args={[2.42, 1.0]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}
export function Radar() {
  const sweep = useRef();
  useFrame(() => { if (sweep.current) sweep.current.rotation.z = -performance.now() / 600; });
  return (
    <group>
      <mesh position-y={0.4}><boxGeometry args={[0.8, 0.8, 0.8]} />{M('#1f232a')}</mesh>
      <mesh position-y={0.81} rotation-x={-Math.PI / 2}><circleGeometry args={[0.36, 32]} /><meshBasicMaterial color="#022c22" /></mesh>
      <group position-y={0.815} rotation-x={-Math.PI / 2}>
        {[0.12, 0.24, 0.34].map((r) => <mesh key={r}><ringGeometry args={[r - 0.004, r, 40]} /><meshBasicMaterial color="#10b981" transparent opacity={0.6} /></mesh>)}
        <mesh ref={sweep}><circleGeometry args={[0.35, 24, 0, 0.6]} /><meshBasicMaterial color="#34d399" transparent opacity={0.45} toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

// ---------------- Kripto ----------------
export function ChartWall() {
  const tex = useTex(1024, 360, () => {}, []);
  const state = useRef({ last: 0, bars: Array.from({ length: 40 }).map((_, i) => 180 + Math.sin(i / 3) * 40) });
  useFrame(() => {
    const now = performance.now();
    const st = state.current;
    if (now - st.last < 900) return;
    st.last = now;
    const prev = st.bars[st.bars.length - 1];
    st.bars.push(Math.max(60, Math.min(300, prev + (Math.random() - 0.48) * 30)));
    st.bars.shift();
    const c = tex.userData.canvas; const g = c.getContext('2d');
    g.fillStyle = '#060a10'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = 'rgba(148,163,184,0.15)'; for (let y = 40; y < 360; y += 50) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
    st.bars.forEach((v, i) => {
      if (i === 0) return;
      const o = st.bars[i - 1], up = v <= o, x = 20 + i * 24;
      g.fillStyle = up ? '#22c55e' : '#ef4444';
      g.fillRect(x, Math.min(o, v), 14, Math.max(4, Math.abs(o - v)));
      g.fillRect(x + 6, Math.min(o, v) - 10, 2, Math.abs(o - v) + 20);
    });
    g.fillStyle = '#e5e7eb'; g.font = '700 26px "JetBrains Mono", monospace'; g.fillText(tr('MARKET (sample data)'), 20, 32);
    tex.needsUpdate = true;
  });
  return (
    <group position={[0, 0.95, 0.15]}>
      <mesh><boxGeometry args={[3.2, 1.15, 0.05]} />{M('#111317')}</mesh>
      <mesh position-z={0.03}><planeGeometry args={[3.1, 1.08]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}
export function Ticker() {
  const tex = useTex(2048, 64, (g, w, h) => {
    g.fillStyle = '#020403'; g.fillRect(0, 0, w, h);
    const items = ['BTC ▲', 'ETH ▼', 'SOL ▲', 'BNB ▲', 'XRP ▼', 'ADA ▲', 'LINK ▲', 'DOT ▼'];
    g.font = '700 38px "JetBrains Mono", monospace';
    let x = 10;
    for (let k = 0; k < 3; k++) for (const it of items) { g.fillStyle = it.includes('▲') ? '#4ade80' : '#f87171'; g.fillText(it, x, 46); x += 250; }
  }, []);
  useFrame((_, dt) => { tex.offset.x = (tex.offset.x + dt * 0.04) % 1; });
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(0.45, 1);
  return (
    <group position={[0, 1.45, 0.15]}>
      <mesh><boxGeometry args={[4.6, 0.2, 0.05]} />{M('#111')}</mesh>
      <mesh position-z={0.03}><planeGeometry args={[4.5, 0.15]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}
export function CoinHolo() {
  const coin = useRef();
  useFrame(() => { if (coin.current) { coin.current.rotation.y = performance.now() / 600; coin.current.position.y = 1.35 + Math.sin(performance.now() / 500) * 0.06; } });
  return (
    <group>
      <mesh position-y={0.4}><cylinderGeometry args={[0.3, 0.35, 0.8, 24]} />{M('#1f232a')}</mesh>
      <mesh position-y={0.81}><cylinderGeometry args={[0.24, 0.24, 0.02, 24]} /><meshBasicMaterial color="#4ade80" transparent opacity={0.7} toneMapped={false} /></mesh>
      <mesh position-y={1.1}><cylinderGeometry args={[0.02, 0.24, 0.6, 24, 1, true]} /><meshBasicMaterial color="#4ade80" transparent opacity={0.12} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      <group ref={coin}>
        <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.2, 0.2, 0.04, 32]} /><meshStandardMaterial color="#f5c542" metalness={0.9} roughness={0.25} emissive="#a16207" emissiveIntensity={0.3} /></mesh>
        <mesh position-z={0.022}><ringGeometry args={[0.12, 0.15, 32]} /><meshStandardMaterial color="#fde68a" metalness={0.9} roughness={0.2} /></mesh>
      </group>
    </group>
  );
}

// ---------------- Terapist ----------------
export function TherapyCouch() {
  const fabric = '#c98f7a';
  return (
    <group>
      <RoundedBox args={[2.7, 0.3, 0.8]} radius={0.1} position-y={0.3} castShadow>{M(fabric, { roughness: 0.95 })}</RoundedBox>
      <RoundedBox args={[0.7, 0.55, 0.8]} radius={0.15} position={[-1.05, 0.55, 0]} rotation-z={-0.45} castShadow>{M(fabric, { roughness: 0.95 })}</RoundedBox>
      {[-0.95, 0.95].map((x) => [-0.3, 0.3].map((z) => <mesh key={`${x}${z}`} position={[x, 0.08, z]}><cylinderGeometry args={[0.03, 0.02, 0.16, 8]} />{M('#5a3b22')}</mesh>))}
      <RoundedBox args={[0.45, 0.14, 0.3]} radius={0.06} position={[-0.95, 0.82, 0]} rotation-z={-0.4}>{M('#f5e6d3', { roughness: 1 })}</RoundedBox>
      <mesh position={[0.7, 0.47, 0.05]} rotation-z={0.05}><boxGeometry args={[0.9, 0.06, 0.7]} />{M('#e8c39e', { roughness: 1 })}</mesh>
    </group>
  );
}
export function TeaTable() {
  const glass = (x, z) => (
    <group key={`${x}${z}`} position={[x, 0.62, z]}>
      <mesh position-y={0.012}><cylinderGeometry args={[0.05, 0.05, 0.012, 16]} />{M('#d6d3d1')}</mesh>
      <mesh position-y={0.06}><cylinderGeometry args={[0.028, 0.022, 0.08, 12]} /><meshStandardMaterial color="#b45309" transparent opacity={0.85} roughness={0.1} /></mesh>
    </group>
  );
  return (
    <group>
      <mesh position-y={0.58}><cylinderGeometry args={[0.4, 0.4, 0.04, 24]} />{M('#8a5a3a', { roughness: 0.4 })}</mesh>
      <mesh position-y={0.29}><cylinderGeometry args={[0.04, 0.2, 0.58, 10]} />{M('#5a3b22')}</mesh>
      {glass(0.15, 0.1)}{glass(-0.12, 0.16)}
      <group position={[-0.05, 0.6, -0.15]}>
        <mesh position-y={0.09}><cylinderGeometry args={[0.1, 0.11, 0.16, 16]} />{M('#d4d4d8', { metalness: 0.7, roughness: 0.25 })}</mesh>
        <mesh position-y={0.24}><cylinderGeometry args={[0.065, 0.075, 0.13, 16]} />{M('#d4d4d8', { metalness: 0.7, roughness: 0.25 })}</mesh>
      </group>
      <mesh position={[0.22, 0.65, -0.12]}><boxGeometry args={[0.12, 0.08, 0.08]} />{M('#fafafa')}</mesh>
    </group>
  );
}
// Gizli dolap: kitaplık kapı, asma kilit, içinde aşağı inen merdiven. Şifreyle açılır.
export function SecretCloset() {
  const open = useOffice((s) => s.secretOpen);
  const active = useOffice((s) => s.secretActive);
  const setPrompt = useOffice((s) => s.setSecretPrompt);
  const lid = useRef(); const glow = useRef(); const door = useRef();
  useFrame((_, dt) => {
    const t = performance.now() / 1000;
    if (lid.current) { lid.current.position.y += ((open ? 3.2 : 1.6) - lid.current.position.y) * Math.min(1, dt * 3); lid.current.material.opacity += ((open ? 0.0 : 1) - lid.current.material.opacity) * Math.min(1, dt * 3); lid.current.visible = lid.current.material.opacity > 0.02; }
    if (door.current) door.current.rotation.y += ((open ? -1.3 : 0) - door.current.rotation.y) * Math.min(1, dt * 3);
    if (glow.current) glow.current.intensity = open ? 2.5 : active ? 0.8 + Math.sin(t * 2) * 0.4 : 0;
  });
  const wood = '#3e2814';
  const S = 2.9;
  return (
    <group>
      {/* duvarlar */}
      <mesh position={[0, 0.8, -S / 2]}><boxGeometry args={[S, 1.6, 0.08]} />{M(wood)}</mesh>
      <mesh position={[-S / 2, 0.8, 0]}><boxGeometry args={[0.08, 1.6, S]} />{M(wood)}</mesh>
      <mesh position={[S / 2, 0.8, 0]}><boxGeometry args={[0.08, 1.6, S]} />{M(wood)}</mesh>
      <mesh position={[-0.85, 0.8, S / 2]}><boxGeometry args={[1.2, 1.6, 0.08]} />{M(wood)}</mesh>
      <mesh position={[1.05, 0.8, S / 2]}><boxGeometry args={[0.8, 1.6, 0.08]} />{M(wood)}</mesh>
      {/* kitaplık kapı (menteşe solda) */}
      <group position={[0.25, 0, S / 2]}>
        <group ref={door}>
          <group position-x={0.4} onClick={(e) => { e.stopPropagation(); setPrompt(true); }}>
            <mesh position-y={0.8} castShadow><boxGeometry args={[0.8, 1.58, 0.14]} />{M('#5a3b22')}</mesh>
            {[0.3, 0.65, 1.0, 1.35].map((y) => (
              <group key={y}>
                <mesh position={[0, y, 0.08]}><boxGeometry args={[0.72, 0.03, 0.04]} />{M('#3e2814')}</mesh>
                {Array.from({ length: 7 }).map((_, i) => <mesh key={i} position={[-0.3 + i * 0.1, y + 0.13, 0.085]}><boxGeometry args={[0.07, 0.22 + (i % 3) * 0.03, 0.05]} />{M(['#6e2a1f', '#2f4a3a', '#3b2f5c', '#7a5a2a'][(i + Math.round(y * 10)) % 4])}</mesh>)}
              </group>
            ))}
            {/* asma kilit */}
            <group position={[0.3, 0.8, 0.13]}>
              <mesh><boxGeometry args={[0.1, 0.09, 0.04]} />{M('#c9a227', { metalness: 0.85, roughness: 0.25 })}</mesh>
              <mesh position-y={0.07}><torusGeometry args={[0.035, 0.01, 6, 16, Math.PI]} />{M('#d4d4d8', { metalness: 0.9 })}</mesh>
            </group>
          </group>
        </group>
      </group>
      {/* aşağı inen merdiven ve karanlık */}
      <mesh position={[0, 0.006, 0.1]} rotation-x={-Math.PI / 2}><planeGeometry args={[1.6, 2.2]} /><meshBasicMaterial color="#050304" /></mesh>
      {Array.from({ length: 6 }).map((_, i) => (
        <mesh key={i} position={[0, 0.012 + 0.001 * (6 - i), 0.95 - i * 0.32]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[1.3, 0.24]} /><meshBasicMaterial color={`hsl(10, 25%, ${30 - i * 5}%)`} />
        </mesh>
      ))}
      <pointLight ref={glow} position={[0, 0.4, -0.4]} color="#ff3b30" intensity={0} distance={4} decay={1.5} />
      {/* kapak (kilitliyken üstü kapalı) */}
      <mesh ref={lid} position-y={1.6}><boxGeometry args={[S + 0.1, 0.08, S + 0.1]} /><meshStandardMaterial color="#2a1a0c" transparent opacity={1} /></mesh>
    </group>
  );
}

// ---------------- Gamer ----------------
export function LedStrips({ w = 10, d = 8 }) {
  const mats = useRef([]);
  useFrame(() => {
    const t = performance.now() / 1000;
    mats.current.forEach((m, i) => { if (m) m.color.setHSL(((t * 0.08 + i * 0.12) % 1), 0.9, 0.55); });
  });
  const strips = [[0, -d / 2 + 0.15, w - 0.3, 0], [0, d / 2 - 0.15, w - 0.3, 0], [-w / 2 + 0.15, 0, d - 0.3, Math.PI / 2], [w / 2 - 0.15, 0, d - 0.3, Math.PI / 2]];
  return strips.map(([x, z, len, r], i) => (
    <group key={i}>
      {[0.05, 1.4].map((y, k) => (
        <mesh key={k} position={[x, y, z]} rotation-y={r}><boxGeometry args={[len, 0.03, 0.03]} /><meshBasicMaterial ref={(m) => (mats.current[i * 2 + k] = m)} toneMapped={false} /></mesh>
      ))}
    </group>
  ));
}
export function ConsoleTV() {
  const screen = useRef();
  useFrame(() => { if (screen.current) screen.current.color.setHSL((performance.now() / 6000) % 1, 0.7, 0.45); });
  return (
    <group position-z={0.2}>
      <mesh position-y={0.25}><boxGeometry args={[1.8, 0.5, 0.4]} />{M('#1f1d2b')}</mesh>
      <mesh position={[0.5, 0.56, 0]}><boxGeometry args={[0.36, 0.08, 0.26]} />{M('#f4f4f5')}</mesh>
      <mesh position={[0, 1.08, -0.05]}><boxGeometry args={[1.7, 0.95, 0.05]} />{M('#0b0b10')}</mesh>
      <mesh position={[0, 1.08, -0.02]}><planeGeometry args={[1.62, 0.88]} /><meshBasicMaterial ref={screen} toneMapped={false} /></mesh>
      {[-0.3, -0.05].map((x) => <mesh key={x} position={[x, 0.53, 0.1]}><boxGeometry args={[0.16, 0.04, 0.1]} />{M('#27272a')}</mesh>)}
    </group>
  );
}
export function Posters() {
  const cols = [['#7c4dff', '#22d3ee'], ['#f43f5e', '#facc15'], ['#10b981', '#6366f1']];
  return (
    <group position={[0, 1.0, 0.15]}>
      {cols.map(([a, b], i) => (
        <group key={i} position-x={(i - 1) * 0.85}>
          <mesh><boxGeometry args={[0.7, 0.95, 0.03]} />{M('#111')}</mesh>
          <mesh position-z={0.02}><planeGeometry args={[0.62, 0.87]} />{M(a)}</mesh>
          <mesh position={[0, -0.1 + i * 0.05, 0.025]}><circleGeometry args={[0.2, 3 + i * 2]} />{M(b)}</mesh>
        </group>
      ))}
    </group>
  );
}

// ---------------- Sınıf ----------------
export function Whiteboard({ title, lines }) {
  const head = title ?? tr("Today's lesson");
  const rows = lines ?? [tr('1. Recap'), tr('2. Hands-on lab'), tr('3. Quiz')];
  const tex = useTex(768, 384, (g, w, h) => {
    g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d4ed8'; g.font = '800 40px Inter, system-ui, sans-serif'; g.fillText(head, 30, 60);
    g.fillStyle = '#334155'; g.font = '500 28px Inter, system-ui, sans-serif';
    rows.forEach((t, i) => g.fillText(t, 40, 130 + i * 60));
    g.strokeStyle = '#dc2626'; g.lineWidth = 4; g.beginPath(); g.arc(560, 210, 90, 0, Math.PI * 1.6); g.stroke();
  }, [head, rows.join('|')]);
  return (
    <group position={[0, 1.0, 0.14]}>
      <mesh><boxGeometry args={[2.6, 1.15, 0.04]} />{M('#9aa0a8', { metalness: 0.5 })}</mesh>
      <mesh position-z={0.025}><planeGeometry args={[2.5, 1.07]} /><meshBasicMaterial map={tex} /></mesh>
      <mesh position={[0, -0.6, 0.06]}><boxGeometry args={[2.0, 0.03, 0.08]} />{M('#9aa0a8')}</mesh>
    </group>
  );
}
export function Projector() {
  const tex = useTex(512, 320, (g, w, h) => {
    g.fillStyle = '#eef2ff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4338ca'; g.font = '800 30px Inter, system-ui, sans-serif'; g.fillText(tr('Course progress'), 24, 44);
    [0.8, 0.45, 0.2].forEach((p, i) => { g.fillStyle = '#c7d2fe'; g.fillRect(24, 90 + i * 70, 460, 34); g.fillStyle = '#6366f1'; g.fillRect(24, 90 + i * 70, 460 * p, 34); });
  }, []);
  return (
    <group position={[0, 1.05, 0.14]}>
      <mesh position-y={0.62} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.05, 0.05, 1.8, 10]} />{M('#2a2e35')}</mesh>
      <mesh><planeGeometry args={[1.7, 1.1]} /><meshBasicMaterial map={tex} /></mesh>
    </group>
  );
}
export function StudentDesk() {
  return (
    <group>
      <mesh position-y={0.68}><boxGeometry args={[0.8, 0.04, 0.5]} />{M('#e7e1d6')}</mesh>
      {[-0.35, 0.35].map((x) => <mesh key={x} position={[x, 0.34, 0]}><boxGeometry args={[0.03, 0.68, 0.45]} />{M('#2a2e35')}</mesh>)}
      <mesh position={[0, 0.71, 0]}><boxGeometry args={[0.24, 0.01, 0.32]} />{M('#ffffff')}</mesh>
      <group position={[0, 0, 0.45]}>
        <RoundedBox args={[0.4, 0.06, 0.38]} radius={0.03} position-y={0.42}>{M('#0ea5e9')}</RoundedBox>
        <RoundedBox args={[0.38, 0.34, 0.05]} radius={0.03} position={[0, 0.62, 0.17]}>{M('#0ea5e9')}</RoundedBox>
      </group>
    </group>
  );
}
