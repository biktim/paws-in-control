// Mandala ofisinin parçaları: yin-yang bahçesi, mandalanın kapıları, kütüphanenin burçları,
// yeni nesil kantin, kriz odası, Batman'in gece odası, Joker'in kaos odası ve kedi köşesi.
// Bilinen karakterlerin kostümü, logosu ya da yüzü çizilmez: odalar yalnızca havasını taşır.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useOffice } from './store.js';
import { yinYang, MASK } from './layout.js';

const M = (color, rest = {}) => <meshStandardMaterial color={color} roughness={0.7} {...rest} />;
const rnd = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const useTex = (w, h, draw, deps = []) => useMemo(() => canvasTex(w, h, draw), deps); // eslint-disable-line
export const ALARM_COLOR = { 1: '#facc15', 2: '#fb923c', 3: '#ef4444' };
const DARK = '#2b2f36', LIGHT = '#efe9dc';

// ---------------- Yin-yang ----------------
export function drawYinYang(g, cx, cy, r, dark = DARK, light = LIGHT) {
  g.fillStyle = light; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = dark; g.beginPath(); g.arc(cx, cy, r, Math.PI / 2, Math.PI * 1.5); g.fill();
  g.beginPath(); g.arc(cx, cy - r / 2, r / 2, 0, Math.PI * 2); g.fill();
  g.fillStyle = light; g.beginPath(); g.arc(cx, cy + r / 2, r / 2, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(cx, cy - r / 2, r / 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = dark; g.beginPath(); g.arc(cx, cy + r / 2, r / 8, 0, Math.PI * 2); g.fill();
}
export function YinYang({ r = 11 }) {
  const tex = useTex(1024, 1024, (g, w) => {
    g.clearRect(0, 0, w, w);
    g.fillStyle = '#c9b98f'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, Math.PI * 2); g.fill();
    drawYinYang(g, w / 2, w / 2, w / 2 - 22);
    // ince taş derzleri
    g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 2;
    for (let k = 1; k < 6; k++) { g.beginPath(); g.arc(w / 2, w / 2, (w / 2 - 22) * k / 6, 0, Math.PI * 2); g.stroke(); }
  }, []);
  const alarm = useOffice((s) => s.alarm?.level ?? 0);
  const ring = useRef();
  useFrame(() => { if (ring.current) ring.current.material.emissiveIntensity = alarm >= 3 ? 0.6 + Math.sin(performance.now() / 180) * 0.5 : 0; });
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02} receiveShadow>
        <circleGeometry args={[r, 96]} /><meshStandardMaterial map={tex} transparent roughness={0.6} />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.025}>
        <ringGeometry args={[r - 0.12, r + 0.12, 96]} /><meshStandardMaterial color="#b48a3c" emissive={ALARM_COLOR[3]} emissiveIntensity={0} metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

// ---------------- Mandalanın dört kapısı ----------------
export function MandalaGate({ out = [0, -1], open }) {
  const rot = Math.atan2(out[0], out[1]);
  return (
    <group rotation-y={rot}>
      <group position-z={1.1}>
        {[-2.6, 2.6].map((x) => (
          <group key={x} position-x={x}>
            <mesh position-y={1.6} castShadow><cylinderGeometry args={[0.32, 0.38, 3.2, 16]} />{M('#d9c9a3', { roughness: 0.8 })}</mesh>
            <mesh position-y={3.3}><cylinderGeometry args={[0.5, 0.36, 0.2, 16]} />{M('#b48a3c', { metalness: 0.5, roughness: 0.35 })}</mesh>
          </group>
        ))}
        <mesh position-y={3.5} castShadow><boxGeometry args={[6.4, 0.3, 1.1]} />{M('#d9c9a3', { roughness: 0.8 })}</mesh>
        <mesh position-y={3.85} castShadow><boxGeometry args={[4.6, 0.4, 0.9]} />{M('#b48a3c', { metalness: 0.5, roughness: 0.35 })}</mesh>
        <mesh position-y={4.25} rotation-y={Math.PI / 4}><coneGeometry args={[0.6, 0.6, 4]} />{M('#b48a3c', { metalness: 0.5, roughness: 0.35 })}</mesh>
        {!open && <mesh position={[0, 1.3, 0.2]}><boxGeometry args={[4.6, 2.6, 0.12]} />{M('#8f7a55', { roughness: 0.9 })}</mesh>}
      </group>
    </group>
  );
}

// ---------------- Kütüphanenin burçları ----------------
export function CastleTop({ L, x0, x1, z0, z1 }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#7d7468', roughness: 0.95 }), []);
  const list = [];
  const step = 1.6;
  const [ax, az] = L.toWorld([x0, z0]);
  const [bx, bz] = L.toWorld([x1, z1]);
  for (let x = ax; x <= bx + 0.01; x += step) { list.push([x, az]); list.push([x, bz]); }
  for (let z = az + step; z < bz - 0.01; z += step) { list.push([ax, z]); list.push([bx, z]); }
  return list.map(([x, z], i) => <mesh key={i} position={[x, 3.42, z]} material={mat} castShadow><boxGeometry args={[0.7, 0.45, 0.6]} /></mesh>);
}

