// Karakterin görevine göre oda eşyaları (v3.3). Hepsi kodla, temel şekillerden kurulur.
// Yön: varsayılan ön yüz +z (güneye, odanın içine). Duvar eşyaları arka duvara (zt) asılır.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useOffice } from './store.js';

const M = (color, rest = {}) => <meshStandardMaterial color={color} roughness={0.7} {...rest} />;
const Glow = (color, k = 1) => <meshStandardMaterial color={color} emissive={color} emissiveIntensity={k} roughness={0.4} toneMapped={false} />;
const B = ({ a, p = [0, 0, 0], c, r, s = true, ...m }) => <mesh position={p} rotation={r} castShadow={s}><boxGeometry args={a} />{M(c, m)}</mesh>;
const C = ({ a, p = [0, 0, 0], c, r, s = true, ...m }) => <mesh position={p} rotation={r} castShadow={s}><cylinderGeometry args={a} />{M(c, m)}</mesh>;
const S = ({ a, p = [0, 0, 0], c, sc, s = true, ...m }) => <mesh position={p} scale={sc} castShadow={s}><sphereGeometry args={a} />{M(c, m)}</mesh>;
const rnd = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

function useCanvas(w, h, draw, deps = []) {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }, deps); // eslint-disable-line
}
const FONT = (w, px) => `${w} ${px}px Inter, system-ui, sans-serif`;

