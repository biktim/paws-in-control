// Arşiv salonu ve kapı nöbet noktası eşyaları.
// Salon: taş duvarlar ve kemerli geçit, tavana kadar raflar, uzun okuma masaları, mum avizeleri.
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useOffice } from './store.js';
import { tr } from './i18n.js';

const STONE = '#7d7468';
const STONE_DARK = '#5b544b';
const WOOD = '#5a3b22';
const WOOD_DARK = '#3e2814';
const BRASS = '#b08d57';
const LEATHER = ['#6e2a1f', '#2f4a3a', '#3b2f5c', '#7a5a2a', '#4a2a1a', '#20364f', '#5c1f2e', '#6b5b3a', '#2a2a2a'];

const rand = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

// Kitap sırası: bir rafın içini doldurur
function useBooks(seed, rows, width, rowH, depth) {
  return useMemo(() => {
    const r = rand(seed);
    const out = [];
    for (let row = 0; row < rows; row++) {
      let bx = -width / 2 + 0.04;
      while (bx < width / 2 - 0.08) {
        const w = 0.05 + r() * 0.07;
        const h = rowH * (0.62 + r() * 0.3);
        if (r() > 0.07) {
          const lean = r() > 0.93 ? (r() - 0.5) * 0.5 : 0;
          out.push({ x: bx + w / 2, y: 0.12 + row * rowH + h / 2, w, h, d: depth * (0.75 + r() * 0.2), c: LEATHER[Math.floor(r() * LEATHER.length)], lean });
        }
        bx += w + 0.008;
      }
    }
    return out;
  }, [seed, rows, width, rowH, depth]);
}

function Books({ books }) {
  const ref = useRef();
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.85 }), []);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    books.forEach((b, i) => {
      m.compose(new THREE.Vector3(b.x, b.y, 0.02), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, b.lean)), new THREE.Vector3(b.w, b.h, b.d));
      ref.current.setMatrixAt(i, m);
      ref.current.setColorAt(i, col.set(b.c));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [books]);
  return <instancedMesh ref={ref} args={[geo, mat, books.length]} castShadow />;
}

// Açık raf gövdesi: arka pano + yan panolar + raflar; kitaplar arkaya yaslı, önden görünür
function ShelfFrame({ H, Wd, D, rows, books, crown = true }) {
  const rowH = (H - 0.3) / rows;
  return (
    <group>
      <mesh position={[0, H / 2, -D / 2 + 0.02]} receiveShadow><boxGeometry args={[Wd, H, 0.04]} /><meshStandardMaterial color="#2a1a0c" roughness={1} /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (Wd / 2 - 0.03), H / 2, 0]} castShadow><boxGeometry args={[0.06, H, D]} /><meshStandardMaterial color={WOOD_DARK} roughness={0.8} /></mesh>
      ))}
      {Array.from({ length: rows + 1 }).map((_, i) => (
        <mesh key={i} position={[0, 0.08 + i * rowH, 0]} receiveShadow><boxGeometry args={[Wd - 0.06, 0.04, D]} /><meshStandardMaterial color={WOOD} roughness={0.7} /></mesh>
      ))}
      {crown && <mesh position={[0, H + 0.08, 0.02]} castShadow><boxGeometry args={[Wd + 0.12, 0.16, D + 0.08]} /><meshStandardMaterial color={WOOD} roughness={0.6} /></mesh>}
      <group position={[0, -0.02, -D / 2 + 0.06 + 0.15]}><Books books={books} /></group>
    </group>
  );
}

// Tavana kadar raf (2 hücre genişliğinde)
export function TallShelf({ cells }) {
  const seed = (cells?.[0]?.[0] ?? 1) * 31 + (cells?.[0]?.[1] ?? 1) * 7 + 3;
  const H = 3.4, Wd = 1.92, D = 0.45, rows = 7;
  const books = useBooks(seed, rows, Wd - 0.14, (H - 0.3) / rows, 0.3);
  return <group position-z={-0.26}><ShelfFrame H={H} Wd={Wd} D={D} rows={rows} books={books} /></group>;
}

// Alçak raf (kamerayı kapatmasın diye alt duvarda)
export function LowShelf({ cells }) {
  const seed = (cells?.[0]?.[0] ?? 2) * 13 + 11;
  const H = 1.05, Wd = 1.92, D = 0.42, rows = 2;
  const books = useBooks(seed, rows, Wd - 0.14, (H - 0.2) / rows, 0.28);
  return <group position-z={-0.26}><ShelfFrame H={H} Wd={Wd} D={D} rows={rows} books={books} crown={false} /></group>;
}