// ---------------- Kantin ----------------
function Stool({ x = 0, z = 0, color = '#14b8a6' }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.72} castShadow><cylinderGeometry args={[0.2, 0.2, 0.07, 18]} />{M(color, { roughness: 0.5 })}</mesh>
      <mesh position-y={0.36}><cylinderGeometry args={[0.03, 0.03, 0.72, 8]} />{M('#2a2e35', { metalness: 0.7, roughness: 0.3 })}</mesh>
      <mesh position-y={0.02}><cylinderGeometry args={[0.18, 0.18, 0.03, 18]} />{M('#2a2e35', { metalness: 0.7, roughness: 0.3 })}</mesh>
    </group>
  );
}
export function IslandCounter({ cells }) {
  const xs = cells.map((c) => c[0]), len = Math.max(...xs) - Math.min(...xs) + 0.9;
  const stools = Array.from({ length: Math.round(len) }, (_, i) => -len / 2 + 0.55 + i);
  const cols = ['#14b8a6', '#f59e0b', '#ec4899', '#6366f1'];
  return (
    <group>
      <RoundedBox args={[len, 0.95, 1.5]} radius={0.06} position-y={0.47} castShadow receiveShadow>{M('#f4f1ec', { roughness: 0.35 })}</RoundedBox>
      <RoundedBox args={[len + 0.2, 0.06, 1.75]} radius={0.02} position-y={0.98}>{M('#d7d2c8', { roughness: 0.15, metalness: 0.1 })}</RoundedBox>
      <mesh position={[0, 0.2, 0.76]}><boxGeometry args={[len - 0.2, 0.04, 0.01]} /><meshStandardMaterial color="#5eead4" emissive="#5eead4" emissiveIntensity={1} /></mesh>
      {stools.map((x, i) => <group key={i}><Stool x={x} z={-1.25} color={cols[i % 4]} /><Stool x={x} z={1.25} color={cols[(i + 2) % 4]} /></group>)}
      {[-len / 3, 0, len / 3].map((x) => <mesh key={x} position={[x, 1.08, 0]}><cylinderGeometry args={[0.12, 0.09, 0.16, 14]} />{M('#9ad0c2')}</mesh>)}
    </group>
  );
}
export function CoffeeBar({ smoothie }) {
  return (
    <group position-z={-0.15}>
      <RoundedBox args={[4.9, 1.0, 0.75]} radius={0.04} position-y={0.5} castShadow>{M(smoothie ? '#fde68a' : '#3b2f2a', { roughness: 0.5 })}</RoundedBox>
      <RoundedBox args={[5.0, 0.06, 0.85]} radius={0.02} position-y={1.03}>{M('#e7e2d8', { roughness: 0.2 })}</RoundedBox>
      {smoothie ? (
        [-1.6, -0.6, 0.4, 1.4].map((x, i) => (
          <group key={x} position={[x, 1.06, 0]}>
            <mesh position-y={0.25}><cylinderGeometry args={[0.16, 0.12, 0.5, 14]} /><meshStandardMaterial color={['#fb7185', '#a3e635', '#fbbf24', '#c084fc'][i]} transparent opacity={0.85} /></mesh>
            <mesh position-y={0.04}><cylinderGeometry args={[0.18, 0.18, 0.08, 14]} />{M('#2a2e35')}</mesh>
          </group>
        ))
      ) : (
        <group position={[-0.8, 1.06, 0]}>
          <RoundedBox args={[0.9, 0.6, 0.55]} radius={0.05} position-y={0.3} castShadow>{M('#c0c4ca', { metalness: 0.8, roughness: 0.25 })}</RoundedBox>
          <mesh position={[0, 0.42, 0.28]}><planeGeometry args={[0.5, 0.12]} /><meshStandardMaterial color="#5eead4" emissive="#5eead4" emissiveIntensity={1} /></mesh>
          {[0.9, 1.3, 1.7].map((x) => <mesh key={x} position={[x, 0.07, 0.1]}><cylinderGeometry args={[0.06, 0.05, 0.14, 12]} />{M('#ffffff')}</mesh>)}
        </group>
      )}
    </group>
  );
}
export function PingPong() {
  return (
    <group>
      <mesh position-y={0.76} castShadow receiveShadow><boxGeometry args={[2.74, 0.05, 1.52]} />{M('#1d4ed8', { roughness: 0.5 })}</mesh>
      <mesh position-y={0.785}><boxGeometry args={[2.74, 0.005, 0.03]} />{M('#ffffff')}</mesh>
      <mesh position={[0, 0.86, 0]}><boxGeometry args={[0.02, 0.15, 1.6]} />{M('#f8fafc', { transparent: true, opacity: 0.8 })}</mesh>
      {[[-1.2, -0.65], [1.2, -0.65], [-1.2, 0.65], [1.2, 0.65]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x, 0.37, z]}><boxGeometry args={[0.06, 0.74, 0.06]} />{M('#1f2937')}</mesh>)}
      <mesh position={[0.5, 0.82, 0.3]}><sphereGeometry args={[0.03, 10, 8]} />{M('#ffffff')}</mesh>
    </group>
  );
}
export function NeonSign({ text = 'HUZUR', color = '#5eead4' }) {
  const tex = useTex(1024, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = '800 170px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 40; g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 6);
    g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.globalAlpha = 0.6; g.fillText(text, w / 2, h / 2 + 6);
  }, [text, color]);
  return <mesh position={[0, 1.7, 0.12]}><planeGeometry args={[3.2, 0.8]} /><meshBasicMaterial map={tex} transparent toneMapped={false} /></mesh>;
}
export function MenuBoard() {
  const tex = useTex(768, 384, (g, w, h) => {
    g.fillStyle = '#111827'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fbbf24'; g.font = '800 54px Inter, system-ui, sans-serif'; g.fillText('KAHVE', 36, 70);
    g.font = '500 34px Inter, system-ui, sans-serif'; g.fillStyle = '#f9fafb';
    ['Espresso', 'Flat white', 'Türk kahvesi', 'Matcha', 'Demli çay'].forEach((t, i) => g.fillText(t, 36, 130 + i * 50));
    g.fillStyle = '#5eead4'; g.fillText('∞ ücretsiz', w - 230, 70);
  }, []);
  return (
    <group position={[0, 1.75, 0.1]}>
      <mesh><boxGeometry args={[2.1, 1.08, 0.05]} />{M('#1f2937')}</mesh>
      <mesh position-z={0.03}><planeGeometry args={[2.0, 1.0]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}
export function PendantLights({ n = 4, len = 7 }) {
  const night = useOffice((s) => s.sky.lamps > 0.5);
  return Array.from({ length: n }, (_, i) => {
    const x = -len / 2 + (len / (n - 1 || 1)) * i;
    return (
      <group key={i} position={[x, 0, 0]}>
        <mesh position-y={2.95}><cylinderGeometry args={[0.01, 0.01, 0.6, 6]} />{M('#111')}</mesh>
        <mesh position-y={2.58}><coneGeometry args={[0.28, 0.32, 20, 1, true]} /><meshStandardMaterial color="#111827" side={THREE.DoubleSide} /></mesh>
        <mesh position-y={2.47}><sphereGeometry args={[0.1, 12, 10]} /><meshStandardMaterial color="#fff7d6" emissive="#ffd98a" emissiveIntensity={night ? 2.2 : 0.8} /></mesh>
      </group>
    );
  });
}
export function CatBowls() {
  return (
    <group>
      {[-0.2, 0.2].map((x, i) => (
        <group key={x} position-x={x}>
          <mesh position-y={0.05}><cylinderGeometry args={[0.14, 0.11, 0.1, 18]} />{M(i ? '#fb7185' : '#60a5fa', { roughness: 0.4 })}</mesh>
          <mesh position-y={0.095}><cylinderGeometry args={[0.11, 0.11, 0.01, 18]} />{M(i ? '#a16207' : '#bae6fd')}</mesh>
        </group>
      ))}
    </group>
  );
}

// ---------------- Kriz odası ----------------
export function CrisisTable() {
  const alarm = useOffice((s) => s.alarm?.level ?? 0);
  const tex = useTex(512, 512, (g, w) => {
    g.fillStyle = '#0b1220'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#38bdf8'; g.globalAlpha = 0.7; g.lineWidth = 3;
    for (let k = 1; k <= 4; k++) { g.beginPath(); g.arc(w / 2, w / 2, k * 55, 0, Math.PI * 2); g.stroke(); }
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + Math.cos(a) * 220, w / 2 + Math.sin(a) * 220); g.stroke(); }
    g.globalAlpha = 1; drawYinYang(g, w / 2, w / 2, 48, '#1e293b', '#e2e8f0');
  }, []);
  return (
    <group>
      <mesh position-y={0.76} castShadow receiveShadow><cylinderGeometry args={[1.45, 1.45, 0.08, 48]} />{M('#1f2937', { roughness: 0.3 })}</mesh>
      <mesh position-y={0.805} rotation-x={-Math.PI / 2}><circleGeometry args={[1.3, 48]} /><meshStandardMaterial map={tex} emissive={alarm ? ALARM_COLOR[alarm] : '#38bdf8'} emissiveIntensity={alarm ? 0.35 : 0.15} emissiveMap={tex} /></mesh>
      <mesh position-y={0.38}><cylinderGeometry args={[0.2, 0.5, 0.76, 16]} />{M('#111827')}</mesh>
    </group>
  );
}
export function Siren() {
  const alarm = useOffice((s) => s.alarm?.level ?? 0);
  const beam = useRef();
  const light = useRef();
  useFrame((_, dt) => {
    if (beam.current) beam.current.rotation.y += dt * (alarm >= 2 ? 6 : 0);
    if (light.current) light.current.intensity = alarm >= 2 ? 18 + Math.sin(performance.now() / 120) * 10 : 0;
  });
  const col = ALARM_COLOR[Math.max(alarm, 2)] ?? ALARM_COLOR[3];
  return (
    <group position-y={2.9}>
      <mesh><cylinderGeometry args={[0.22, 0.26, 0.24, 18]} />{M('#1f2937')}</mesh>
      <group ref={beam}>
        <mesh position-y={-0.2}><sphereGeometry args={[0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={col} emissive={col} emissiveIntensity={alarm >= 2 ? 2.5 : 0.1} transparent opacity={0.9} /></mesh>
        {alarm >= 2 && <mesh position={[0.9, -0.2, 0]} rotation-z={Math.PI / 2}><coneGeometry args={[0.35, 1.6, 16, 1, true]} /><meshBasicMaterial color={col} transparent opacity={0.18} depthWrite={false} side={THREE.DoubleSide} /></mesh>}
      </group>
      <pointLight ref={light} position-y={-0.4} color={col} intensity={0} distance={11} decay={1.5} />
    </group>
  );
}
export function OfficeMap() {
  const tex = useTex(512, 512, (g, w) => {
    g.fillStyle = '#0f172a'; g.fillRect(0, 0, w, w);
    const n = MASK.length, s = 50, o = (w - s * n) / 2;
    MASK.forEach(([a, b], r) => { for (let c = a; c <= b; c++) { const yy = o + r * s, xx = o + c * s; g.fillStyle = yinYang(c * 15 + 10, r * 15 + 10) === 'dark' ? '#334155' : '#94a3b8'; g.fillRect(xx + 4, yy + 4, s - 8, s - 8); } });
    drawYinYang(g, w / 2, w / 2, 70, '#1e293b', '#e2e8f0');
    g.strokeStyle = '#38bdf8'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, w / 2, s * n / 2, 0, Math.PI * 2); g.stroke();
  }, []);
  return (
    <group position={[0, 1.6, 0.1]}>
      <mesh><boxGeometry args={[1.5, 1.5, 0.05]} />{M('#111827')}</mesh>
      <mesh position-z={0.03}><planeGeometry args={[1.4, 1.4]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}

// ---------------- Batman'in gece odası ----------------
export function Skyline() {
  const tex = useTex(768, 384, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#0b1020'); grd.addColorStop(1, '#1e293b');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const r = rnd(9);
    g.fillStyle = '#e2e8f0'; g.beginPath(); g.arc(w * 0.78, h * 0.25, 30, 0, Math.PI * 2); g.fill();
    let x = 0;
    while (x < w) {
      const bw = 30 + r() * 60, bh = 90 + r() * 220;
      g.fillStyle = '#05070d'; g.fillRect(x, h - bh, bw, bh);
      g.fillStyle = '#facc15';
      for (let k = 0; k < bh / 18; k++) if (r() < 0.25) g.fillRect(x + 6 + r() * (bw - 12), h - bh + 8 + k * 18, 5, 7);
      x += bw + 4;
    }
  }, []);
  return (
    <group position={[0, 1.55, 0.1]}>
      <mesh><boxGeometry args={[2.7, 1.4, 0.06]} />{M('#0b0c0f')}</mesh>
      <mesh position-z={0.035}><planeGeometry args={[2.6, 1.3]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}
export function Gargoyle() {
  const stone = '#5f6066';
  return (
    <group>
      <mesh position-y={0.25}><boxGeometry args={[0.7, 0.5, 0.7]} />{M('#47484d', { roughness: 1 })}</mesh>
      <mesh position={[0, 0.85, 0]} castShadow><sphereGeometry args={[0.36, 14, 10]} />{M(stone, { roughness: 1 })}</mesh>
      <mesh position={[0, 1.22, 0.14]} castShadow><sphereGeometry args={[0.22, 12, 10]} />{M(stone, { roughness: 1 })}</mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.32, 1.05, -0.1]} rotation={[0.3, 0, s * 0.9]} castShadow><boxGeometry args={[0.5, 0.06, 0.4]} />{M(stone, { roughness: 1 })}</mesh>)}
      {[-1, 1].map((s) => <mesh key={`h${s}`} position={[s * 0.1, 1.42, 0.1]} rotation-z={s * -0.3}><coneGeometry args={[0.05, 0.18, 6]} />{M(stone)}</mesh>)}
    </group>
  );
}