// Duvara asılı çerçeveli pano (metin/çizim)
function WallPanel({ w = 1.6, h = 1.0, y = 1.55, frame = '#3b2f25', draw, deps = [] }) {
  const tex = useCanvas(Math.round(w * 256), Math.round(h * 256), draw, deps);
  return (
    <group position={[0, y, 0.12]}>
      <mesh castShadow><boxGeometry args={[w + 0.08, h + 0.08, 0.05]} />{M(frame)}</mesh>
      <mesh position-z={0.03}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}

// ======================= Yönetici (John Wick) =======================
export function Sideboard() {
  return (
    <group position-z={-0.15}>
      <RoundedBox args={[1.9, 0.75, 0.5]} radius={0.03} position-y={0.4} castShadow>{M('#1f1a17', { roughness: 0.45 })}</RoundedBox>
      {[-0.5, 0, 0.5].map((x) => <B key={x} a={[0.5, 0.55, 0.01]} p={[x, 0.4, 0.255]} c="#2a231e" />)}
      <C a={[0.08, 0.1, 0.26, 12]} p={[-0.5, 0.92, 0]} c="#c58b3f" transparent opacity={0.75} roughness={0.1} />
      <S a={[0.05, 10, 8]} p={[-0.5, 1.09, 0]} c="#d9d4cc" metalness={0.6} roughness={0.2} />
      {[-0.15, 0.05].map((x) => <C key={x} a={[0.04, 0.035, 0.09, 10]} p={[x, 0.83, 0.05]} c="#e8eef2" transparent opacity={0.6} roughness={0.05} />)}
      <B a={[0.45, 0.06, 0.32]} p={[0.55, 0.81, 0]} c="#7a1f1f" />
      <B a={[0.42, 0.05, 0.3]} p={[0.55, 0.87, 0]} c="#1e3a5f" />
    </group>
  );
}
export function PunchingBag() {
  const g = useRef();
  useFrame(() => { if (g.current) g.current.rotation.z = Math.sin(performance.now() / 900) * 0.04; });
  return (
    <group>
      <C a={[0.03, 0.03, 0.6, 6]} p={[0, 2.55, 0]} c="#2b2f36" metalness={0.6} />
      <group ref={g} position-y={2.25}>
        <C a={[0.008, 0.008, 0.35, 4]} p={[0, -0.05, 0]} c="#555" />
        <C a={[0.24, 0.24, 1.05, 18]} p={[0, -0.75, 0]} c="#2a2a2e" roughness={0.5} />
        <C a={[0.245, 0.245, 0.08, 18]} p={[0, -0.4, 0]} c="#8b1d1d" />
      </group>
    </group>
  );
}

// ======================= Cumhurbaşkanı (Makam) =======================
export function TallClock() {
  const hand = useRef();
  useFrame(() => { if (hand.current) hand.current.rotation.z = Math.sin(performance.now() / 500) * 0.35; });
  return (
    <group position-z={-0.2}>
      <B a={[0.6, 2.1, 0.4]} p={[0, 1.05, 0]} c="#5a3420" roughness={0.5} />
      <B a={[0.7, 0.12, 0.45]} p={[0, 2.16, 0]} c="#4a2a18" />
      <mesh position={[0, 1.75, 0.205]}><circleGeometry args={[0.22, 28]} />{M('#f3ead7')}</mesh>
      <mesh position={[0, 1.75, 0.21]} rotation-z={0.6}><boxGeometry args={[0.02, 0.17, 0.005]} />{M('#111')}</mesh>
      <mesh position={[0, 1.75, 0.21]} rotation-z={-1.2}><boxGeometry args={[0.02, 0.12, 0.005]} />{M('#111')}</mesh>
      <B a={[0.36, 0.9, 0.01]} p={[0, 0.95, 0.205]} c="#cfe6f5" transparent opacity={0.3} />
      <group ref={hand} position={[0, 1.38, 0.15]}>
        <B a={[0.015, 0.55, 0.01]} p={[0, -0.28, 0]} c="#b8902f" metalness={0.8} roughness={0.3} />
        <C a={[0.08, 0.08, 0.02, 16]} p={[0, -0.58, 0]} r={[Math.PI / 2, 0, 0]} c="#d4a73c" metalness={0.8} roughness={0.25} />
      </group>
    </group>
  );
}

// ======================= Proje (Leslie) =======================
export function BinderShelf() {
  const cols = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#eab308'];
  return (
    <group position-z={-0.2}>
      <B a={[1.9, 1.7, 0.04]} p={[0, 0.85, -0.19]} c="#e7e2d8" />
      {[-0.93, 0.93].map((x) => <B key={x} a={[0.04, 1.7, 0.42]} p={[x, 0.85, 0]} c="#e7e2d8" />)}
      <B a={[1.9, 0.04, 0.42]} p={[0, 1.7, 0]} c="#e7e2d8" />
      {[0.35, 0.85, 1.35].map((y, r) => (
        <group key={y}>
          <B a={[1.8, 0.03, 0.38]} p={[0, y - 0.2, 0.02]} c="#cfc7b8" s={false} />
          {Array.from({ length: 11 }).map((_, i) => (
            <B key={i} a={[0.13, 0.36, 0.32]} p={[-0.8 + i * 0.16, y, 0.04]} c={cols[(i + r * 3) % cols.length]} s={false} />
          ))}
        </group>
      ))}
    </group>
  );
}
export function WallCalendar() {
  return (
    <WallPanel w={1.0} h={1.1} frame="#d6d3cc" draw={(g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ef4444'; g.fillRect(0, 0, w, 52);
      g.fillStyle = '#fff'; g.font = FONT(800, 30); g.fillText('PLAN', 12, 37);
      for (let i = 0; i < 35; i++) {
        const x = 10 + (i % 7) * 34, y = 66 + Math.floor(i / 7) * 40;
        g.strokeStyle = '#e5e7eb'; g.strokeRect(x, y, 32, 38);
        if ([3, 8, 12, 17, 22, 26, 30].includes(i)) { g.fillStyle = ['#fde047', '#86efac', '#93c5fd', '#f9a8d4'][i % 4]; g.fillRect(x + 2, y + 18, 28, 14); }
        g.fillStyle = '#6b7280'; g.font = FONT(600, 12); g.fillText(String(i + 1), x + 3, y + 13);
      }
    }} />
  );
}
export function TrophyShelf({ color = '#3b2f25' }) {
  return (
    <group position-z={-0.25}>
      <B a={[1.7, 0.05, 0.32]} p={[0, 1.3, 0]} c={color} />
      <B a={[1.7, 0.05, 0.32]} p={[0, 0.8, 0]} c={color} />
      {[1, -1].map((s) => <B key={s} a={[0.05, 1.4, 0.32]} p={[s * 0.85, 0.7, 0]} c={color} />)}
      {[[-0.5, 1.33], [0.05, 1.33], [0.55, 1.33], [-0.3, 0.83], [0.4, 0.83]].map(([x, y], i) => (
        <group key={i} position={[x, y, 0]}>
          <B a={[0.16, 0.06, 0.12]} p={[0, 0.03, 0]} c="#2b2f36" />
          <C a={[0.03, 0.03, 0.12, 8]} p={[0, 0.12, 0]} c="#d4a73c" metalness={0.8} roughness={0.25} />
          <C a={[0.1, 0.04, 0.14, 14]} p={[0, 0.25, 0]} c={i % 2 ? '#c0c4cc' : '#d4a73c'} metalness={0.85} roughness={0.2} />
        </group>
      ))}
    </group>
  );
}

// ======================= İK (Toby) =======================
export function SuggestionBox() {
  return (
    <group>
      <C a={[0.04, 0.04, 0.9, 8]} p={[0, 0.45, 0]} c="#6b7280" />
      <RoundedBox args={[0.5, 0.45, 0.4]} radius={0.03} position-y={1.1} castShadow>{M('#f59e0b')}</RoundedBox>
      <B a={[0.26, 0.03, 0.12]} p={[0, 1.33, 0]} c="#1f2937" s={false} />
      <B a={[0.36, 0.12, 0.01]} p={[0, 1.12, 0.205]} c="#fff7ed" s={false} />
    </group>
  );
}
export function WaitingChairs({ cells }) {
  const n = cells?.length ?? 2;
  return (
    <group>
      {Array.from({ length: n }).map((_, i) => (
        <group key={i} position={[(i - (n - 1) / 2), 0, 0]}>
          <RoundedBox args={[0.6, 0.1, 0.55]} radius={0.04} position-y={0.45} castShadow>{M('#60a5fa')}</RoundedBox>
          <RoundedBox args={[0.6, 0.55, 0.08]} radius={0.04} position={[0, 0.75, -0.24]} castShadow>{M('#60a5fa')}</RoundedBox>
          {[[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]].map(([x, z]) => <C key={`${x}${z}`} a={[0.02, 0.02, 0.45, 6]} p={[x, 0.22, z]} c="#374151" />)}
        </group>
      ))}
    </group>
  );
}
export function MotivationPoster({ text = 'Kapımız açık', sub = 'Herkes eşit · önce huzur', bg = '#d1fae5', fg = '#065f46' }) {
  return (
    <WallPanel w={1.3} h={0.85} frame="#e5e7eb" deps={[text, sub]} draw={(g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = fg; g.font = FONT(800, 38); g.textAlign = 'center'; g.fillText(text, w / 2, h / 2 - 8);
      g.font = FONT(500, 20); g.fillText(sub, w / 2, h / 2 + 30);
      g.beginPath(); g.arc(w / 2, 40, 18, 0, Math.PI * 2); g.fillStyle = '#fbbf24'; g.fill();
    }} />
  );
}

// ======================= Hukuk (Harvey) =======================
export function DiplomaWall() {
  return (
    <group position={[0, 1.6, 0.12]}>
      {[[-0.75, 0.15], [0, 0.25], [0.75, 0.15], [-0.38, -0.45], [0.38, -0.45]].map(([x, y], i) => (
        <group key={i} position={[x, y, 0]}>
          <mesh castShadow><boxGeometry args={[0.6, 0.45, 0.04]} />{M('#2b1d12', { roughness: 0.4 })}</mesh>
          <mesh position-z={0.025}><planeGeometry args={[0.5, 0.35]} />{M('#f6efdc')}</mesh>
          <mesh position={[0, -0.08, 0.03]}><circleGeometry args={[0.05, 14]} />{M('#b91c1c')}</mesh>
          {[0.08, 0.02, -0.02].map((yy) => <mesh key={yy} position={[0, yy, 0.03]}><planeGeometry args={[0.32, 0.015]} />{M('#9ca3af')}</mesh>)}
        </group>
      ))}
    </group>
  );
}
export function RecordPlayer() {
  const disc = useRef();
  useFrame((_, dt) => { if (disc.current) disc.current.rotation.y += dt * 3.5; });
  return (
    <group position-z={-0.15}>
      <B a={[0.85, 0.65, 0.5]} p={[0, 0.33, 0]} c="#3b2416" roughness={0.5} />
      {Array.from({ length: 9 }).map((_, i) => <B key={i} a={[0.015, 0.42, 0.4]} p={[-0.34 + i * 0.085, 0.3, 0.02]} c={['#111', '#7c2d12', '#1e3a5f', '#111', '#facc15'][i % 5]} s={false} />)}
      <B a={[0.6, 0.08, 0.45]} p={[0, 0.7, 0]} c="#1c1917" />
      <group ref={disc} position={[-0.05, 0.75, 0]}>
        <C a={[0.18, 0.18, 0.01, 28]} c="#0b0b0c" roughness={0.3} s={false} />
        <C a={[0.06, 0.06, 0.012, 16]} c="#b91c1c" s={false} />
      </group>
      <B a={[0.02, 0.02, 0.24]} p={[0.18, 0.77, 0]} r={[0, 0.5, 0]} c="#c0c4cc" metalness={0.8} />
    </group>
  );
}

// ======================= Muhasebe (Oscar) =======================
export function LedgerShelf() {
  return (
    <group position-z={-0.22}>
      <B a={[2.8, 1.5, 0.04]} p={[0, 0.75, -0.18]} c="#4b3a2a" />
      {[-1.38, 1.38].map((x) => <B key={x} a={[0.05, 1.5, 0.4]} p={[x, 0.75, 0]} c="#4b3a2a" />)}
      {[0.15, 0.6, 1.05, 1.5].map((y) => <B key={y} a={[2.8, 0.04, 0.4]} p={[0, y, 0]} c="#3b2a1e" s={false} />)}
      {[0.35, 0.8, 1.25].map((y, r) => (
        <group key={y}>
          {Array.from({ length: 16 }).map((_, i) => (
            <B key={i} a={[0.12, 0.34, 0.3]} p={[-1.25 + i * 0.165, y, 0.06]} c={['#14532d', '#7f1d1d', '#1e3a8a', '#713f12'][(i + r) % 4]} s={false} />
          ))}
        </group>
      ))}
    </group>
  );
}
export function PiggyBank() {
  return (
    <group rotation-y={-0.6}>
      <S a={[0.42, 22, 16]} p={[0, 0.58, 0]} sc={[1.25, 1, 1]} c="#f9a8d4" roughness={0.35} />
      <C a={[0.12, 0.12, 0.12, 16]} p={[0.55, 0.6, 0]} r={[0, 0, Math.PI / 2]} c="#f472b6" />
      {[[-0.28, -0.2], [0.28, -0.2], [-0.28, 0.2], [0.28, 0.2]].map(([x, z]) => <C key={`${x}${z}`} a={[0.07, 0.07, 0.22, 10]} p={[x, 0.15, z]} c="#f472b6" />)}
      {[0.12, -0.12].map((z) => <mesh key={z} position={[0.38, 0.92, z]} rotation-z={-0.4}><coneGeometry args={[0.07, 0.15, 3]} />{M('#f472b6')}</mesh>)}
      <B a={[0.2, 0.02, 0.05]} p={[0, 1.0, 0]} c="#831843" s={false} />
      <C a={[0.1, 0.1, 0.02, 16]} p={[0, 1.06, 0]} r={[Math.PI / 2, 0, 0]} c="#eab308" metalness={0.8} roughness={0.3} />
    </group>
  );
}
export function Abacus() {
  const cols = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'];
  return (
    <group>
      {[-0.45, 0.45].map((x) => <B key={x} a={[0.06, 1.0, 0.06]} p={[x, 0.5, 0]} c="#7c4a24" />)}
      <B a={[1.0, 0.06, 0.06]} p={[0, 1.0, 0]} c="#7c4a24" />
      <B a={[1.0, 0.06, 0.06]} p={[0, 0.3, 0]} c="#7c4a24" />
      {[0.42, 0.55, 0.68, 0.81].map((y, r) => (
        <group key={y}>
          <C a={[0.008, 0.008, 0.9, 4]} p={[0, y, 0]} r={[0, 0, Math.PI / 2]} c="#9ca3af" s={false} />
          {Array.from({ length: 7 }).map((_, i) => <S key={i} a={[0.045, 10, 8]} p={[-0.38 + i * 0.07 + (i > 3 - r % 3 ? 0.22 : 0), y, 0]} c={cols[r % cols.length]} s={false} />)}
        </group>
      ))}
    </group>
  );
}

// ======================= Kripto (Gekko) =======================
export function BullStatue() {
  return (
    <group rotation-y={0.5}>
      <B a={[0.9, 0.16, 0.55]} p={[0, 0.08, 0]} c="#1f2937" />
      <group position-y={0.16}>
        <S a={[0.3, 16, 12]} p={[0, 0.45, 0]} sc={[1.6, 0.95, 1]} c="#b8862f" metalness={0.85} roughness={0.25} />
        <S a={[0.18, 14, 10]} p={[0.5, 0.48, 0]} sc={[1.1, 1, 0.9]} c="#b8862f" metalness={0.85} roughness={0.25} />
        {[0.1, -0.1].map((z) => <mesh key={z} position={[0.56, 0.66, z * 1.6]} rotation={[z > 0 ? 0.9 : -0.9, 0, -0.3]}><coneGeometry args={[0.035, 0.22, 8]} />{M('#e9dcc0', { metalness: 0.4, roughness: 0.3 })}</mesh>)}
        {[[-0.3, -0.12], [-0.3, 0.12], [0.25, -0.12], [0.25, 0.12]].map(([x, z]) => <C key={`${x}${z}`} a={[0.05, 0.04, 0.3, 8]} p={[x, 0.15, z]} c="#a4762a" metalness={0.85} roughness={0.25} />)}
        <C a={[0.015, 0.01, 0.28, 6]} p={[-0.52, 0.5, 0]} r={[0, 0, 0.9]} c="#a4762a" metalness={0.8} />
      </group>
    </group>
  );
}
export function GoldBars() {
  const bars = [];
  for (let l = 0; l < 3; l++) for (let i = 0; i < 3 - l; i++) bars.push([(i - (2 - l) / 2) * 0.24, 0.06 + l * 0.11, l % 2 ? 0.02 : 0]);
  return (
    <group>
      <B a={[0.8, 0.5, 0.5]} p={[0, 0.25, 0]} c="#111827" />
      <group position-y={0.5}>{bars.map((p, i) => <mesh key={i} position={p} castShadow><boxGeometry args={[0.22, 0.1, 0.12]} />{M('#e0b44a', { metalness: 0.9, roughness: 0.2 })}</mesh>)}</group>
    </group>
  );
}
export function MiningRig() {
  return (
    <group position-z={-0.1}>
      <B a={[1.6, 0.04, 0.45]} p={[0, 0.9, 0]} c="#9ca3af" metalness={0.6} />
      {[[-0.78, -0.2], [0.78, -0.2], [-0.78, 0.2], [0.78, 0.2]].map(([x, z]) => <B key={`${x}${z}`} a={[0.04, 0.9, 0.04]} p={[x, 0.45, z]} c="#9ca3af" metalness={0.6} />)}
      {Array.from({ length: 6 }).map((_, i) => (
        <group key={i} position={[-0.62 + i * 0.25, 1.1, 0]}>
          <B a={[0.06, 0.36, 0.42]} c="#1f2937" />
          <mesh position={[0.035, 0.05, 0]} rotation-y={Math.PI / 2}><circleGeometry args={[0.1, 16]} />{Glow(i % 2 ? '#22d3ee' : '#a78bfa', 1.2)}</mesh>
        </group>
      ))}
    </group>
  );
}

// ======================= Sosyal medya (Kelly) =======================
export function VanityMirror() {
  return (
    <group position-z={-0.2}>
      <B a={[1.4, 0.75, 0.45]} p={[0, 0.38, 0]} c="#fbcfe8" />
      <mesh position={[0, 1.35, -0.15]} castShadow><boxGeometry args={[1.0, 1.0, 0.05]} />{M('#f9a8d4')}</mesh>
      <mesh position={[0, 1.35, -0.12]}><planeGeometry args={[0.85, 0.85]} /><meshStandardMaterial color="#dbeafe" metalness={0.9} roughness={0.05} /></mesh>
      {Array.from({ length: 10 }).map((_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return <mesh key={i} position={[Math.cos(a) * 0.5, 1.35 + Math.sin(a) * 0.5, -0.1]}><sphereGeometry args={[0.035, 8, 6]} />{Glow('#fff7d6', 1.5)}</mesh>;
      })}
      {[-0.4, -0.25, 0.3].map((x, i) => <C key={x} a={[0.04, 0.04, 0.14, 8]} p={[x, 0.83, 0.05]} c={['#ec4899', '#a855f7', '#f59e0b'][i]} />)}
    </group>
  );
}
export function ClothesRack() {
  const cols = ['#f472b6', '#fde047', '#60a5fa', '#ffffff', '#a78bfa', '#34d399', '#fb7185'];
  return (
    <group>
      {[-0.7, 0.7].map((x) => <C key={x} a={[0.025, 0.025, 1.7, 8]} p={[x, 0.85, 0]} c="#d4d4d8" metalness={0.7} />)}
      <C a={[0.02, 0.02, 1.45, 8]} p={[0, 1.65, 0]} r={[0, 0, Math.PI / 2]} c="#d4d4d8" metalness={0.7} />
      {cols.map((c, i) => (
        <group key={i} position={[-0.55 + i * 0.18, 1.65, 0]}>
          <B a={[0.04, 0.55, 0.38]} p={[0, -0.32, 0]} c={c} />
        </group>
      ))}
    </group>
  );
}
export function LikeBubbles() {
  const g = useRef();
  useFrame(() => { if (!g.current) return; const t = performance.now() / 1000; g.current.children.forEach((c, i) => { c.position.y = 2.1 + Math.sin(t * 1.2 + i) * 0.12; }); });
  const items = [['#ef4444', -0.6], ['#ec4899', 0], ['#3b82f6', 0.6]];
  return (
    <group ref={g}>
      {items.map(([c, x]) => (
        <group key={x} position={[x, 2.1, 0]}>
          <mesh><circleGeometry args={[0.2, 24]} />{Glow(c, 0.7)}</mesh>
          <mesh position-z={0.01} scale={0.09}>
            <shapeGeometry args={[(() => { const s = new THREE.Shape(); s.moveTo(0, -1); s.bezierCurveTo(-2, 0.2, -1, 1.8, 0, 0.8); s.bezierCurveTo(1, 1.8, 2, 0.2, 0, -1); return s; })()]} />
            <meshBasicMaterial color="#ffffff" side={2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ======================= Sanatçı (Dalí) =======================
export function PaintBuckets() {
  const cols = ['#ef4444', '#3b82f6', '#facc15', '#22c55e'];
  return (
    <group>
      {cols.map((c, i) => (
        <group key={c} position={[(i % 2) * 0.35 - 0.17, 0, Math.floor(i / 2) * 0.35 - 0.17]}>
          <C a={[0.13, 0.11, 0.28, 16]} p={[0, 0.14, 0]} c="#e5e7eb" metalness={0.5} roughness={0.3} />
          <C a={[0.12, 0.12, 0.01, 16]} p={[0, 0.285, 0]} c={c} s={false} />
          <B a={[0.04, 0.2, 0.04]} p={[0.1, 0.3, 0]} r={[0, 0, 0.4]} c={c} s={false} />
        </group>
      ))}
    </group>
  );
}
export function AbstractSculpture() {
  const g = useRef();
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.4; });
  return (
    <group>
      <B a={[0.6, 0.8, 0.6]} p={[0, 0.4, 0]} c="#f4f1ea" />
      <group ref={g} position-y={0.8}>
        <mesh position-y={0.45} castShadow><torusKnotGeometry args={[0.22, 0.07, 80, 12, 2, 3]} />{M('#f97316', { roughness: 0.3, metalness: 0.2 })}</mesh>
        <S a={[0.1, 14, 10]} p={[0.3, 0.85, 0]} c="#38bdf8" />
      </group>
    </group>
  );
}
export function SplatRug({ w = 3.2, d = 2.2 }) {
  const tex = useCanvas(512, 352, (g, W, H) => {
    g.fillStyle = '#f5f0e6'; g.fillRect(0, 0, W, H);
    const r = rnd(9);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#a855f7', '#111827'][i % 6];
      g.globalAlpha = 0.75; g.beginPath(); g.ellipse(r() * W, r() * H, 10 + r() * 40, 6 + r() * 26, r() * 3, 0, Math.PI * 2); g.fill();
    }
  });
  return <mesh rotation-x={-Math.PI / 2} position-y={0.012} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={tex} roughness={0.95} /></mesh>;
}

// ======================= IT (Gilfoyle) & Junior IT (Dinesh) =======================
export function FireExtinguisher() {
  return (
    <group>
      <C a={[0.12, 0.12, 0.55, 14]} p={[0, 0.3, 0]} c="#dc2626" roughness={0.35} />
      <S a={[0.12, 14, 8]} p={[0, 0.57, 0]} sc={[1, 0.6, 1]} c="#dc2626" />
      <B a={[0.1, 0.08, 0.06]} p={[0, 0.66, 0]} c="#1f2937" />
      <C a={[0.015, 0.015, 0.28, 6]} p={[0.1, 0.55, 0.04]} r={[0, 0, -0.7]} c="#111" />
    </group>
  );
}
export function MiniFridge() {
  return (
    <group position-z={-0.15}>
      <RoundedBox args={[0.6, 0.9, 0.55]} radius={0.04} position-y={0.45} castShadow>{M('#1f2937')}</RoundedBox>
      <mesh position={[0, 0.5, 0.28]}><planeGeometry args={[0.48, 0.7]} /><meshStandardMaterial color="#0f172a" transparent opacity={0.55} roughness={0.05} /></mesh>
      {[0.3, 0.58].map((y) => Array.from({ length: 4 }).map((_, i) => <C key={`${y}${i}`} a={[0.04, 0.04, 0.14, 10]} p={[-0.16 + i * 0.105, y, 0.15]} c={['#22c55e', '#facc15', '#22c55e', '#38bdf8'][i]} s={false} />))}
      <mesh position={[0, 0.82, 0.282]}><planeGeometry args={[0.3, 0.04]} />{Glow('#38bdf8', 0.9)}</mesh>
    </group>
  );
}
export function CableReel() {
  return (
    <group>
      <C a={[0.4, 0.4, 0.06, 20]} p={[0, 0.4, -0.18]} r={[Math.PI / 2, 0, 0]} c="#f59e0b" />
      <C a={[0.4, 0.4, 0.06, 20]} p={[0, 0.4, 0.18]} r={[Math.PI / 2, 0, 0]} c="#f59e0b" />
      <C a={[0.28, 0.28, 0.32, 20]} p={[0, 0.4, 0]} r={[Math.PI / 2, 0, 0]} c="#2563eb" />
    </group>
  );
}

// ======================= Gamer (Scott) =======================
export function GuitarStand() {
  return (
    <group rotation-y={0.3}>
      <B a={[0.4, 0.04, 0.3]} p={[0, 0.02, 0]} c="#111" />
      <group position-y={0.15} rotation-x={-0.18}>
        <S a={[0.26, 18, 12]} p={[0, 0.3, 0]} sc={[1, 1.1, 0.35]} c="#dc2626" roughness={0.3} />
        <S a={[0.2, 18, 12]} p={[0, 0.62, 0]} sc={[1, 1, 0.35]} c="#dc2626" roughness={0.3} />
        <B a={[0.07, 0.75, 0.05]} p={[0, 1.15, 0]} c="#3b2416" />
        <B a={[0.11, 0.18, 0.05]} p={[0, 1.6, 0]} c="#111" />
        <mesh position={[0, 0.32, 0.095]}><circleGeometry args={[0.06, 16]} />{M('#111')}</mesh>
      </group>
    </group>
  );
}

// ======================= Batman =======================
export function TrainingDummy() {
  return (
    <group>
      <C a={[0.3, 0.35, 0.12, 18]} p={[0, 0.06, 0]} c="#1f2937" />
      <C a={[0.05, 0.05, 0.8, 10]} p={[0, 0.5, 0]} c="#3b2416" />
      <C a={[0.18, 0.15, 0.85, 14]} p={[0, 1.25, 0]} c="#6b4a2e" />
      <S a={[0.14, 14, 10]} p={[0, 1.8, 0]} c="#6b4a2e" />
      {[[0.25, 1.45, 0.4], [-0.25, 1.25, -0.4], [0.25, 1.0, 0.4]].map(([x, y, rz], i) => <C key={i} a={[0.04, 0.04, 0.4, 8]} p={[x, y, 0]} r={[0, 0, Math.PI / 2 + rz]} c="#3b2416" />)}
    </group>
  );
}
export function GadgetBench() {
  return (
    <group position-z={-0.1}>
      <B a={[1.8, 0.08, 0.7]} p={[0, 0.85, 0]} c="#2b2f36" metalness={0.5} />
      {[[-0.82, -0.28], [0.82, -0.28], [-0.82, 0.28], [0.82, 0.28]].map(([x, z]) => <B key={`${x}${z}`} a={[0.06, 0.85, 0.06]} p={[x, 0.42, z]} c="#111" />)}
      <B a={[0.5, 0.06, 0.3]} p={[-0.45, 0.92, 0]} c="#374151" />
      <C a={[0.12, 0.12, 0.05, 6]} p={[0.2, 0.92, 0.05]} c="#111827" metalness={0.7} />
      <mesh position={[0.55, 1.05, -0.05]}><sphereGeometry args={[0.1, 14, 10]} />{Glow('#38bdf8', 0.9)}</mesh>
      <C a={[0.015, 0.015, 0.5, 6]} p={[0.55, 0.92, -0.05]} c="#6b7280" />
      <B a={[0.3, 0.02, 0.2]} p={[-0.1, 0.9, 0.2]} c="#fbbf24" s={false} />
    </group>
  );
}

// ======================= Joker =======================
export function CardHouse() {
  const cards = [];
  for (let l = 0; l < 3; l++) for (let i = 0; i < 3 - l; i++) {
    const x = (i - (2 - l) / 2) * 0.26, y = 0.82 + l * 0.27;
    cards.push([x - 0.06, y, 0.25], [x + 0.06, y, -0.25]);
    if (l < 2 && i < 2 - l) cards.push([x + 0.13, y + 0.14, 'flat']);
  }
  return (
    <group>
      <C a={[0.45, 0.45, 0.05, 24]} p={[0, 0.7, 0]} c="#14532d" />
      <C a={[0.05, 0.06, 0.7, 10]} p={[0, 0.35, 0]} c="#2b2f36" />
      {cards.map(([x, y, a], i) => (
        <mesh key={i} position={[x, y, 0]} rotation={a === 'flat' ? [Math.PI / 2, 0, 0] : [0, 0, a]} castShadow>
          <boxGeometry args={[0.16, 0.24, 0.005]} />{M(i % 3 ? '#fafafa' : '#fee2e2')}
        </mesh>
      ))}
    </group>
  );
}
export function WobblyBooks() {
  const r = rnd(5);
  return (
    <group>
      {Array.from({ length: 11 }).map((_, i) => (
        <mesh key={i} position={[Math.sin(i * 0.9) * 0.06, 0.06 + i * 0.12, 0]} rotation-y={r() * 0.8 - 0.4} rotation-z={(r() - 0.5) * 0.08} castShadow>
          <boxGeometry args={[0.5 - (i % 3) * 0.06, 0.11, 0.36]} />{M(['#7c3aed', '#16a34a', '#f59e0b', '#dc2626', '#0ea5e9'][i % 5])}
        </mesh>
      ))}
      <mesh position={[0, 1.42, 0]} castShadow><sphereGeometry args={[0.09, 12, 10]} />{M('#dc2626', { roughness: 0.3 })}</mesh>
    </group>
  );
}

// ======================= Arka güvenlik (The Watcher) =======================
export function Telescope() {
  return (
    <group rotation-y={-0.7}>
      {[0, 2.1, 4.2].map((a) => <C key={a} a={[0.025, 0.02, 1.0, 6]} p={[Math.sin(a) * 0.18, 0.48, Math.cos(a) * 0.18]} r={[Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35]} c="#9ca3af" metalness={0.6} />)}
      <group position-y={1.0} rotation-x={-0.6}>
        <C a={[0.09, 0.07, 1.0, 16]} p={[0, 0.25, 0]} c="#e5e7eb" metalness={0.4} roughness={0.3} />
        <C a={[0.1, 0.1, 0.12, 16]} p={[0, 0.78, 0]} c="#1e3a8a" />
        <C a={[0.03, 0.03, 0.14, 8]} p={[0, -0.3, 0]} c="#111" />
      </group>
    </group>
  );
}
export function PlanetHolo() {
  const g = useRef();
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.5; });
  return (
    <group>
      <C a={[0.3, 0.36, 0.2, 24]} p={[0, 0.1, 0]} c="#1f2937" metalness={0.5} />
      <mesh position-y={0.21}><circleGeometry args={[0.26, 24]} />{Glow('#7dd3fc', 0.6)}</mesh>
      <group ref={g} position-y={1.05}>
        <mesh><sphereGeometry args={[0.3, 20, 14]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.7} transparent opacity={0.55} wireframe /></mesh>
        <mesh rotation-x={1.2}><torusGeometry args={[0.45, 0.01, 6, 40]} />{Glow('#a5f3fc', 0.8)}</mesh>
        <mesh position={[0.45, 0.1, 0]}><sphereGeometry args={[0.05, 10, 8]} />{Glow('#fde68a', 1)}</mesh>
      </group>
    </group>
  );
}

// ======================= Bahçıvan (Samwise) =======================
export function Wheelbarrow() {
  return (
    <group rotation-y={0.5}>
      <mesh position={[0, 0.45, 0]} rotation-x={Math.PI} castShadow><cylinderGeometry args={[0.4, 0.25, 0.3, 4, 1, true]} /><meshStandardMaterial color="#16a34a" side={2} roughness={0.5} /></mesh>
      <S a={[0.3, 12, 8]} p={[0, 0.48, 0]} sc={[1, 0.35, 0.9]} c="#4a3626" />
      {[[-0.15, 0.2], [0.12, -0.1], [0.05, 0.15]].map(([x, z], i) => <S key={i} a={[0.07, 8, 6]} p={[x, 0.6, z]} c={['#ef4444', '#f59e0b', '#a3e635'][i]} />)}
      <C a={[0.13, 0.13, 0.06, 16]} p={[0, 0.13, 0.48]} r={[0, 0, Math.PI / 2]} c="#111" />
      {[0.18, -0.18].map((x) => <C key={x} a={[0.02, 0.02, 0.85, 6]} p={[x, 0.35, -0.42]} r={[1.25, 0, 0]} c="#7c4a24" />)}
    </group>
  );
}
export function BeeHive() {
  return (
    <group>
      <B a={[0.6, 0.3, 0.6]} p={[0, 0.15, 0]} c="#7c4a24" />
      {[0.42, 0.72, 1.02].map((y) => <B key={y} a={[0.55, 0.28, 0.55]} p={[0, y, 0]} c="#fbbf24" />)}
      <B a={[0.66, 0.06, 0.66]} p={[0, 1.2, 0]} c="#f8fafc" />
      <B a={[0.2, 0.04, 0.02]} p={[0, 0.34, 0.28]} c="#1c1917" s={false} />
      <Bees />
    </group>
  );
}
function Bees() {
  const g = useRef();
  useFrame(() => {
    if (!g.current) return;
    const t = performance.now() / 1000;
    g.current.children.forEach((b, i) => { const a = t * (1.6 + i * 0.3) + i * 2; b.position.set(Math.cos(a) * (0.5 + i * 0.08), 0.9 + Math.sin(a * 2.3) * 0.25, Math.sin(a) * (0.5 + i * 0.08)); });
  });
  return (
    <group ref={g}>
      {[0, 1, 2, 3].map((i) => <mesh key={i}><sphereGeometry args={[0.035, 8, 6]} />{M('#facc15')}</mesh>)}
    </group>
  );
}
export function PottingShelf() {
  return (
    <group position-z={-0.2}>
      <B a={[2.7, 0.06, 0.45]} p={[0, 0.9, 0]} c="#9b6b43" />
      <B a={[2.7, 0.06, 0.45]} p={[0, 0.4, 0]} c="#9b6b43" />
      {[-1.3, 1.3].map((x) => <B key={x} a={[0.06, 1.0, 0.45]} p={[x, 0.5, 0]} c="#7c4a24" />)}
      {Array.from({ length: 7 }).map((_, i) => (
        <group key={i} position={[-1.1 + i * 0.37, 0.93, 0]}>
          <C a={[0.11, 0.08, 0.18, 12]} p={[0, 0.09, 0]} c="#c2410c" />
          <S a={[0.12, 10, 8]} p={[0, 0.26, 0]} c={['#4ade80', '#22c55e', '#86efac', '#16a34a'][i % 4]} />
          {i % 2 === 0 && <S a={[0.04, 8, 6]} p={[0.05, 0.37, 0.03]} c={['#f472b6', '#facc15', '#f87171'][i % 3]} />}
        </group>
      ))}
      {[-0.8, -0.3, 0.4, 0.9].map((x) => <B key={x} a={[0.3, 0.2, 0.3]} p={[x, 0.53, 0]} c="#a16207" />)}
    </group>
  );
}
export function Butterflies() {
  const g = useRef();
  useFrame(() => {
    if (!g.current) return;
    const t = performance.now() / 1000;
    g.current.children.forEach((b, i) => {
      const a = t * 0.6 + i * 2.1;
      b.position.set(Math.cos(a) * 1.6 + Math.sin(a * 1.7) * 0.4, 1.3 + Math.sin(a * 2.2) * 0.4, Math.sin(a) * 1.4);
      b.children[0].rotation.y = Math.sin(t * 14 + i) * 0.9; b.children[1].rotation.y = -Math.sin(t * 14 + i) * 0.9;
      b.rotation.y = -a;
    });
  });
  return (
    <group ref={g}>
      {['#f97316', '#60a5fa', '#f472b6'].map((c) => (
        <group key={c}>
          <mesh position-x={0.06}><planeGeometry args={[0.12, 0.1]} /><meshStandardMaterial color={c} side={2} /></mesh>
          <mesh position-x={-0.06}><planeGeometry args={[0.12, 0.1]} /><meshStandardMaterial color={c} side={2} /></mesh>
        </group>
      ))}
    </group>
  );
}

// ======================= Eğitmen (Ms. Frizzle) =======================
export function PlanetMobile() {
  const g = useRef();
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.25; });
  const planets = [[0.0, 0.0, 0.22, '#fbbf24', 1.4], [0.6, -0.1, 0.07, '#a8a29e'], [0.95, 0.05, 0.1, '#fb923c'], [1.35, -0.05, 0.11, '#3b82f6'], [1.75, 0.08, 0.09, '#ef4444'], [2.2, -0.12, 0.17, '#d6a36c']];
  return (
    <group position-y={2.6}>
      <C a={[0.01, 0.01, 0.6, 4]} p={[0, 0.3, 0]} c="#9ca3af" />
      <group ref={g}>
        {planets.map(([r, y, s, c, glow], i) => {
          const a = i * 1.7;
          return (
            <group key={i} position={[Math.cos(a) * r, y, Math.sin(a) * r]}>
              <mesh castShadow><sphereGeometry args={[s, 16, 12]} />{glow ? Glow(c, glow) : M(c)}</mesh>
              {i === 5 && <mesh rotation-x={1.3}><torusGeometry args={[0.26, 0.02, 4, 28]} />{M('#e7d3b0')}</mesh>}
            </group>
          );
        })}
      </group>
    </group>
  );
}
export function Microscope() {
  return (
    <group>
      <B a={[0.9, 0.06, 0.6]} p={[0, 0.8, 0]} c="#e5e7eb" />
      {[[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]].map(([x, z]) => <C key={`${x}${z}`} a={[0.025, 0.025, 0.8, 6]} p={[x, 0.4, z]} c="#6b7280" />)}
      <group position={[-0.1, 0.83, 0]}>
        <B a={[0.22, 0.04, 0.26]} p={[0, 0.02, 0]} c="#1f2937" />
        <B a={[0.05, 0.35, 0.05]} p={[0, 0.2, -0.08]} c="#1f2937" />
        <C a={[0.035, 0.03, 0.25, 10]} p={[0, 0.36, 0]} r={[0.4, 0, 0]} c="#f8fafc" metalness={0.5} />
        <B a={[0.14, 0.015, 0.14]} p={[0, 0.12, 0.03]} c="#94a3b8" />
      </group>
      {['#22c55e', '#3b82f6', '#f59e0b'].map((c, i) => <C key={c} a={[0.035, 0.035, 0.18, 10]} p={[0.2 + i * 0.09, 0.92, 0.1]} c={c} transparent opacity={0.8} />)}
    </group>
  );
}