function Candle({ position, scale = 1 }) {
  const flame = useRef();
  const phase = useMemo(() => Math.random() * 10, []);
  useFrame(() => {
    if (!flame.current) return;
    const t = performance.now() / 1000 + phase;
    flame.current.scale.y = 1 + Math.sin(t * 9) * 0.12 + Math.sin(t * 23) * 0.06;
  });
  return (
    <group position={position} scale={scale}>
      <mesh position-y={0.09}><cylinderGeometry args={[0.025, 0.028, 0.18, 10]} /><meshStandardMaterial color="#efe6cf" roughness={0.6} /></mesh>
      <mesh ref={flame} position-y={0.205}><coneGeometry args={[0.018, 0.06, 8]} /><meshBasicMaterial color="#ffcf6b" toneMapped={false} /></mesh>
    </group>
  );
}

// Uzun okuma masası: mumlar ve açık kitaplar
export function ReadingTable({ cells }) {
  const xs = cells.map((c) => c[0]), zs = cells.map((c) => c[1]);
  const len = Math.max(...xs) - Math.min(...xs) + 0.6;
  const dep = Math.max(...zs) - Math.min(...zs) + 0.7;
  const candles = [-len * 0.35, 0, len * 0.35];
  return (
    <group>
      <RoundedBox args={[len, 0.1, dep]} radius={0.03} position-y={0.78} castShadow receiveShadow><meshStandardMaterial color={WOOD} roughness={0.55} /></RoundedBox>
      {[-len / 2 + 0.3, len / 2 - 0.3].map((x) => [-dep / 2 + 0.2, dep / 2 - 0.2].map((z) => (
        <mesh key={`${x}${z}`} position={[x, 0.37, z]} castShadow><boxGeometry args={[0.14, 0.74, 0.14]} /><meshStandardMaterial color={WOOD_DARK} /></mesh>
      )))}
      <mesh position={[0, 0.2, 0]}><boxGeometry args={[len - 0.6, 0.06, 0.08]} /><meshStandardMaterial color={WOOD_DARK} /></mesh>
      {candles.map((x) => (
        <group key={x}>
          <mesh position={[x, 0.86, 0]}><cylinderGeometry args={[0.07, 0.09, 0.05, 12]} /><meshStandardMaterial color={BRASS} metalness={0.7} roughness={0.35} /></mesh>
          <Candle position={[x, 0.88, 0]} />
        </group>
      ))}
      {[-len * 0.18, len * 0.18].map((x, i) => (
        <group key={x} position={[x, 0.84, i ? 0.25 : -0.25]} rotation-y={i ? 0.2 : -0.15}>
          <mesh position={[-0.13, 0, 0]} rotation-z={0.08}><boxGeometry args={[0.26, 0.02, 0.34]} /><meshStandardMaterial color="#efe3c4" /></mesh>
          <mesh position={[0.13, 0, 0]} rotation-z={-0.08}><boxGeometry args={[0.26, 0.02, 0.34]} /><meshStandardMaterial color="#efe3c4" /></mesh>
        </group>
      ))}
      {Array.from({ length: Math.floor(len / 1.1) }).map((_, i) => {
        const x = -len / 2 + 0.6 + i * 1.1;
        return [-1, 1].map((s) => (
          <group key={`${i}${s}`} position={[x, 0, s * (dep / 2 + 0.32)]}>
            <mesh position-y={0.24}><boxGeometry args={[0.42, 0.05, 0.36]} /><meshStandardMaterial color={WOOD} /></mesh>
            <mesh position-y={0.11}><boxGeometry args={[0.32, 0.22, 0.26]} /><meshStandardMaterial color={WOOD_DARK} /></mesh>
          </group>
        ));
      })}
    </group>
  );
}

export function Lectern() {
  return (
    <group>
      <mesh position-y={0.55} castShadow><boxGeometry args={[0.12, 1.1, 0.12]} /><meshStandardMaterial color={WOOD_DARK} /></mesh>
      <mesh position-y={0.04}><boxGeometry args={[0.5, 0.08, 0.5]} /><meshStandardMaterial color={WOOD_DARK} /></mesh>
      <mesh position={[0, 1.15, 0.05]} rotation-x={-0.5} castShadow><boxGeometry args={[0.6, 0.04, 0.45]} /><meshStandardMaterial color={WOOD} /></mesh>
      <mesh position={[0, 1.19, 0.07]} rotation-x={-0.5}><boxGeometry args={[0.5, 0.03, 0.36]} /><meshStandardMaterial color="#efe3c4" /></mesh>
      <mesh position={[0, 1.205, 0.07]} rotation-x={-0.5}><boxGeometry args={[0.01, 0.005, 0.36]} /><meshStandardMaterial color="#8a6a3a" /></mesh>
    </group>
  );
}