// ---------------- Joker'in kaos odası ve kedi köşesi ----------------
export function CatTree() {
  return (
    <group>
      <mesh position-y={0.05}><boxGeometry args={[0.8, 0.1, 0.8]} />{M('#c9a77c', { roughness: 1 })}</mesh>
      <mesh position-y={0.8}><cylinderGeometry args={[0.1, 0.1, 1.5, 10]} />{M('#d6c4a0', { roughness: 1 })}</mesh>
      {[0.6, 1.1, 1.55].map((y, i) => <mesh key={y} position={[i % 2 ? 0.15 : -0.15, y, 0]}><cylinderGeometry args={[0.3, 0.3, 0.08, 16]} />{M(['#8e44ad', '#22c55e', '#f59e0b'][i], { roughness: 1 })}</mesh>)}
      <mesh position={[0.2, 1.2, 0.2]}><sphereGeometry args={[0.06, 8, 8]} />{M('#ef4444')}</mesh>
    </group>
  );
}
export function CatBed() {
  return (
    <group>
      <mesh position-y={0.07} rotation-x={-Math.PI / 2}><torusGeometry args={[0.3, 0.09, 10, 20]} />{M('#7c3aed', { roughness: 1 })}</mesh>
      <mesh position-y={0.04} rotation-x={-Math.PI / 2}><circleGeometry args={[0.3, 20]} />{M('#ede9fe', { roughness: 1 })}</mesh>
    </group>
  );
}
export function Balloons() {
  const cols = ['#8e44ad', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4'];
  const ref = useRef();
  useFrame(() => { if (ref.current) ref.current.rotation.y = Math.sin(performance.now() / 1500) * 0.25; });
  return (
    <group ref={ref}>
      {cols.map((c, i) => {
        const a = (i / cols.length) * Math.PI * 2, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3, y = 2.1 + (i % 2) * 0.35;
        return (
          <group key={c}>
            <mesh position={[x, y, z]} scale={[1, 1.2, 1]} castShadow><sphereGeometry args={[0.24, 16, 12]} /><meshStandardMaterial color={c} roughness={0.2} /></mesh>
            <mesh position={[x / 2, y / 2, z / 2]} rotation={[z * 0.3, 0, -x * 0.3]}><cylinderGeometry args={[0.004, 0.004, y, 4]} />{M('#e5e7eb')}</mesh>
          </group>
        );
      })}
      <mesh position-y={0.06}><boxGeometry args={[0.2, 0.12, 0.2]} />{M('#374151')}</mesh>
    </group>
  );
}
export function TiltedFrames() {
  const frames = [[-1.3, 1.6, 0.18, '#22c55e'], [-0.2, 1.9, -0.25, '#f59e0b'], [0.9, 1.5, 0.35, '#8e44ad'], [1.6, 2.05, -0.12, '#06b6d4']];
  return frames.map(([x, y, rz, c], i) => (
    <group key={i} position={[x, y, 0.1]} rotation-z={rz}>
      <mesh><boxGeometry args={[0.7, 0.55, 0.05]} />{M('#1f2937')}</mesh>
      <mesh position-z={0.03}><planeGeometry args={[0.58, 0.43]} />{M(c, { roughness: 0.6 })}</mesh>
    </group>
  ));
}
export function SpiralRug() {
  const tex = useTex(512, 512, (g, w) => {
    g.clearRect(0, 0, w, w);
    const cols = ['#8e44ad', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#f472b6'];
    for (let k = 0; k < 220; k++) {
      const a = k * 0.32, r = 6 + k * 1.1;
      g.fillStyle = cols[k % cols.length];
      g.beginPath(); g.arc(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r, 9 + k * 0.05, 0, Math.PI * 2); g.fill();
    }
  }, []);
  return <mesh rotation-x={-Math.PI / 2} position-y={0.015}><circleGeometry args={[1.8, 48]} /><meshStandardMaterial map={tex} transparent roughness={1} /></mesh>;
}
export function JackBox() {
  const spring = useRef();
  useFrame(() => { if (spring.current) spring.current.position.y = 0.75 + Math.abs(Math.sin(performance.now() / 600)) * 0.25; });
  return (
    <group>
      <mesh position-y={0.25} castShadow><boxGeometry args={[0.5, 0.5, 0.5]} />{M('#8e44ad')}</mesh>
      {[0.12, 0.3, 0.48].map((y) => <mesh key={y} position={[0, y, 0.252]}><planeGeometry args={[0.5, 0.06]} />{M('#22c55e')}</mesh>)}
      <group ref={spring}>
        <mesh><sphereGeometry args={[0.16, 14, 12]} />{M('#f59e0b')}</mesh>
        <mesh position-y={-0.22}><cylinderGeometry args={[0.05, 0.05, 0.3, 8]} />{M('#9ca3af', { metalness: 0.7 })}</mesh>
      </group>
    </group>
  );
}

// Bahçenin yuvarlak çiti: dört kapısı olan bir halka
export function HedgeRing({ r = 15.9, gap = 2.6 }) {
  const g = Math.asin(gap / r);
  const arcs = [0, 1, 2, 3].map((k) => ({ start: k * Math.PI / 2 + g, len: Math.PI / 2 - 2 * g }));
  return (
    <group position-y={0.42} scale={[1, 1.9, 1]}>
      {arcs.map((a, i) => (
        <mesh key={i} rotation={[Math.PI / 2, 0, a.start]} castShadow receiveShadow>
          <torusGeometry args={[r, 0.46, 8, 72, a.len]} />{M('#2f6b34', { roughness: 0.95 })}
        </mesh>
      ))}
    </group>
  );
}

// ---------------- Makam Odası ----------------
// Türk bayrağı (oranlar Bayrak Kanunu'na yakın: boy 1.5G; hilal ve yıldız ölçüleri G'ye göre)
function drawTurkishFlag(g, w, h) {
  const G = h;
  g.fillStyle = '#e30a17'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0.5 * G, G / 2, 0.25 * G, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e30a17'; g.beginPath(); g.arc(0.5625 * G, G / 2, 0.2 * G, 0, Math.PI * 2); g.fill();
  const sx = 0.8208 * G, sy = G / 2, R = 0.125 * G, r = R * 0.382;
  g.fillStyle = '#ffffff'; g.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = Math.PI + (k * Math.PI) / 5, rr = k % 2 ? r : R;
    g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}
export function FlagStand() {
  const tex = useTex(300, 200, drawTurkishFlag, []);
  const geo = useMemo(() => {
    const gg = new THREE.PlaneGeometry(1.05, 0.7, 16, 4);
    const pos = gg.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + 0.525; pos.setZ(i, Math.sin(x * 5.5) * 0.04 * x); pos.setY(i, pos.getY(i) - x * x * 0.12); }
    gg.computeVertexNormals();
    return gg;
  }, []);
  return (
    <group>
      <mesh position-y={0.04}><cylinderGeometry args={[0.18, 0.22, 0.08, 18]} />{M('#2b2f36', { metalness: 0.4 })}</mesh>
      <mesh position-y={1.2}><cylinderGeometry args={[0.022, 0.022, 2.4, 10]} />{M('#d4af37', { metalness: 0.8, roughness: 0.3 })}</mesh>
      <mesh position-y={2.43}><sphereGeometry args={[0.05, 12, 10]} />{M('#d4af37', { metalness: 0.8, roughness: 0.3 })}</mesh>
      <mesh geometry={geo} position={[0.55, 2.0, 0]} castShadow><meshStandardMaterial map={tex} side={THREE.DoubleSide} roughness={0.8} /></mesh>
    </group>
  );
}
// Desenli halı (genel bir kilim deseni)
export function Rug({ w = 5, d = 3, colors = ['#7f1d1d', '#e7d8b8', '#1e3a5f'] }) {
  const [a, b, c] = colors;
  const tex = useTex(512, Math.round(512 * d / w), (g, W, H) => {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    g.strokeStyle = b; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, H - 28);
    g.strokeStyle = c; g.lineWidth = 5; g.strokeRect(30, 30, W - 60, H - 60);
    g.fillStyle = b;
    for (let x = 40; x < W - 40; x += 22) { g.fillRect(x, 22, 8, 8); g.fillRect(x, H - 30, 8, 8); }
    g.save(); g.translate(W / 2, H / 2);
    for (let k = 4; k >= 1; k--) { g.fillStyle = k % 2 ? b : c; g.beginPath(); g.moveTo(-k * 28, 0); g.lineTo(0, -k * 16); g.lineTo(k * 28, 0); g.lineTo(0, k * 16); g.closePath(); g.fill(); }
    g.restore();
  }, [w, d, a, b, c]);
  return <mesh position-y={0.015} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={tex} roughness={1} /></mesh>;
}