// ======================= Terapist (Molly) =======================
export function Fireplace() {
  const fire = useRef();
  useFrame(() => { if (fire.current) { const t = performance.now() / 1000; fire.current.scale.y = 1 + Math.sin(t * 9) * 0.12 + Math.sin(t * 5.3) * 0.08; } });
  return (
    <group position-z={-0.25}>
      <B a={[2.4, 1.3, 0.5]} p={[0, 0.65, 0]} c="#a16207" roughness={0.9} />
      <B a={[2.7, 0.1, 0.62]} p={[0, 1.34, 0.03]} c="#57311d" />
      <B a={[1.3, 0.8, 0.3]} p={[0, 0.45, 0.12]} c="#1c1917" />
      <group ref={fire} position={[0, 0.12, 0.2]}>
        <mesh position-y={0.2}><coneGeometry args={[0.18, 0.45, 10]} />{Glow('#f97316', 2.2)}</mesh>
        <mesh position={[0.16, 0.14, 0]}><coneGeometry args={[0.12, 0.3, 10]} />{Glow('#fbbf24', 2.2)}</mesh>
        <mesh position={[-0.15, 0.13, 0]}><coneGeometry args={[0.11, 0.28, 10]} />{Glow('#fb923c', 2.2)}</mesh>
      </group>
      {[-0.25, 0.25].map((x) => <C key={x} a={[0.06, 0.06, 0.7, 8]} p={[x, 0.1, 0.2]} r={[0, 0.6, Math.PI / 2]} c="#57311d" />)}
      {[-0.9, -0.55, 0.7].map((x, i) => <C key={x} a={[0.07, 0.06, 0.18 + i * 0.05, 12]} p={[x, 1.48 + i * 0.02, 0]} c={['#e11d48', '#0ea5e9', '#eab308'][i]} />)}
    </group>
  );
}
export function KnittingBasket() {
  return (
    <group>
      <C a={[0.32, 0.26, 0.32, 18]} p={[0, 0.16, 0]} c="#b45309" roughness={0.95} />
      {[['#dc2626', -0.1, 0.05], ['#2563eb', 0.12, -0.04], ['#f59e0b', 0, 0.14]].map(([c, x, z]) => <S key={c} a={[0.13, 14, 10]} p={[x, 0.36, z]} c={c} roughness={0.95} />)}
      {[0.06, -0.06].map((x) => <C key={x} a={[0.012, 0.012, 0.6, 6]} p={[x, 0.55, 0]} r={[0, 0, x * 3]} c="#e5e7eb" metalness={0.6} />)}
    </group>
  );
}