export function CandleStand() {
  return (
    <group>
      <mesh position-y={0.04}><cylinderGeometry args={[0.2, 0.24, 0.08, 12]} /><meshStandardMaterial color={BRASS} metalness={0.7} roughness={0.35} /></mesh>
      <mesh position-y={0.75}><cylinderGeometry args={[0.03, 0.04, 1.45, 8]} /><meshStandardMaterial color={BRASS} metalness={0.7} roughness={0.35} /></mesh>
      <mesh position-y={1.48}><cylinderGeometry args={[0.16, 0.08, 0.06, 12]} /><meshStandardMaterial color={BRASS} metalness={0.7} roughness={0.35} /></mesh>
      {[[-0.08, 0], [0.08, 0], [0, 0.08]].map(([x, z], i) => <Candle key={i} position={[x, 1.5, z]} scale={1.2} />)}
    </group>
  );
}

// Mum avizesi: halka + mumlar + sıcak ışık (gece daha güçlü)
export function Chandelier() {
  const lamps = useOffice((s) => s.sky.lamps);
  const light = useRef();
  useFrame(() => {
    if (!light.current) return;
    const t = performance.now() / 1000;
    light.current.intensity = (4 + 9 * lamps) * (0.92 + Math.sin(t * 7) * 0.04 + Math.sin(t * 13) * 0.03);
  });
  const N = 8;
  return (
    <group position-y={3.3}>
      <mesh position-y={0.6}><cylinderGeometry args={[0.012, 0.012, 1.2, 6]} /><meshStandardMaterial color="#2a2a2a" /></mesh>
      <mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.7, 0.035, 8, 40]} /><meshStandardMaterial color={BRASS} metalness={0.75} roughness={0.3} /></mesh>
      <mesh rotation-x={Math.PI / 2} position-y={-0.12}><torusGeometry args={[0.35, 0.025, 8, 30]} /><meshStandardMaterial color={BRASS} metalness={0.75} roughness={0.3} /></mesh>
      {Array.from({ length: N }).map((_, i) => {
        const a = (i / N) * Math.PI * 2;
        return <Candle key={i} position={[Math.cos(a) * 0.7, 0.02, Math.sin(a) * 0.7]} scale={1.3} />;
      })}
      <pointLight ref={light} position-y={-0.3} intensity={6} distance={14} decay={1.5} color="#ffb766" castShadow={false} />
    </group>
  );
}

// Taş kemerli geçit (koridordan salona)
export function ArchGate() {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: STONE, roughness: 0.95 }), []);
  const label = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#e9dcc0'; g.font = '700 96px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(tr('Archive').toUpperCase(), 512, 84);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
  return (
    <group rotation-y={Math.PI / 2}>
      {[-1.45, 1.45].map((x) => (
        <group key={x} position-x={x}>
          <mesh position-y={1.6} material={mat} castShadow><boxGeometry args={[0.6, 3.2, 0.6]} /></mesh>
          <mesh position-y={0.1} material={mat}><boxGeometry args={[0.8, 0.2, 0.8]} /></mesh>
          <mesh position-y={3.25}><boxGeometry args={[0.75, 0.15, 0.75]} /><meshStandardMaterial color={STONE_DARK} /></mesh>
        </group>
      ))}
      <mesh position-y={3.3} rotation-z={0}>
        <torusGeometry args={[1.45, 0.3, 10, 24, Math.PI]} />
        <meshStandardMaterial color={STONE} roughness={0.95} />
      </mesh>
      <mesh position={[0, 5.0, 0]} material={mat}><boxGeometry args={[3.8, 0.5, 0.6]} /></mesh>
      <mesh position={[0, 5.0, 0.31]}><planeGeometry args={[3.4, 0.45]} /><meshBasicMaterial map={label} transparent toneMapped={false} /></mesh>
      <mesh position={[0, 5.0, -0.31]} rotation-y={Math.PI}><planeGeometry args={[3.4, 0.45]} /><meshBasicMaterial map={label} transparent toneMapped={false} /></mesh>
    </group>
  );
}