// ---------------- Divan Odası ----------------
export function Divan() {
  const throwTex = useTex(256, 128, (g, W, H) => {
    g.fillStyle = '#6b2d2d'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 16) { g.fillStyle = (y / 16) % 2 ? '#d6b98c' : '#1e3a5f'; g.fillRect(0, y + 5, W, 5); }
    g.fillStyle = '#d6b98c';
    for (let x = 8; x < W; x += 32) for (let y = 8; y < H; y += 32) { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.fill(); }
  }, []);
  return (
    <group>
      <RoundedBox args={[2.7, 0.32, 0.85]} radius={0.06} position-y={0.24} castShadow receiveShadow>{M('#5b3a29', { roughness: 0.6 })}</RoundedBox>
      <mesh position={[0, 0.43, 0]} castShadow><boxGeometry args={[2.6, 0.1, 0.8]} /><meshStandardMaterial map={throwTex} roughness={1} /></mesh>
      <group position={[-1.12, 0.55, 0]} rotation-z={0.55}>
        <RoundedBox args={[0.7, 0.18, 0.8]} radius={0.06} castShadow>{M('#7a4a33', { roughness: 0.9 })}</RoundedBox>
      </group>
      <RoundedBox args={[0.42, 0.14, 0.55]} radius={0.06} position={[-0.95, 0.78, 0]} rotation-z={0.5} castShadow>{M('#e9dcc6', { roughness: 1 })}</RoundedBox>
      {[-1.25, 1.25].map((x) => [-0.35, 0.35].map((z) => <mesh key={`${x}${z}`} position={[x, 0.05, z]}><cylinderGeometry args={[0.04, 0.03, 0.1, 8]} />{M('#2b1d14')}</mesh>))}
    </group>
  );
}