// ======================= Kapı güvenliği (Dwight) =======================
export function KeyCabinet() {
  return (
    <group position={[0, 1.5, 0.12]}>
      <B a={[0.9, 1.0, 0.12]} c="#78716c" metalness={0.4} />
      {Array.from({ length: 12 }).map((_, i) => (
        <group key={i} position={[-0.3 + (i % 4) * 0.2, 0.3 - Math.floor(i / 4) * 0.28, 0.08]}>
          <C a={[0.01, 0.01, 0.05, 4]} r={[Math.PI / 2, 0, 0]} c="#111" s={false} />
          <C a={[0.035, 0.035, 0.01, 12]} p={[0, -0.06, 0.02]} r={[Math.PI / 2, 0, 0]} c={['#facc15', '#d4d4d8', '#f87171'][i % 3]} metalness={0.8} s={false} />
        </group>
      ))}
    </group>
  );
}
export function BeetPlanter() {
  return (
    <group>
      <B a={[1.8, 0.35, 0.7]} p={[0, 0.18, 0]} c="#7c4a24" />
      <B a={[1.7, 0.03, 0.6]} p={[0, 0.36, 0]} c="#3f2a1d" s={false} />
      {Array.from({ length: 6 }).map((_, i) => (
        <group key={i} position={[-0.7 + i * 0.28, 0.38, (i % 2) * 0.16 - 0.08]}>
          <S a={[0.08, 10, 8]} p={[0, 0.02, 0]} c="#9f1239" />
          {[-0.4, 0, 0.4].map((a) => <mesh key={a} position={[Math.sin(a) * 0.05, 0.16, 0]} rotation-z={a}><boxGeometry args={[0.08, 0.22, 0.01]} />{M('#15803d')}</mesh>)}
        </group>
      ))}
    </group>
  );
}
export function Lockers({ cells }) {
  const n = cells?.length ?? 3;
  return (
    <group>
      {Array.from({ length: n * 2 }).map((_, i) => (
        <group key={i} position={[(i - (n * 2 - 1) / 2) * 0.5, 0, -0.15]}>
          <B a={[0.48, 1.85, 0.5]} p={[0, 0.93, 0]} c={i % 2 ? '#64748b' : '#475569'} metalness={0.4} roughness={0.45} />
          {[1.6, 1.5, 1.4].map((y) => <B key={y} a={[0.3, 0.02, 0.01]} p={[0, y, 0.255]} c="#1e293b" s={false} />)}
          <B a={[0.04, 0.12, 0.02]} p={[0.17, 1.0, 0.26]} c="#cbd5e1" s={false} />
        </group>
      ))}
    </group>
  );
}