// Salonun kuzey ve doğu dış duvarlarına yüksek taş duvar + kemerli nişler + mazgallar
export function StoneWalls({ L, x0, x1, z0, z1 }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: STONE, roughness: 0.95 }), []);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2b2621', roughness: 1 }), []);
  const Hh = 4.4;
  const [ax, topZ] = L.toWorld([x0, z0]);
  const [bx, botZ] = L.toWorld([x1, z1]);
  const len = bx - ax;
  const depth = botZ - topZ;
  const niches = Math.floor(len / 3);
  return (
    <group>
      <mesh position={[(ax + bx) / 2, Hh / 2, topZ]} material={mat} castShadow receiveShadow><boxGeometry args={[len + 0.5, Hh, 0.5]} /></mesh>
      <mesh position={[bx, Hh / 2, (topZ + botZ) / 2]} material={mat} castShadow receiveShadow><boxGeometry args={[0.5, Hh, depth + 0.5]} /></mesh>
      {Array.from({ length: niches }).map((_, i) => (
        <group key={i} position={[ax + 1.5 + i * 3, 3.6, topZ + 0.26]}>
          <mesh material={dark}><planeGeometry args={[1.1, 0.9]} /></mesh>
          <mesh position-y={0.45} material={dark}><circleGeometry args={[0.55, 16, 0, Math.PI]} /></mesh>
        </group>
      ))}
      {Array.from({ length: Math.floor(len / 1.5) + 1 }).map((_, i) => (
        <mesh key={`c${i}`} position={[ax + i * 1.5, Hh + 0.15, topZ]} material={mat}><boxGeometry args={[0.7, 0.3, 0.6]} /></mesh>
      ))}
      {Array.from({ length: Math.floor(depth / 1.5) + 1 }).map((_, i) => (
        <mesh key={`d${i}`} position={[bx, Hh + 0.15, topZ + i * 1.5]} material={mat}><boxGeometry args={[0.6, 0.3, 0.7]} /></mesh>
      ))}
    </group>
  );
}

// Arşiv salonunun taş zemini
export function useStoneTexture(w, h) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const r = rand(42);
    g.fillStyle = '#4a443d'; g.fillRect(0, 0, 512, 512);
    const n = 8, s = 512 / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const l = 44 + r() * 14;
      g.fillStyle = `hsl(${30 + r() * 10}, ${8 + r() * 6}%, ${l}%)`;
      g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
      g.globalAlpha = 0.08;
      for (let k = 0; k < 30; k++) { g.fillStyle = r() > 0.5 ? '#000' : '#fff'; g.fillRect(x * s + r() * s, y * s + r() * s, 2 + r() * 5, 2 + r() * 5); }
      g.globalAlpha = 1;
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  tex.repeat.set(w / 4, h / 4);
  return tex;
}

// ---------- Kapı nöbet noktası ----------
export function GuardSign() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#7f1d1d'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#fff'; g.font = '800 64px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`🛡 ${tr('SECURITY')}`, 256, 68);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
  return (
    <group position={[0, 1.95, 0.1]}>
      <mesh><boxGeometry args={[1.3, 0.34, 0.04]} /><meshStandardMaterial color="#2b2f36" /></mesh>
      <mesh position-z={0.025}><planeGeometry args={[1.24, 0.29]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}

// Girişte turnike ve bekçi kulübesi camı
export function Turnstile() {
  const blink = useRef();
  const alert = useOffice((s) => {
    const g = s.team.find((r) => r.post === 'entrance');
    const a = g && s.agents[g.id];
    return !!a && (a.sev === 'moderate' || a.sev === 'major' || a.sev === 'critical');
  });
  useFrame(() => {
    if (!blink.current) return;
    const t = performance.now() / 1000;
    blink.current.emissiveIntensity = alert ? (Math.sin(t * 8) > 0 ? 3 : 0.3) : 1.2;
    blink.current.emissive.set(alert ? '#ff2d3a' : '#4cc38a');
    blink.current.color.set(alert ? '#ff2d3a' : '#4cc38a');
  });
  return (
    <group>
      {[-0.95, 0.95].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <RoundedBox args={[0.5, 0.95, 0.22]} radius={0.04} position-y={0.48} castShadow><meshStandardMaterial color="#9aa0a8" metalness={0.6} roughness={0.35} /></RoundedBox>
          <mesh position={[0, 0.97, 0]}><boxGeometry args={[0.4, 0.02, 0.16]} /><meshStandardMaterial ref={z < 0 ? blink : undefined} color="#4cc38a" emissive="#4cc38a" emissiveIntensity={1.2} /></mesh>
          <mesh position={[0, 0.8, z < 0 ? 0.3 : -0.3]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.015, 0.015, 0.4, 6]} /><meshStandardMaterial color="#c9ced6" metalness={0.8} roughness={0.2} /></mesh>
        </group>
      ))}
    </group>
  );
}

// Boş oda kolileri
export function Boxes() {
  return (
    <group>
      {[[-0.35, 0, 0, 0.6], [0.3, 0, 0.1, 0.5], [-0.2, 0.6, 0.02, 0.45]].map(([x, y, z, s], i) => (
        <group key={i} position={[x, y + s / 2, z]} rotation-y={i * 0.3}>
          <mesh castShadow><boxGeometry args={[s, s, s]} /><meshStandardMaterial color="#c49a6c" roughness={0.9} /></mesh>
          <mesh position-y={s / 2 + 0.001}><boxGeometry args={[s * 0.18, 0.004, s]} /><meshStandardMaterial color="#d9c7a3" /></mesh>
        </group>
      ))}
    </group>
  );
}