// ---------------- Max ile Duke ----------------
export function DogBed() {
  return (
    <group scale={[1.15, 1, 1]} position-z={-0.08}>
      <mesh position-y={0.08} rotation-x={-Math.PI / 2}><torusGeometry args={[0.3, 0.09, 10, 22]} />{M('#8b5e3c', { roughness: 1 })}</mesh>
      <mesh position-y={0.05} rotation-x={-Math.PI / 2}><circleGeometry args={[0.3, 22]} />{M('#e8dcc8', { roughness: 1 })}</mesh>
    </group>
  );
}
export function DogBowl() {
  return (
    <group>
      {[-0.17, 0.17].map((x, i) => (
        <group key={x} position-x={x}>
          <mesh position-y={0.05}><cylinderGeometry args={[0.13, 0.1, 0.1, 18]} />{M('#c0c4ca', { metalness: 0.8, roughness: 0.25 })}</mesh>
          <mesh position-y={0.092}><cylinderGeometry args={[0.105, 0.105, 0.01, 18]} />{M(i ? '#93c5fd' : '#a16207')}</mesh>
        </group>
      ))}
    </group>
  );
}

// ================= v3.2: güvenlik ve yeni odalar =================
// Denetim (Lucius Fox): zincirli kayıt panosu — her satır bir öncekinin özetine bağlı
export function LedgerWall() {
  const tex = useTex(768, 384, (g, w, h) => {
    g.fillStyle = '#071a1c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5eead4'; g.font = '800 34px ui-monospace, monospace'; g.fillText('DENETİM ZİNCİRİ', 28, 50);
    const r = rnd(7);
    for (let i = 0; i < 7; i++) {
      const y = 92 + i * 40, hash = Array.from({ length: 12 }, () => '0123456789abcdef'[Math.floor(r() * 16)]).join('');
      g.fillStyle = i === 6 ? '#fde68a' : '#99f6e4'; g.font = '500 22px ui-monospace, monospace';
      g.fillText(`${String(9 + i).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}  ✓  ⟐${hash}`, 40, y);
      if (i) { g.strokeStyle = 'rgba(94,234,212,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(24, y - 48); g.lineTo(24, y - 10); g.stroke(); }
    }
  }, []);
  return (
    <group position={[0, 1.15, 0.14]}>
      <mesh><boxGeometry args={[2.6, 1.3, 0.05]} />{M('#0b1416', { metalness: 0.5 })}</mesh>
      <mesh position-z={0.03}><planeGeometry args={[2.5, 1.22]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}
export function ChainHolo() {
  const g = useRef();
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.5; });
  return (
    <group>
      <mesh position-y={0.25}><cylinderGeometry args={[0.32, 0.38, 0.5, 20]} />{M('#1f2937', { metalness: 0.6, roughness: 0.3 })}</mesh>
      <mesh position-y={0.51}><cylinderGeometry args={[0.3, 0.3, 0.02, 24]} /><meshBasicMaterial color="#5eead4" toneMapped={false} /></mesh>
      <group ref={g} position-y={1.05}>
        {Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <group key={i}>
              <mesh position={[Math.cos(a) * 0.32, Math.sin(i) * 0.06, Math.sin(a) * 0.32]} rotation-y={-a}><boxGeometry args={[0.13, 0.13, 0.13]} /><meshStandardMaterial color="#5eead4" emissive="#14b8a6" emissiveIntensity={0.9} transparent opacity={0.85} /></mesh>
            </group>
          );
        })}
        <mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.32, 0.012, 6, 40]} /><meshBasicMaterial color="#99f6e4" toneMapped={false} /></mesh>
      </group>
    </group>
  );
}
// Sunucu Odası (Mr. Robot): bütünlük panosu
export function IntegrityBoard() {
  const tex = useTex(256, 384, (g, w, h) => {
    g.fillStyle = '#04120a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4ade80'; g.font = '800 26px ui-monospace, monospace'; g.fillText('BÜTÜNLÜK', 22, 40);
    g.font = '500 20px ui-monospace, monospace';
    ['agents/*.md', 'CLAUDE.md', 'ANAYASA.md', 'kapi.mjs', 'hooks.json', 'denetim ⟐'].forEach((t, i) => { g.fillStyle = '#86efac'; g.fillText(`✓ ${t}`, 18, 90 + i * 44); });
  }, []);
  return (
    <group>
      <mesh position-y={0.55}><boxGeometry args={[0.06, 1.1, 0.06]} />{M('#111')}</mesh>
      <mesh position={[0, 1.25, 0]} rotation-y={-Math.PI / 2}><boxGeometry args={[0.7, 1.0, 0.04]} />{M('#0b0f0c')}</mesh>
      <mesh position={[-0.025, 1.25, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[0.64, 0.94]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}
// Aydınlanma Odası (Buddha): lotus havuzu ve kâğıt fenerler
export function LotusPond() {
  const pads = useMemo(() => { const r = rnd(11); return Array.from({ length: 7 }, () => [(r() - 0.5) * 2.2, (r() - 0.5) * 1.3, r()]); }, []);
  return (
    <group>
      <mesh position-y={0.06} scale={[1.55, 1, 1]}><cylinderGeometry args={[0.95, 1.0, 0.12, 36]} />{M('#d6cfc2', { roughness: 0.9 })}</mesh>
      <mesh position-y={0.125} rotation-x={-Math.PI / 2} scale={[1.55, 1, 1]}><circleGeometry args={[0.88, 36]} /><meshStandardMaterial color="#5fa7b8" roughness={0.1} metalness={0.2} /></mesh>
      {pads.map(([x, z, k], i) => (
        <group key={i} position={[x, 0.14, z]}>
          <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[0.13, 14, 0.4, Math.PI * 1.85]} />{M('#4d8b45')}</mesh>
          {k > 0.45 && [0, 1, 2, 3, 4].map((p) => <mesh key={p} position-y={0.05} rotation={[0.5, (p / 5) * Math.PI * 2, 0]}><coneGeometry args={[0.04, 0.12, 5]} />{M(p % 2 ? '#f9a8d4' : '#fbcfe8')}</mesh>)}
        </group>
      ))}
    </group>
  );
}
export function Lanterns() {
  const night = useOffice((s) => s.night);
  return (
    <group>
      {[[-2.5, -1.5], [0, 0.5], [2.5, -1]].map(([x, z], i) => (
        <group key={i} position={[x, 2.15 - (i % 2) * 0.15, z]}>
          <mesh position-y={0.4}><cylinderGeometry args={[0.006, 0.006, 0.8, 4]} />{M('#444')}</mesh>
          <mesh scale={[1, 1.2, 1]}><sphereGeometry args={[0.2, 16, 12]} /><meshStandardMaterial color="#fde7b0" emissive="#f59e0b" emissiveIntensity={night ? 1.4 : 0.5} transparent opacity={0.92} /></mesh>
        </group>
      ))}
      {night && <pointLight position={[0, 1.8, 0]} intensity={6} distance={7} color="#ffc56b" />}
    </group>
  );
}
// Ar-Ge Garajı (Rick) ve Portal (Morty)
export function Workbench() {
  return (
    <group>
      <RoundedBox args={[2.8, 0.08, 0.75]} radius={0.02} position-y={0.86} castShadow>{M('#8a6a45', { roughness: 0.8 })}</RoundedBox>
      {[-1.3, 1.3].map((x) => [-0.3, 0.3].map((z) => <mesh key={`${x}${z}`} position={[x, 0.42, z]}><boxGeometry args={[0.06, 0.84, 0.06]} />{M('#4b5563', { metalness: 0.6 })}</mesh>))}
      <mesh position={[0, 0.25, 0]}><boxGeometry args={[2.6, 0.04, 0.6]} />{M('#6b5034')}</mesh>
      <mesh position={[-0.9, 0.97, 0.05]}><boxGeometry args={[0.22, 0.14, 0.16]} />{M('#64748b', { metalness: 0.7 })}</mesh>
      <mesh position={[0.2, 0.93, 0.1]} rotation-z={0.3}><cylinderGeometry args={[0.02, 0.02, 0.3, 8]} />{M('#ef4444')}</mesh>
      <mesh position={[0.7, 0.98, -0.05]}><boxGeometry args={[0.3, 0.16, 0.22]} /><meshStandardMaterial color="#334155" emissive="#7c3aed" emissiveIntensity={0.25} /></mesh>
      <mesh position={[0.7, 1.08, -0.05]}><sphereGeometry args={[0.05, 10, 8]} /><meshBasicMaterial color="#a78bfa" toneMapped={false} /></mesh>
    </group>
  );
}
export function Pegboard() {
  const tex = useTex(512, 256, (g, w, h) => {
    g.fillStyle = '#c8a77a'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 12; y < h; y += 22) for (let x = 12; x < w; x += 22) { g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); }
    g.fillStyle = '#334155'; g.strokeStyle = '#334155'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(60, 40); g.lineTo(60, 190); g.stroke(); g.fillRect(40, 30, 40, 24);
    g.beginPath(); g.moveTo(150, 50); g.lineTo(190, 200); g.stroke(); g.beginPath(); g.arc(150, 46, 16, 0, 7); g.stroke();
    g.fillStyle = '#ef4444'; g.fillRect(250, 60, 30, 110); g.fillStyle = '#111'; g.fillRect(256, 170, 18, 40);
    g.strokeStyle = '#64748b'; g.beginPath(); g.moveTo(340, 50); g.lineTo(420, 190); g.moveTo(420, 50); g.lineTo(340, 190); g.stroke();
  }, []);
  return (
    <group position={[0, 1.2, 0.12]}>
      <mesh><boxGeometry args={[2.2, 1.1, 0.04]} />{M('#9b7b52')}</mesh>
      <mesh position-z={0.025}><planeGeometry args={[2.12, 1.04]} /><meshStandardMaterial map={tex} roughness={0.9} /></mesh>
    </group>
  );
}
export function ToolChest() {
  return (
    <group>
      <RoundedBox args={[0.7, 0.9, 0.45]} radius={0.03} position-y={0.5} castShadow>{M('#dc2626', { metalness: 0.4, roughness: 0.4 })}</RoundedBox>
      {[0.25, 0.45, 0.65, 0.85].map((y) => <mesh key={y} position={[0, y, 0.23]}><boxGeometry args={[0.5, 0.025, 0.02]} />{M('#d1d5db', { metalness: 0.8 })}</mesh>)}
      {[-0.28, 0.28].map((x) => <mesh key={x} position={[x, 0.04, 0.15]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.04, 0.04, 0.04, 10]} />{M('#111')}</mesh>)}
    </group>
  );
}
export function PortalRing() {
  const disc = useRef();
  const tex = useTex(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
    grad.addColorStop(0, '#e0e7ff'); grad.addColorStop(0.35, '#818cf8'); grad.addColorStop(0.7, '#6d28d9'); grad.addColorStop(1, 'rgba(76,29,149,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 5;
    for (let k = 0; k < 5; k++) { g.beginPath(); for (let t = 0; t < 7; t += 0.08) { const r = 6 + t * 16; g.lineTo(w / 2 + Math.cos(t + k * 1.25) * r, h / 2 + Math.sin(t + k * 1.25) * r); } g.stroke(); }
  }, []);
  useFrame((_, dt) => { if (disc.current) disc.current.rotation.z -= dt * 1.6; });
  return (
    <group rotation-y={-Math.PI / 4}>
      <mesh position-y={1.0}><torusGeometry args={[0.85, 0.08, 10, 40]} />{M('#4c1d95', { metalness: 0.6, roughness: 0.3, emissive: '#6d28d9', emissiveIntensity: 0.6 })}</mesh>
      <mesh ref={disc} position-y={1.0}><circleGeometry args={[0.82, 40]} /><meshBasicMaterial map={tex} transparent side={THREE.DoubleSide} toneMapped={false} depthWrite={false} /></mesh>
      <mesh position-y={0.06}><cylinderGeometry args={[0.55, 0.65, 0.12, 24]} />{M('#312e81', { metalness: 0.5 })}</mesh>
      <pointLight position={[0, 1, 0.4]} intensity={4} distance={5} color="#8b5cf6" />
    </group>
  );
}
// Moral (Ted Lasso): küçük kale ve top
export function MiniGoal() {
  return (
    <group rotation-y={Math.PI / 2}>
      {[-0.85, 0.85].map((x) => <mesh key={x} position={[x, 0.45, 0]}><cylinderGeometry args={[0.035, 0.035, 0.9, 8]} />{M('#f8fafc')}</mesh>)}
      <mesh position={[0, 0.9, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.035, 0.035, 1.74, 8]} />{M('#f8fafc')}</mesh>
      <mesh position={[0, 0.45, -0.25]} rotation-x={0.5}><planeGeometry args={[1.7, 1.0, 8, 6]} /><meshStandardMaterial color="#e2e8f0" wireframe /></mesh>
    </group>
  );
}
export function SoccerBall() {
  const tex = useTex(256, 128, (g, w, h) => {
    g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h); g.fillStyle = '#111827';
    for (let y = 16; y < h; y += 48) for (let x = (y / 48) % 2 ? 40 : 8; x < w; x += 64) { g.beginPath(); for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13); } g.fill(); }
  }, []);
  return <mesh position-y={0.12} castShadow><sphereGeometry args={[0.12, 20, 14]} /><meshStandardMaterial map={tex} roughness={0.5} /></mesh>;
}
// Parti (Randy Marsh): disko topu, hoparlör, DJ masası
export function DiscoBall() {
  const g = useRef();
  const night = useOffice((s) => s.night);
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.8; });
  return (
    <group position-y={2.3}>
      <mesh position-y={0.35}><cylinderGeometry args={[0.006, 0.006, 0.5, 4]} />{M('#555')}</mesh>
      <mesh ref={g}><icosahedronGeometry args={[0.26, 1]} /><meshStandardMaterial color="#e5e7eb" metalness={1} roughness={0.15} flatShading emissive="#a855f7" emissiveIntensity={night ? 0.5 : 0.15} /></mesh>
      {night && <pointLight intensity={5} distance={6} color="#f472b6" />}
    </group>
  );
}
export function Speaker() {
  return (
    <group>
      <RoundedBox args={[0.55, 1.0, 0.45]} radius={0.03} position-y={0.5} castShadow>{M('#111827', { roughness: 0.5 })}</RoundedBox>
      {[0.72, 0.36].map((y, i) => <mesh key={y} position={[0, y, 0.23]} rotation-x={Math.PI / 2}><cylinderGeometry args={[i ? 0.17 : 0.09, i ? 0.17 : 0.09, 0.02, 20]} />{M('#374151', { metalness: 0.4 })}</mesh>)}
    </group>
  );
}
export function DJBooth() {
  const night = useOffice((s) => s.night);
  return (
    <group>
      <RoundedBox args={[1.9, 0.9, 0.6]} radius={0.03} position-y={0.45} castShadow>{M('#1f2937')}</RoundedBox>
      <mesh position={[0, 0.5, 0.31]}><planeGeometry args={[1.7, 0.5]} /><meshStandardMaterial color="#db2777" emissive="#db2777" emissiveIntensity={night ? 1.2 : 0.4} /></mesh>
      {[-0.5, 0.5].map((x) => <mesh key={x} position={[x, 0.92, 0]}><cylinderGeometry args={[0.22, 0.22, 0.03, 24]} />{M('#0b0b0c', { roughness: 0.3 })}</mesh>)}
      <mesh position={[0, 0.93, 0.05]}><boxGeometry args={[0.32, 0.04, 0.22]} />{M('#374151')}</mesh>
    </group>
  );
}
// Balkon: pergola (kapalı alan), şezlong ve ışık zinciri (açık alan)
export function Pergola({ w = 10, d = 5 }) {
  const beams = Math.floor(w / 0.6);
  return (
    <group>
      {[[-w / 2 + 0.2, -d / 2 + 0.2], [w / 2 - 0.2, -d / 2 + 0.2], [-w / 2 + 0.2, d / 2 - 0.2], [w / 2 - 0.2, d / 2 - 0.2]].map(([x, z], i) => (
        <mesh key={i} position={[x, 1.25, z]} castShadow><boxGeometry args={[0.14, 2.5, 0.14]} />{M('#7c5a3a')}</mesh>
      ))}
      {[-d / 2 + 0.2, d / 2 - 0.2].map((z) => <mesh key={z} position={[0, 2.5, z]}><boxGeometry args={[w, 0.12, 0.14]} />{M('#7c5a3a')}</mesh>)}
      {Array.from({ length: beams }, (_, i) => <mesh key={i} position={[-w / 2 + 0.3 + i * 0.6, 2.58, 0]} castShadow><boxGeometry args={[0.08, 0.06, d]} />{M('#8b6a48')}</mesh>)}
      <mesh position-y={2.63}><boxGeometry args={[w, 0.02, d]} /><meshStandardMaterial color="#cfe8ff" transparent opacity={0.18} depthWrite={false} /></mesh>
    </group>
  );
}
export function Lounger() {
  return (
    <group rotation-y={Math.PI / 2}>
      <RoundedBox args={[1.5, 0.08, 0.6]} radius={0.03} position={[0.1, 0.35, 0]} castShadow>{M('#f1f5f9')}</RoundedBox>
      <RoundedBox args={[0.55, 0.08, 0.6]} radius={0.03} position={[-0.75, 0.55, 0]} rotation-z={-0.6} castShadow>{M('#f1f5f9')}</RoundedBox>
      <mesh position={[0.1, 0.18, 0]}><boxGeometry args={[1.4, 0.04, 0.5]} />{M('#a16207')}</mesh>
      {[-0.55, 0.75].map((x) => [-0.25, 0.25].map((z) => <mesh key={`${x}${z}`} position={[x, 0.15, z]}><boxGeometry args={[0.05, 0.3, 0.05]} />{M('#a16207')}</mesh>))}
    </group>
  );
}
export function StringLights({ w = 10 }) {
  const night = useOffice((s) => s.night);
  const n = 14;
  return (
    <group>
      {[-w / 2 + 0.2, w / 2 - 0.2].map((x) => <mesh key={x} position={[x, 1.2, 0]}><cylinderGeometry args={[0.03, 0.03, 2.4, 6]} />{M('#374151')}</mesh>)}
      {Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1), x = -w / 2 + 0.2 + t * (w - 0.4), y = 2.35 - Math.sin(t * Math.PI) * 0.45;
        return <mesh key={i} position={[x, y, 0]}><sphereGeometry args={[0.05, 8, 6]} /><meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={night ? 2 : 0.4} /></mesh>;
      })}
    </group>
  );
}