// ======================= Lobi (Pam) =======================
export function MagazineRack() {
  return (
    <group>
      <B a={[0.8, 0.06, 0.4]} p={[0, 0.1, 0]} c="#a77b52" />
      {[0, 1, 2].map((r) => (
        <group key={r} position={[0, 0.3 + r * 0.28, -0.05 + r * 0.04]} rotation-x={-0.25}>
          <B a={[0.8, 0.02, 0.3]} c="#a77b52" />
          {[-0.25, 0.05, 0.3].map((x, i) => <B key={x} a={[0.22, 0.3, 0.01]} p={[x, 0.15, 0.05]} c={['#fde68a', '#bfdbfe', '#fecaca', '#bbf7d0'][(i + r) % 4]} s={false} />)}
        </group>
      ))}
    </group>
  );
}
export function FlowerVase({ lift = 0 }) {
  return (
    <group position-y={lift}>
      <C a={[0.08, 0.11, 0.3, 14]} p={[0, 0.15, 0]} c="#93c5fd" roughness={0.2} />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = i * 1.25;
        return (
          <group key={i} position={[Math.cos(a) * 0.06, 0.3, Math.sin(a) * 0.06]} rotation={[Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3]}>
            <C a={[0.008, 0.008, 0.3, 4]} p={[0, 0.15, 0]} c="#15803d" s={false} />
            <S a={[0.05, 10, 8]} p={[0, 0.32, 0]} c={['#f472b6', '#facc15', '#fb7185', '#ffffff', '#c084fc'][i]} s={false} />
          </group>
        );
      })}
    </group>
  );
}

// ======================= Psikanalist (Freud) =======================
export function PendulumClock() {
  return <group scale={0.85}><TallClock /></group>;
}
export function Figurines() {
  return (
    <group position={[0, 0.82, -0.2]}>
      {[[-0.7, '#a16207', 0.18], [-0.35, '#57534e', 0.24], [0, '#b45309', 0.15], [0.35, '#44403c', 0.22], [0.7, '#78350f', 0.17]].map(([x, c, h], i) => (
        <group key={i} position-x={x}>
          <C a={[0.06, 0.08, 0.04, 10]} p={[0, 0.02, 0]} c="#1c1917" />
          {i % 2 ? <S a={[h * 0.4, 10, 8]} p={[0, 0.04 + h * 0.6, 0]} sc={[0.8, 1.4, 0.8]} c={c} /> : <C a={[h * 0.15, h * 0.3, h, 10]} p={[0, 0.04 + h / 2, 0]} c={c} />}
        </group>
      ))}
    </group>
  );
}

// ======================= Denetim (Lucius) =======================
export function DisplayCase() {
  return (
    <group>
      <B a={[1.8, 0.8, 0.6]} p={[0, 0.4, 0]} c="#1f2937" />
      <mesh position-y={1.15}><boxGeometry args={[1.75, 0.7, 0.55]} /><meshStandardMaterial color="#cfe6f5" transparent opacity={0.22} roughness={0.05} depthWrite={false} /></mesh>
      <mesh position={[-0.5, 0.95, 0]}><torusGeometry args={[0.12, 0.03, 8, 20]} />{M('#9ca3af', { metalness: 0.9, roughness: 0.2 })}</mesh>
      <mesh position={[0, 0.92, 0]} rotation-y={0.5}><boxGeometry args={[0.3, 0.1, 0.18]} />{M('#111827', { metalness: 0.6 })}</mesh>
      <mesh position={[0.5, 1.0, 0]}><octahedronGeometry args={[0.13]} />{Glow('#34d399', 0.8)}</mesh>
      <mesh position={[0, 1.52, 0]}><boxGeometry args={[1.75, 0.03, 0.55]} />{Glow('#e0f2fe', 0.6)}</mesh>
    </group>
  );
}
export function ArchiveBoxes() {
  return (
    <group>
      {[[0, 0.18, 0, 0], [0.02, 0.5, 0.02, 0.06], [-0.01, 0.82, -0.01, -0.04]].map(([x, y, z, r], i) => (
        <group key={i} position={[x, y, z]} rotation-y={r}>
          <B a={[0.7, 0.32, 0.45]} c="#d6c4a3" />
          <B a={[0.3, 0.12, 0.01]} p={[0, 0, 0.23]} c="#ffffff" s={false} />
          <B a={[0.1, 0.04, 0.012]} p={[0, -0.09, 0.23]} c="#1f2937" s={false} />
        </group>
      ))}
    </group>
  );
}

// ======================= Sunucu Odası (Mr. Robot) =======================
export function Aquarium() {
  const fish = useRef();
  useFrame(() => {
    if (!fish.current) return;
    const t = performance.now() / 1000;
    fish.current.children.forEach((f, i) => { const a = t * (0.5 + i * 0.15) + i; f.position.set(Math.sin(a) * 0.45, 1.05 + Math.sin(a * 1.6) * 0.12, Math.cos(a * 0.7) * 0.1); f.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; });
  });
  return (
    <group>
      <B a={[1.3, 0.75, 0.55]} p={[0, 0.38, 0]} c="#111827" />
      <mesh position-y={1.07}><boxGeometry args={[1.25, 0.62, 0.48]} /><meshStandardMaterial color="#0ea5e9" transparent opacity={0.35} roughness={0.05} depthWrite={false} /></mesh>
      <B a={[1.2, 0.06, 0.44]} p={[0, 0.79, 0]} c="#e7d8b8" s={false} />
      {[-0.4, 0.35].map((x) => <B key={x} a={[0.04, 0.35, 0.04]} p={[x, 0.98, -0.1]} c="#16a34a" s={false} />)}
      <group ref={fish}>
        {['#f97316', '#facc15', '#ef4444'].map((c) => <mesh key={c} scale={[1.6, 1, 0.6]}><sphereGeometry args={[0.045, 10, 8]} />{M(c)}</mesh>)}
      </group>
      <mesh position={[0, 1.4, 0]}><boxGeometry args={[1.25, 0.03, 0.48]} />{Glow('#bae6fd', 0.7)}</mesh>
    </group>
  );
}

// ======================= Aydınlanma (Buddha) =======================
export function ZenGarden() {
  const tex = useCanvas(512, 512, (g, W, H) => {
    g.fillStyle = '#e8dcc2'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(160,140,110,0.6)'; g.lineWidth = 3;
    for (let r = 40; r < 400; r += 18) { g.beginPath(); g.arc(150, 170, r, 0, Math.PI * 2); g.stroke(); }
  });
  return (
    <group>
      <B a={[2.0, 0.12, 2.0]} p={[0, 0.06, 0]} c="#57534e" />
      <mesh rotation-x={-Math.PI / 2} position-y={0.125}><planeGeometry args={[1.85, 1.85]} /><meshStandardMaterial map={tex} roughness={1} /></mesh>
      <mesh position={[-0.35, 0.2, -0.3]} scale={[1.3, 0.7, 1]} castShadow><dodecahedronGeometry args={[0.18, 0]} />{M('#6b7280', { flatShading: true })}</mesh>
      <mesh position={[0.45, 0.17, 0.4]} scale={[1, 0.6, 1.2]} castShadow><dodecahedronGeometry args={[0.13, 0]} />{M('#78716c', { flatShading: true })}</mesh>
      <group position={[0.5, 0.12, -0.5]}>
        <C a={[0.1, 0.08, 0.1, 10]} p={[0, 0.05, 0]} c="#1c1917" />
        <C a={[0.03, 0.04, 0.22, 6]} p={[0, 0.2, 0]} r={[0, 0, 0.4]} c="#57311d" />
        <S a={[0.14, 10, 8]} p={[0.07, 0.34, 0]} sc={[1.4, 0.6, 1.2]} c="#15803d" />
      </group>
    </group>
  );
}
export function MeditationCushions() {
  return (
    <group>
      {[[-0.6, 0], [0.6, 0], [0, 0.65]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <C a={[0.28, 0.3, 0.14, 20]} p={[0, 0.07, 0]} c={['#c2410c', '#b45309', '#a16207'][i]} roughness={0.9} />
          <C a={[0.08, 0.08, 0.15, 12]} p={[0, 0.08, 0]} c="#f3e3c3" />
        </group>
      ))}
      <group position={[0, 0, -0.45]}>
        <C a={[0.06, 0.08, 0.08, 10]} p={[0, 0.04, 0]} c="#78350f" />
        <C a={[0.005, 0.005, 0.3, 4]} p={[0, 0.22, 0]} c="#57311d" s={false} />
        <mesh position-y={0.38}><sphereGeometry args={[0.012, 6, 4]} />{Glow('#fb923c', 2)}</mesh>
      </group>
    </group>
  );
}

// ======================= Ar-Ge Garajı (Rick) =======================
export function ChemTable() {
  const bubbles = useRef();
  useFrame(() => {
    if (!bubbles.current) return;
    const t = performance.now() / 1000;
    bubbles.current.children.forEach((b, i) => { b.position.y = 1.05 + ((t * 0.4 + i * 0.27) % 1) * 0.35; });
  });
  return (
    <group>
      <B a={[1.8, 0.07, 0.75]} p={[0, 0.85, 0]} c="#e5e7eb" metalness={0.4} />
      {[[-0.82, -0.3], [0.82, -0.3], [-0.82, 0.3], [0.82, 0.3]].map(([x, z]) => <C key={`${x}${z}`} a={[0.03, 0.03, 0.85, 6]} p={[x, 0.42, z]} c="#6b7280" />)}
      {/* erlenmeyer, beher, deney tüpleri, damıtma */}
      <mesh position={[-0.55, 1.03, 0]} castShadow><coneGeometry args={[0.14, 0.28, 16, 1, true]} /><meshStandardMaterial color="#e0f2fe" transparent opacity={0.45} side={2} /></mesh>
      <mesh position={[-0.55, 0.96, 0]}><coneGeometry args={[0.1, 0.14, 16]} />{Glow('#4ade80', 1.2)}</mesh>
      <C a={[0.025, 0.025, 0.14, 8]} p={[-0.55, 1.22, 0]} c="#e0f2fe" transparent opacity={0.5} />
      <C a={[0.11, 0.11, 0.24, 16]} p={[-0.1, 1.0, 0.1]} c="#e0f2fe" transparent opacity={0.4} />
      <C a={[0.1, 0.1, 0.12, 16]} p={[-0.1, 0.95, 0.1]} c="#a855f7" emissive="#a855f7" emissiveIntensity={0.8} />
      <group position={[0.3, 0.89, -0.2]}>
        <B a={[0.4, 0.04, 0.12]} p={[0, 0.12, 0]} c="#9ca3af" />
        {['#22d3ee', '#facc15', '#f43f5e', '#4ade80'].map((c, i) => <C key={c} a={[0.025, 0.025, 0.22, 8]} p={[-0.14 + i * 0.095, 0.14, 0]} c={c} emissive={c} emissiveIntensity={0.6} transparent opacity={0.85} />)}
      </group>
      <group position={[0.6, 0.89, 0.15]}>
        <C a={[0.06, 0.06, 0.06, 10]} p={[0, 0.03, 0]} c="#1f2937" />
        <mesh position-y={0.08}><sphereGeometry args={[0.03, 8, 6]} />{Glow('#60a5fa', 2)}</mesh>
        <S a={[0.1, 14, 10]} p={[0, 0.22, 0]} c="#e0f2fe" transparent opacity={0.45} />
        <C a={[0.012, 0.012, 0.4, 6]} p={[-0.18, 0.35, 0]} r={[0, 0, 1.0]} c="#e0f2fe" transparent opacity={0.5} />
      </group>
      <group ref={bubbles} position={[-0.1, 0, 0.1]}>
        {[0, 1, 2].map((i) => <mesh key={i} position={[(i - 1) * 0.03, 1.05, 0]}><sphereGeometry args={[0.018, 6, 4]} />{Glow('#e9d5ff', 1)}</mesh>)}
      </group>
    </group>
  );
}
export function OilDrum() {
  return (
    <group>
      <C a={[0.3, 0.3, 0.9, 18]} p={[0, 0.45, 0]} c="#1d4ed8" metalness={0.5} roughness={0.45} />
      {[0.25, 0.65].map((y) => <C key={y} a={[0.31, 0.31, 0.03, 18]} p={[0, y, 0]} c="#1e3a8a" metalness={0.6} />)}
      <mesh position={[0, 0.91, 0]}><circleGeometry args={[0.22, 16]} />{Glow('#4ade80', 0.9)}</mesh>
    </group>
  );
}

// ======================= Portal (Morty) =======================
export function AlienPlant() {
  const g = useRef();
  useFrame(() => { if (g.current) { const t = performance.now() / 1000; g.current.children.forEach((c, i) => { c.rotation.z = Math.sin(t * 1.3 + i) * 0.15; }); } });
  return (
    <group>
      <C a={[0.25, 0.2, 0.4, 16]} p={[0, 0.2, 0]} c="#334155" />
      <group ref={g} position-y={0.4}>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = i * 1.26;
          return (
            <group key={i} rotation-y={a}>
              <mesh position={[0.12, 0.35, 0]} rotation-z={-0.35}><capsuleGeometry args={[0.04, 0.55, 4, 8]} />{M('#22c55e')}</mesh>
              <mesh position={[0.26, 0.68, 0]}><sphereGeometry args={[0.07, 10, 8]} />{Glow(i % 2 ? '#a855f7' : '#22d3ee', 1.4)}</mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}
export function Backpack() {
  return (
    <group rotation-y={0.4}>
      <RoundedBox args={[0.42, 0.5, 0.25]} radius={0.08} position-y={0.25} castShadow>{M('#f59e0b')}</RoundedBox>
      <RoundedBox args={[0.32, 0.2, 0.08]} radius={0.04} position={[0, 0.17, 0.14]} castShadow>{M('#d97706')}</RoundedBox>
    </group>
  );
}

// ======================= Moral (Ted) =======================
export function Dartboard() {
  const tex = useCanvas(256, 256, (g) => {
    for (let k = 10; k > 0; k--) { g.fillStyle = k % 2 ? '#111827' : '#f5f0e1'; g.beginPath(); g.arc(128, 128, k * 12, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#dc2626' : '#16a34a'; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 120, (i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2); g.lineTo(128, 128); g.globalAlpha = 0.5; g.fill(); g.globalAlpha = 1; }
    g.fillStyle = '#dc2626'; g.beginPath(); g.arc(128, 128, 10, 0, Math.PI * 2); g.fill();
  });
  return (
    <group position={[0, 1.6, 0.12]}>
      <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.38, 0.38, 0.05, 32]} />{M('#1f2937')}</mesh>
      <mesh position-z={0.03}><circleGeometry args={[0.34, 32]} /><meshBasicMaterial map={tex} /></mesh>
      {[[0.05, 0.08], [-0.12, -0.03], [0.02, -0.15]].map(([x, y], i) => <C key={i} a={[0.008, 0.004, 0.18, 6]} p={[x, y, 0.1]} r={[Math.PI / 2, 0, 0]} c={['#facc15', '#3b82f6', '#ef4444'][i]} s={false} />)}
    </group>
  );
}
export function Bunting({ w = 9 }) {
  const n = 16;
  return (
    <group position={[0, 2.55, 0.16]}>
      {Array.from({ length: n }).map((_, i) => {
        const x = -w / 2 + (i + 0.5) * (w / n), y = -Math.sin(((i + 0.5) / n) * Math.PI) * 0.25;
        return <mesh key={i} position={[x, y, 0]} rotation-z={Math.PI}><circleGeometry args={[0.16, 3]} /><meshStandardMaterial color={['#ef4444', '#facc15', '#3b82f6', '#22c55e'][i % 4]} side={2} /></mesh>;
      })}
    </group>
  );
}

// ======================= Parti (Randy) =======================
export function SnackTable() {
  return (
    <group>
      <B a={[1.8, 0.06, 0.7]} p={[0, 0.78, 0]} c="#f8fafc" />
      <B a={[1.82, 0.4, 0.72]} p={[0, 0.58, 0]} c="#f472b6" transparent opacity={0.85} />
      {[[-0.82, -0.28], [0.82, -0.28], [-0.82, 0.28], [0.82, 0.28]].map(([x, z]) => <C key={`${x}${z}`} a={[0.025, 0.025, 0.78, 6]} p={[x, 0.39, z]} c="#94a3b8" />)}
      <C a={[0.2, 0.14, 0.18, 18]} p={[-0.5, 0.9, 0]} c="#e0f2fe" transparent opacity={0.6} />
      <C a={[0.18, 0.18, 0.06, 18]} p={[-0.5, 0.92, 0]} c="#f43f5e" />
      <C a={[0.22, 0.18, 0.06, 16]} p={[0.1, 0.84, 0.05]} c="#facc15" />
      {Array.from({ length: 6 }).map((_, i) => <S key={i} a={[0.04, 6, 4]} p={[0.05 + (i % 3) * 0.05, 0.89, (Math.floor(i / 3) - 0.5) * 0.06]} c="#f59e0b" s={false} />)}
      {[0.5, 0.62, 0.74].map((x, i) => <C key={x} a={[0.04, 0.03, 0.12, 10]} p={[x, 0.87, -0.15 + i * 0.12]} c={['#ef4444', '#3b82f6', '#22c55e'][i]} />)}
    </group>
  );
}
export function MicStand() {
  return (
    <group>
      <C a={[0.2, 0.22, 0.04, 16]} p={[0, 0.02, 0]} c="#111" metalness={0.6} />
      <C a={[0.015, 0.015, 1.45, 8]} p={[0, 0.74, 0]} c="#9ca3af" metalness={0.8} />
      <C a={[0.035, 0.025, 0.18, 10]} p={[0, 1.5, 0.05]} r={[0.5, 0, 0]} c="#1f2937" />
      <S a={[0.05, 10, 8]} p={[0, 1.58, 0.1]} c="#6b7280" metalness={0.7} roughness={0.3} />
    </group>
  );
}
export function Confetti({ w = 8, d = 7 }) {
  const ref = useRef();
  const pts = useMemo(() => {
    const r = rnd(77), out = [];
    for (let i = 0; i < 60; i++) out.push([(r() - 0.5) * w, (r() - 0.5) * d, r() * Math.PI, ['#ef4444', '#facc15', '#3b82f6', '#22c55e', '#ec4899', '#a855f7'][i % 6]]);
    return out;
  }, [w, d]);
  return (
    <group ref={ref} position-y={0.008}>
      {pts.map(([x, z, a, c], i) => <mesh key={i} position={[x, 0, z]} rotation={[-Math.PI / 2, 0, a]}><planeGeometry args={[0.07, 0.035]} /><meshBasicMaterial color={c} /></mesh>)}
    </group>
  );
}

// ======================= Yönetici odası halısı / genel küçük eşyalar =======================
export function NightLamp({ color = '#ffd58a' }) {
  const lamps = useOffice((s) => s.sky.lamps);
  return (
    <group>
      <C a={[0.12, 0.16, 0.05, 14]} p={[0, 0.03, 0]} c="#2b2f36" />
      <C a={[0.015, 0.015, 1.4, 6]} p={[0, 0.72, 0]} c="#2b2f36" />
      <mesh position-y={1.45}><coneGeometry args={[0.2, 0.25, 16, 1, true]} /><meshStandardMaterial color="#f5efe4" emissive={color} emissiveIntensity={0.3 + lamps * 1.4} side={2} /></mesh>
    </group>
  );
}
