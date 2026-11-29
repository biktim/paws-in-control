// A person in the office (agents and the boss share it). Stylised, big-head proportions so faces
// still read from the overview camera. pose.current = { mode, moving, run } is updated by the parent.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { crewFor } from './crew.js';

export const lookFor = (id) => crewFor(id);

const HEAD_Y = 0.72;
// torso silhouette: hips → waist → chest → shoulders
const PROFILE = [[0, -0.09], [0.165, -0.088], [0.182, -0.04], [0.176, 0.06], [0.19, 0.18], [0.215, 0.3], [0.212, 0.37], [0.18, 0.425], [0.1, 0.46], [0, 0.465]];
const TORSO = new THREE.LatheGeometry(PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 40);

// ---------- Kıyafet katmanı (v3.3): karaktere esinlenen ama kostüm olmayan, genel giysiler ----------
// Ön yüz +z. Ceket/hırka/önlük önü açık: phi 0 (+z) çevresinde OPEN kadar boşluk bırakılır.
const OPEN = 0.34;
const V2 = (pts, dr = 0) => pts.map(([r, y]) => new THREE.Vector2(r + dr, y));
const JACKET = new THREE.LatheGeometry(V2(PROFILE.slice(1, -1), 0.014), 40, OPEN, Math.PI * 2 - OPEN * 2);
const CLOSED_TOP = new THREE.LatheGeometry(V2(PROFILE.slice(1, -1), 0.014), 40);
const VEST = new THREE.LatheGeometry(V2([[0.165, -0.075], [0.182, -0.03], [0.176, 0.06], [0.19, 0.18], [0.215, 0.3], [0.205, 0.36]], 0.012), 40, OPEN * 0.85, Math.PI * 2 - OPEN * 1.7);
const tail = (r0, r1, h, open) => {
  const g = open ? new THREE.CylinderGeometry(r0, r1, h, 32, 1, true, OPEN, Math.PI * 2 - OPEN * 2) : new THREE.CylinderGeometry(r0, r1, h, 32, 1, true);
  g.translate(0, -h / 2, 0); return g;
};
const COAT_TAIL = tail(0.188, 0.245, 0.46, true);
const LONG_COAT = tail(0.188, 0.26, 0.6, true);
const ROBE = tail(0.186, 0.3, 0.66, false);
const DRESS = tail(0.184, 0.29, 0.4, false);
const SMOCK = tail(0.186, 0.24, 0.26, false);

const LONG_SLEEVE = new Set(['suit', 'blazer', 'jacket', 'tweed', 'cardigan', 'hoodie', 'labcoat', 'coat', 'turtleneck', 'coach', 'patchwork', 'smock', 'vest']);
const OPEN_JACKET = new Set(['suit', 'blazer', 'jacket', 'tweed', 'cardigan', 'labcoat', 'coat']);

const patternCache = new Map();
function pattern(kind, base) {
  const k = `${kind}|${base}`;
  if (patternCache.has(k)) return patternCache.get(k);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  let seed = 11; const r = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  if (kind === 'flowers') {
    for (let i = 0; i < 14; i++) {
      const x = r() * 128, y = r() * 128, col = ['#fde047', '#f0fdf4', '#22c55e', '#f43f5e'][i % 4];
      for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2; g.fillStyle = col; g.beginPath(); g.arc(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 5, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#7c2d12'; g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === 'planets') {
    for (let i = 0; i < 16; i++) {
      const x = r() * 128, y = r() * 128, rr = 3 + r() * 7;
      g.fillStyle = ['#fde047', '#fb923c', '#60a5fa', '#f472b6', '#a3e635'][i % 5]; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
      if (i % 3 === 0) { g.strokeStyle = '#fef3c7'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, rr * 1.8, rr * 0.5, -0.4, 0, Math.PI * 2); g.stroke(); }
    }
    for (let i = 0; i < 30; i++) { g.fillStyle = '#fffbeb'; g.fillRect(r() * 128, r() * 128, 1.5, 1.5); }
  } else if (kind === 'patch') {
    const cols = ['#7c3aed', '#16a34a', '#f59e0b', '#dc2626', '#0ea5e9', '#f472b6'];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = cols[(x * 3 + y * 5) % cols.length]; g.fillRect(x * 32, y * 32, 32, 32); }
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.setLineDash([4, 3]); g.lineWidth = 1.5;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 128); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(128, i * 32); g.stroke(); }
  } else if (kind === 'splatter') {
    for (let i = 0; i < 22; i++) { g.fillStyle = ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#a855f7'][i % 5]; g.beginPath(); g.ellipse(r() * 128, r() * 128, 2 + r() * 6, 1.5 + r() * 4, r() * 3, 0, Math.PI * 2); g.fill(); }
  } else if (kind === 'tweed') {
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,240,210,0.16)'; g.fillRect(r() * 128, r() * 128, 2, 1); }
    g.strokeStyle = 'rgba(60,30,10,0.35)'; g.lineWidth = 1;
    for (let i = 0; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
  } else if (kind === 'knit') {
    for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) { g.fillStyle = (x + y) % 16 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)'; g.beginPath(); g.ellipse(x + 4, y + 4, 3, 4, 0.5, 0, Math.PI * 2); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
  patternCache.set(k, t);
  return t;
}
const PATTERN_OF = { hawaiian: 'flowers', patchwork: 'patch', smock: 'splatter', tweed: 'tweed', cardigan: 'knit', coach: 'knit' };

// Elde taşınan eşyalar (sağ el). Oturunca gizlenir.
function Prop({ kind }) {
  const m = (c, o = {}) => <meshStandardMaterial color={c} roughness={0.5} {...o} />;
  const glow = (c) => <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.9} toneMapped={false} />;
  switch (kind) {
    case 'clipboard': return (<group position={[0, -0.05, 0.08]} rotation-x={-0.5}><mesh><boxGeometry args={[0.17, 0.23, 0.012]} />{m('#a16207')}</mesh><mesh position-z={0.008}><planeGeometry args={[0.15, 0.19]} />{m('#ffffff')}</mesh><mesh position={[0, 0.1, 0.01]}><boxGeometry args={[0.06, 0.025, 0.01]} />{m('#9ca3af', { metalness: 0.7 })}</mesh></group>);
    case 'briefcase': return (<group position={[0, -0.16, 0]}><mesh castShadow><boxGeometry args={[0.07, 0.24, 0.32]} />{m('#3b2416')}</mesh><mesh position-y={0.14}><torusGeometry args={[0.04, 0.012, 6, 12, Math.PI]} />{m('#1c1917')}</mesh><mesh position={[0.036, 0.05, 0]}><boxGeometry args={[0.005, 0.03, 0.05]} />{m('#d4a73c', { metalness: 0.8 })}</mesh></group>);
    case 'phone': return (<group position={[0, -0.02, 0.07]} rotation-x={-0.9}><mesh><boxGeometry args={[0.07, 0.14, 0.012]} />{m('#111827')}</mesh><mesh position-z={0.007}><planeGeometry args={[0.06, 0.12]} />{glow('#93c5fd')}</mesh></group>);
    case 'tablet': return (<group position={[0, -0.03, 0.08]} rotation-x={-0.7}><mesh><boxGeometry args={[0.17, 0.23, 0.012]} />{m('#1f2937')}</mesh><mesh position-z={0.007}><planeGeometry args={[0.15, 0.2]} />{glow('#5eead4')}</mesh></group>);
    case 'book': return (<group position={[0, -0.04, 0.06]} rotation-x={-0.3}><mesh castShadow><boxGeometry args={[0.15, 0.21, 0.05]} />{m('#14532d')}</mesh><mesh position-x={0.004}><boxGeometry args={[0.14, 0.2, 0.052]} />{m('#f5f0e1')}</mesh></group>);
    case 'notebook': return (<group position={[0, -0.03, 0.06]} rotation-x={-0.5}><mesh><boxGeometry args={[0.12, 0.16, 0.02]} />{m('#7c2d12')}</mesh><mesh position-z={0.011}><planeGeometry args={[0.1, 0.14]} />{m('#fffbeb')}</mesh></group>);
    case 'flask': return (<group position={[0, -0.02, 0.06]}><mesh><coneGeometry args={[0.065, 0.13, 14, 1, true]} /><meshStandardMaterial color="#e0f2fe" transparent opacity={0.5} side={2} /></mesh><mesh position-y={-0.03}><coneGeometry args={[0.05, 0.07, 14]} />{glow('#4ade80')}</mesh><mesh position-y={0.09}><cylinderGeometry args={[0.015, 0.015, 0.06, 8]} /><meshStandardMaterial color="#e0f2fe" transparent opacity={0.5} /></mesh></group>);
    case 'mug': return (<group position={[0, -0.02, 0.06]}><mesh><cylinderGeometry args={[0.045, 0.04, 0.09, 14]} />{m('#f8fafc')}</mesh><mesh position={[0.05, 0, 0]} rotation-y={Math.PI / 2}><torusGeometry args={[0.025, 0.008, 6, 12]} />{m('#f8fafc')}</mesh><mesh position-y={0.046}><circleGeometry args={[0.04, 14]} />{m('#6b3e1e')}</mesh></group>);
    case 'controller': return (<group position={[0, -0.02, 0.07]} rotation-x={-0.6}><mesh><boxGeometry args={[0.16, 0.03, 0.08]} />{m('#111827')}</mesh>{[-0.05, 0.05].map((x) => <mesh key={x} position={[x, 0, 0.04]}><sphereGeometry args={[0.035, 10, 8]} />{m('#111827')}</mesh>)}<mesh position={[0.03, 0.018, 0]}><sphereGeometry args={[0.008, 6, 4]} />{glow('#ef4444')}</mesh></group>);
    case 'brush': return (<group position={[0, -0.02, 0.05]} rotation-x={-0.6}><mesh position-y={0.06}><cylinderGeometry args={[0.008, 0.01, 0.22, 6]} />{m('#a16207')}</mesh><mesh position-y={0.18}><coneGeometry args={[0.014, 0.05, 8]} />{m('#dc2626')}</mesh></group>);
    case 'pointer': return (<group position={[0, -0.02, 0.05]} rotation-x={-1.1}><mesh position-y={0.25}><cylinderGeometry args={[0.006, 0.01, 0.55, 6]} />{m('#7c4a24')}</mesh><mesh position-y={0.53}><sphereGeometry args={[0.014, 8, 6]} />{m('#ef4444')}</mesh></group>);
    case 'trowel': return (<group position={[0, -0.04, 0.05]} rotation-x={-0.4}><mesh><cylinderGeometry args={[0.015, 0.015, 0.1, 8]} />{m('#7c4a24')}</mesh><mesh position-y={-0.1} scale={[1, 1.6, 0.2]}><sphereGeometry args={[0.045, 10, 8]} />{m('#9ca3af', { metalness: 0.7 })}</mesh></group>);
    case 'card': return (<group position={[0, -0.01, 0.06]} rotation={[-0.5, 0, 0.3]}><mesh><boxGeometry args={[0.07, 0.1, 0.003]} />{m('#ffffff')}</mesh><mesh position-z={0.002}><circleGeometry args={[0.015, 4]} />{m('#dc2626')}</mesh></group>);
    case 'horn': return (<group position={[0, -0.01, 0.07]} rotation-x={-1.3}><mesh position-y={0.08}><coneGeometry args={[0.03, 0.16, 12, 1, true]} /><meshStandardMaterial color="#facc15" side={2} /></mesh><mesh position-y={0.16}><torusGeometry args={[0.03, 0.006, 6, 14]} />{m('#ec4899')}</mesh></group>);
    case 'magnifier': return (<group position={[0.03, -0.04, 0.09]} rotation-z={0.3}><mesh><torusGeometry args={[0.055, 0.011, 8, 16]} />{m('#a16207', { metalness: 0.6 })}</mesh><mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.008, 0.008, 0.12, 6]} />{m('#3a2a20')}</mesh></group>);
    case 'laptop': return (<group position={[0.02, -0.1, 0]} rotation-z={0.15}><mesh castShadow><boxGeometry args={[0.025, 0.22, 0.3]} />{m('#cbd5e1', { metalness: 0.6 })}</mesh></group>);
    case 'walkie': return (<group position={[0, -0.02, 0.05]}><mesh><boxGeometry args={[0.05, 0.12, 0.03]} />{m('#111827')}</mesh><mesh position={[0.015, 0.1, 0]}><cylinderGeometry args={[0.005, 0.005, 0.1, 6]} />{m('#111827')}</mesh><mesh position={[0, 0.03, 0.016]}><planeGeometry args={[0.03, 0.02]} />{glow('#22c55e')}</mesh></group>);
    default: return null;
  }
}

// Şapkalar (baş grubunun içinde)
function Hat({ kind, color }) {
  const m = (c, o = {}) => <meshStandardMaterial color={c} roughness={0.8} {...o} />;
  if (kind === 'beret') return (<group position={[0.03, 0.2, -0.01]} rotation-z={-0.25}><mesh castShadow scale={[1, 0.32, 1]}><sphereGeometry args={[0.24, 24, 14]} />{m(color ?? '#7f1d1d')}</mesh><mesh position-y={0.08}><cylinderGeometry args={[0.012, 0.012, 0.04, 6]} />{m(color ?? '#7f1d1d')}</mesh></group>);
  if (kind === 'visor') return (<group position-y={0.12}><mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.245, 0.022, 8, 32]} />{m(color ?? '#1e3a8a')}</mesh><mesh position={[0, -0.01, 0.27]} rotation-x={-0.25} scale={[1, 1, 0.55]}><cylinderGeometry args={[0.2, 0.2, 0.015, 24, 1, false, -Math.PI / 2, Math.PI]} />{m(color ?? '#1e3a8a')}</mesh></group>);
  if (kind === 'beanie') return (<group position-y={0.04}><mesh castShadow><sphereGeometry args={[0.262, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5]} />{m(color ?? '#334155')}</mesh><mesh position-y={0.02} rotation-x={Math.PI / 2}><torusGeometry args={[0.258, 0.03, 8, 30]} />{m(color ?? '#334155')}</mesh></group>);
  if (kind === 'straw') return (<group position-y={0.15}><mesh castShadow><cylinderGeometry args={[0.44, 0.44, 0.015, 28]} />{m('#e3c77a')}</mesh><mesh position-y={0.08}><cylinderGeometry args={[0.2, 0.24, 0.16, 20]} />{m('#d9b85f')}</mesh><mesh position-y={0.02}><cylinderGeometry args={[0.245, 0.245, 0.04, 20]} />{m(color ?? '#15803d')}</mesh></group>);
  return null;
}

function Outfit({ look, color, skirt }) {
  const o = look.outfit;
  const top = look.top ?? '#64748b';
  const map = PATTERN_OF[o] ? pattern(PATTERN_OF[o], top) : undefined;
  const mat = (c, extra = {}) => <meshStandardMaterial color={map ? '#ffffff' : c} map={map} roughness={0.8} side={2} {...extra} />;
  const plain = (c, extra = {}) => <meshStandardMaterial color={c} roughness={0.75} side={2} {...extra} />;
  const shirt = look.shirt ?? '#f4f4f4';
  const tie = (o === 'suit' || o === 'tweed' || o === 'shirtTie') && look.tieColor !== null;
  return (
    <group>
      {OPEN_JACKET.has(o) && <mesh castShadow geometry={JACKET} scale={[1, 1, 0.78]}>{o === 'labcoat' ? plain(top, { roughness: 0.6 }) : mat(top)}</mesh>}
      {o === 'vest' && <mesh castShadow geometry={VEST} scale={[1, 1, 0.78]}>{mat(top)}</mesh>}
      {(o === 'patchwork' || o === 'hawaiian' || o === 'smock' || (o === 'dress' && look.pattern)) && (
        <mesh geometry={CLOSED_TOP} scale={[1, 1, 0.78]}><meshStandardMaterial color="#ffffff" map={look.pattern ? pattern(look.pattern, top) : map} roughness={0.8} /></mesh>
      )}
      {/* lapels */}
      {['suit', 'blazer', 'tweed', 'jacket'].includes(o) && [1, -1].map((sd) => (
        <mesh key={sd} position={[sd * 0.05, 0.34, 0.165]} rotation={[-0.25, 0, sd * 0.42]}><boxGeometry args={[0.035, 0.16, 0.012]} />{plain(look.lapel ?? new THREE.Color(top).multiplyScalar(0.8).getStyle())}</mesh>
      ))}
      {tie && <mesh position={[0, 0.25, 0.176]} rotation-x={-0.16}><boxGeometry args={[0.045, 0.24, 0.014]} />{plain(look.tieColor ?? '#7f1d1d', { roughness: 0.45 })}</mesh>}
      {tie && <mesh position={[0, 0.37, 0.168]}><boxGeometry args={[0.055, 0.04, 0.02]} />{plain(look.tieColor ?? '#7f1d1d')}</mesh>}
      {/* yaka: polo / gömlek */}
      {(o === 'polo' || o === 'shirtTie') && [1, -1].map((sd) => <mesh key={sd} position={[sd * 0.055, 0.43, 0.09]} rotation={[0.6, sd * 0.5, sd * 0.3]}><boxGeometry args={[0.09, 0.012, 0.07]} />{plain(top)}</mesh>)}
      {o === 'turtleneck' && <mesh position-y={0.48}><cylinderGeometry args={[0.085, 0.095, 0.12, 18]} />{plain(top)}</mesh>}
      {/* kapüşon ve cep */}
      {o === 'hoodie' && (
        <>
          <mesh position={[0, 0.47, -0.12]} scale={[1.35, 0.75, 0.9]} castShadow><sphereGeometry args={[0.13, 18, 12]} />{plain(top)}</mesh>
          <mesh position={[0, 0.05, 0.155]} rotation-x={0.05}><boxGeometry args={[0.2, 0.1, 0.02]} />{plain(new THREE.Color(top).multiplyScalar(0.85).getStyle())}</mesh>
          {[0.035, -0.035].map((x) => <mesh key={x} position={[x, 0.34, 0.17]}><cylinderGeometry args={[0.005, 0.005, 0.14, 4]} />{plain('#e5e7eb')}</mesh>)}
        </>
      )}
      {/* önlük (bahçıvan) */}
      {o === 'apron' && (
        <>
          <mesh position={[0, 0.08, 0.17]} rotation-x={0.04}><boxGeometry args={[0.28, 0.5, 0.012]} />{plain(look.apron ?? '#3f6212')}</mesh>
          <mesh position={[0, 0.0, 0.18]}><boxGeometry args={[0.16, 0.08, 0.01]} />{plain(new THREE.Color(look.apron ?? '#3f6212').multiplyScalar(0.8).getStyle())}</mesh>
          {[0.1, -0.1].map((x) => <mesh key={x} position={[x * 0.8, 0.4, 0.12]} rotation-x={0.6}><boxGeometry args={[0.025, 0.16, 0.01]} />{plain(look.apron ?? '#3f6212')}</mesh>)}
        </>
      )}
      {/* cüppe kuşağı (omuzdan çapraz) */}
      {o === 'robe' && <mesh position={[0.02, 0.22, 0]} rotation={[0, 0, -0.75]} scale={[1, 1, 0.8]}><torusGeometry args={[0.2, 0.035, 8, 30]} />{plain(look.sash ?? '#c2410c')}</mesh>}
      {/* düdük (koç) */}
      {look.whistle && (
        <group>
          <mesh position={[0, 0.3, 0.16]} rotation-x={-0.25}><torusGeometry args={[0.11, 0.004, 4, 24, Math.PI]} />{plain('#111')}</mesh>
          <mesh position={[0, 0.2, 0.185]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.016, 0.016, 0.05, 10]} />{plain('#d1d5db', { metalness: 0.8, roughness: 0.25 })}</mesh>
        </group>
      )}
      {/* tespih */}
      {look.mala && (
        <group position={[0, 0.36, 0.02]} rotation-x={-0.35}>
          {Array.from({ length: 18 }).map((_, i) => { const a = (i / 18) * Math.PI * 2; return <mesh key={i} position={[Math.sin(a) * 0.13, -Math.max(0, Math.cos(a)) * 0.08, Math.cos(a) * 0.13]}><sphereGeometry args={[0.014, 6, 5]} />{plain('#7c2d12')}</mesh>; })}
        </group>
      )}
      {/* sırt çantası */}
      {look.backpack && (
        <group position={[0, 0.2, -0.2]}>
          <mesh castShadow><boxGeometry args={[0.28, 0.32, 0.12]} />{plain(look.backpack)}</mesh>
          <mesh position={[0, -0.06, -0.065]}><boxGeometry args={[0.2, 0.12, 0.04]} />{plain(new THREE.Color(look.backpack).multiplyScalar(0.8).getStyle())}</mesh>
          {[0.09, -0.09].map((x) => <mesh key={x} position={[x, 0.08, 0.16]} rotation-x={0.25}><boxGeometry args={[0.03, 0.3, 0.01]} />{plain(new THREE.Color(look.backpack).multiplyScalar(0.7).getStyle())}</mesh>)}
        </group>
      )}
      {/* rozet: ajanın kendi rengi */}
      <mesh position={[0.1, 0.33, 0.183]} rotation-x={-0.2}><circleGeometry args={[0.022, 16]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} /></mesh>
      {/* etek / önlük eteği / cüppe */}
      <group ref={skirt} position-y={-0.075}>
        {o === 'labcoat' && <mesh castShadow geometry={COAT_TAIL} scale={[1, 1, 0.8]}>{plain(top, { roughness: 0.6 })}</mesh>}
        {o === 'coat' && <mesh castShadow geometry={LONG_COAT} scale={[1, 1, 0.8]}>{mat(top)}</mesh>}
        {o === 'robe' && <mesh castShadow geometry={ROBE} scale={[1, 1, 0.82]}>{plain(top)}</mesh>}
        {o === 'dress' && <mesh castShadow geometry={DRESS} scale={[1, 1, 0.82]}><meshStandardMaterial color={look.pattern ? '#ffffff' : top} map={look.pattern ? pattern(look.pattern, top) : undefined} roughness={0.75} side={2} /></mesh>}
        {o === 'smock' && <mesh castShadow geometry={SMOCK} scale={[1, 1, 0.82]}>{mat(top)}</mesh>}
      </group>
    </group>
  );
}
const soften = (c, k = 0.16) => '#' + new THREE.Color(c).lerp(new THREE.Color('#f3efe9'), k).getHexString();
const HR = 0.25; // head radius

function Mat({ color, rough = 0.7, ...rest }) {
  return <meshStandardMaterial color={color} roughness={rough} {...rest} />;
}

function Hair({ look }) {
  const c = look.hair;
  const style = look.style ?? 'short';
  const curls = useMemo(() => {
    if (style !== 'curly') return [];
    const out = [];
    const N = 46, R = HR + 0.03;
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 1.05;          // upper part of a sphere
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const a = i * 2.39996;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 0.55 && y < 0.55) continue;           // keep the face clear
      out.push([x * R, y * R + 0.02, z * R - 0.01]);
    }
    return out;
  }, [style]);
  const tight = style === 'buzz';
  return (
    <group>
      {/* cap: tilted back so the forehead shows */}
      <mesh castShadow rotation-x={-0.38} position={[0, 0.015, -0.005]}>
        <sphereGeometry args={[HR + (tight ? 0.008 : 0.016), 32, 16, 0, Math.PI * 2, 0, Math.PI * (tight ? 0.46 : 0.52)]} />
        <Mat color={c} rough={0.85} />
      </mesh>
      {(style === 'short' || style === 'side') && (
        <mesh position={[style === 'side' ? 0.05 : 0, 0.165, 0.15]} rotation-z={style === 'side' ? -0.35 : 0} scale={[1.55, 0.5, 0.85]}>
          <sphereGeometry args={[0.12, 20, 12]} />
          <Mat color={c} rough={0.85} />
        </mesh>
      )}
      {style === 'long' && (
        <>
          <mesh castShadow position={[0, -0.12, -0.11]} scale={[1.18, 1, 0.6]}>
            <capsuleGeometry args={[0.2, 0.2, 8, 20]} />
            <Mat color={c} rough={0.85} />
          </mesh>
          {[0.205, -0.205].map((x) => (
            <mesh key={x} position={[x, -0.1, 0.02]} scale={[0.6, 1, 0.9]}>
              <capsuleGeometry args={[0.08, 0.22, 6, 12]} />
              <Mat color={c} rough={0.85} />
            </mesh>
          ))}
          <mesh position={[0.04, 0.17, 0.15]} rotation-z={0.3} scale={[1.6, 0.45, 0.85]}>
            <sphereGeometry args={[0.12, 20, 12]} />
            <Mat color={c} rough={0.85} />
          </mesh>
        </>
      )}
      {style === 'bun' && (
        <>
          <mesh castShadow position={[0, 0.24, -0.1]}><sphereGeometry args={[0.11, 20, 14]} /><Mat color={c} rough={0.85} /></mesh>
          <mesh position={[0, 0.2, 0.06]} scale={[1.5, 0.4, 1]}><sphereGeometry args={[0.13, 20, 12]} /><Mat color={c} rough={0.85} /></mesh>
        </>
      )}
      {style === 'ponytail' && (
        <>
          <mesh position={[0, 0.1, -0.245]}><sphereGeometry args={[0.065, 14, 10]} /><Mat color={c} rough={0.85} /></mesh>
          <mesh castShadow position={[0, -0.08, -0.3]} rotation-x={0.35}><capsuleGeometry args={[0.07, 0.24, 6, 12]} /><Mat color={c} rough={0.85} /></mesh>
          <mesh position={[-0.04, 0.17, 0.15]} rotation-z={-0.3} scale={[1.6, 0.45, 0.85]}><sphereGeometry args={[0.12, 20, 12]} /><Mat color={c} rough={0.85} /></mesh>
        </>
      )}
      {curls.map((p, i) => (
        <mesh key={i} position={p} castShadow={i % 4 === 0}><sphereGeometry args={[0.062, 12, 9]} /><Mat color={c} rough={0.9} /></mesh>
      ))}
      {look.beard && (
        <mesh position={[0, -0.02, 0.012]} rotation-x={0.25}>
          <sphereGeometry args={[HR + 0.01, 32, 12, -Math.PI * 0.15, Math.PI * 1.3, Math.PI * 0.6, Math.PI * 0.32]} />
          <Mat color={c} rough={0.95} side={2} />
        </mesh>
      )}
    </group>
  );
}

function Face({ look }) {
  const brow = look.hair;
  const nose = '#' + new THREE.Color(look.skin).multiplyScalar(0.9).getHexString();
  return (
    <group>
      {[0.088, -0.088].map((x) => (
        <group key={x} position={[x, -0.008, HR - 0.022]}>
          <mesh scale={[0.8, 1.12, 0.5]}><sphereGeometry args={[0.03, 16, 12]} /><meshStandardMaterial color="#1a1716" roughness={0.2} /></mesh>
          <mesh position={[0.009, 0.013, 0.014]}><sphereGeometry args={[0.008, 8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0, 0.056, 0.004]} rotation-z={x > 0 ? -0.1 : 0.1} scale={[1, 0.6, 0.5]}><capsuleGeometry args={[0.011, 0.045, 4, 8]} /><Mat color={brow} /></mesh>
        </group>
      ))}
      <mesh position={[0, -0.05, HR - 0.002]} scale={[1, 0.85, 0.8]}><sphereGeometry args={[0.022, 12, 10]} /><Mat color={nose} rough={0.6} /></mesh>
      <mesh position={[0, -0.1, look.beard ? HR + 0.008 : HR - 0.026]} rotation-z={Math.PI}>
        <torusGeometry args={[0.03, 0.0075, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#5a2a24" roughness={0.6} />
      </mesh>
      {look.mustache && (
        <group position={[0, -0.074, HR + 0.004]}>
          {[-1, 1].map((sd) => (
            <group key={sd}>
              <mesh position={[sd * 0.032, 0, 0]} rotation-z={Math.PI / 2 + sd * 0.3} scale={[0.7, 1, 0.6]}><capsuleGeometry args={[0.011, 0.045, 4, 8]} /><Mat color={look.hair} /></mesh>
              <mesh position={[sd * 0.07, 0.035, -0.004]} rotation-z={sd * 0.15}><capsuleGeometry args={[0.005, 0.05, 4, 6]} /><Mat color={look.hair} /></mesh>
            </group>
          ))}
        </group>
      )}
      {[0.135, -0.135].map((x) => (
        <mesh key={x} position={[x, -0.06, HR - 0.06]} rotation-y={x > 0 ? 0.5 : -0.5} scale={[1, 0.65, 0.2]}>
          <sphereGeometry args={[0.04, 12, 8]} />
          <meshStandardMaterial color="#ef8f86" transparent opacity={0.45} roughness={0.8} depthWrite={false} />
        </mesh>
      ))}
      {look.glasses && (
        <group position={[0, 0.005, HR + 0.012]}>
          {[0.088, -0.088].map((x) => (
            <mesh key={x} position-x={x}><torusGeometry args={[0.055, 0.009, 8, 24]} /><meshStandardMaterial color="#1b1c20" roughness={0.3} metalness={0.4} /></mesh>
          ))}
          <mesh><boxGeometry args={[0.07, 0.01, 0.01]} /><meshStandardMaterial color="#1b1c20" /></mesh>
        </group>
      )}
    </group>
  );
}

export default function Person({ color, look, pose, tie = false, boss = false }) {
  const body = useRef();
  const head = useRef();
  const armL = useRef();
  const armR = useRef();
  const legL = useRef();
  const legR = useRef();
  const skirt = useRef();
  const prop = useRef();

  useFrame(() => {
    if (!body.current) return;
    const t = performance.now() / 1000;
    const { mode = 'idle', moving = false, run = false } = pose.current || {};
    const f = run ? 14 : 10;
    const swing = moving ? Math.sin(t * f) * (run ? 0.85 : 0.6) : 0;
    const panic = mode === 'panic';
    const down = mode === 'down';
    const seated = mode === 'working' || down || mode === 'sit';
    const breathe = Math.sin(t * 2.1) * 0.008;
    if (skirt.current) skirt.current.scale.y = seated ? 0.38 : 1;
    if (prop.current) prop.current.visible = !seated;

    if (panic) {
      body.current.position.y = 0.78 + Math.abs(Math.sin(t * 9)) * 0.22;
      legL.current.rotation.x = Math.sin(t * 18) * 0.5;
      legR.current.rotation.x = -Math.sin(t * 18) * 0.5;
      armL.current.rotation.x = Math.PI - 0.3 + Math.sin(t * 20) * 0.5;
      armR.current.rotation.x = Math.PI - 0.3 + Math.sin(t * 20 + 2) * 0.5;
      armL.current.rotation.z = 0.25; armR.current.rotation.z = -0.25;
      head.current.rotation.x = Math.sin(t * 25) * 0.15;
      head.current.rotation.z = 0;
      return;
    }
    armL.current.rotation.z = 0.06; armR.current.rotation.z = -0.06;
    body.current.position.y = (down ? 0.5 : seated ? 0.62 : 0.78 + (moving ? Math.abs(Math.sin(t * f)) * 0.05 : 0)) + breathe;
    legL.current.rotation.x = seated ? -1.4 : swing;
    legR.current.rotation.x = seated ? -1.4 : -swing;
    if (mode === 'working') {
      armL.current.rotation.x = -1.1 + Math.sin(t * 18) * 0.12;
      armR.current.rotation.x = -1.1 + Math.sin(t * 18 + 1.7) * 0.12;
    } else if (mode === 'talking' || mode === 'wave') {
      armL.current.rotation.x = 0;
      armR.current.rotation.x = mode === 'wave' ? Math.PI - 0.4 + Math.sin(t * 10) * 0.3 : -0.6 + Math.sin(t * 4) * 0.4;
    } else if (down) {
      armL.current.rotation.x = -0.5;
      armR.current.rotation.x = -0.5;
    } else {
      armL.current.rotation.x = -swing;
      armR.current.rotation.x = swing;
    }
    head.current.rotation.x = mode === 'talking' ? Math.sin(t * 6) * 0.12 : down ? 0.45 : mode === 'working' ? 0.12 : 0;
    head.current.rotation.z = mode === 'thinking' ? Math.sin(t * 1.5) * 0.15 : down ? Math.sin(t * 0.8) * 0.1 : 0;
    head.current.rotation.y = mode === 'idle' && !moving ? Math.sin(t * 0.5) * 0.25 : 0;
  });

  const o = !boss && look.outfit;
  const suit = !o && (boss || tie);
  const top = look.top ?? soften(color);
  const torso = boss ? '#1e2533' : o ? (OPEN_JACKET.has(o) || o === 'vest' ? (look.shirt ?? '#f4f4f4') : top) : tie ? '#2d3446' : soften(color);
  const sleeveTop = o ? (o === 'vest' ? (look.shirt ?? '#f4f4f4') : top) : torso;
  const longSleeve = o ? LONG_SLEEVE.has(o) : suit;
  const sleeveL = sleeveTop;
  const sleeveR = o === 'robe' ? look.skin : sleeveTop;
  const forearmL = longSleeve ? sleeveTop : look.skin;
  const forearmR = longSleeve && o !== 'robe' ? sleeveTop : look.skin;
  const torsoMap = o && !OPEN_JACKET.has(o) && o !== 'vest' && PATTERN_OF[o] ? pattern(PATTERN_OF[o], top) : undefined;
  return (
    <group ref={body} position-y={0.78}>
      {/* torso */}
      <mesh castShadow receiveShadow geometry={TORSO} scale={[1.0, 1, 0.78]}>
        <Mat color={torsoMap ? '#ffffff' : torso} map={torsoMap} rough={suit ? 0.55 : 0.85} />
      </mesh>
      {o && <Outfit look={look} color={color} skirt={skirt} />}
      {/* hips / belt */}
      <mesh position-y={-0.085} scale={[1, 1, 0.8]}>
        <cylinderGeometry args={[0.172, 0.165, 0.09, 32]} />
        <Mat color={boss ? '#1e2533' : look.pants} rough={0.85} />
      </mesh>
      {suit ? (
        <>
          <mesh position={[0, 0.3, 0.162]} rotation-x={-0.22}><planeGeometry args={[0.15, 0.2]} /><Mat color="#f4f4f4" /></mesh>
          <mesh position={[0, 0.22, 0.178]} rotation-x={-0.18}><boxGeometry args={[0.05, 0.22, 0.015]} /><Mat color={boss ? '#c8121e' : color} rough={0.5} /></mesh>
          {boss && <mesh position={[0.11, 0.3, 0.155]}><circleGeometry args={[0.03, 16]} /><meshStandardMaterial color="#e0b44a" metalness={0.8} roughness={0.25} /></mesh>}
        </>
      ) : !o && (
        <mesh position-y={0.43} rotation-x={Math.PI / 2} scale={[1.05, 0.85, 1]}>
          <torusGeometry args={[0.105, 0.028, 10, 24]} />
          <Mat color={look.trim ?? '#f4f1ec'} rough={0.8} />
        </mesh>
      )}
      {/* neck */}
      <mesh position-y={0.47}><cylinderGeometry args={[0.065, 0.075, 0.1, 16]} /><Mat color={look.skin} rough={0.65} /></mesh>

      <group ref={head} position-y={HEAD_Y}>
        <mesh castShadow><sphereGeometry args={[HR, 40, 28]} /><Mat color={look.skin} rough={0.62} /></mesh>
        {[HR - 0.005, -(HR - 0.005)].map((x) => (
          <mesh key={x} position={[x, -0.01, 0]} scale={[0.5, 1, 0.75]}><sphereGeometry args={[0.055, 12, 10]} /><Mat color={look.skin} rough={0.65} /></mesh>
        ))}
        <Face look={look} />
        {!(look.hat === 'beanie') && <Hair look={look} />}
        {look.hat && <Hat kind={look.hat} color={look.hatColor} />}
        {look.headset && (
          <group>
            <mesh rotation-z={Math.PI / 2} position-y={0.02}><torusGeometry args={[0.27, 0.015, 6, 28, Math.PI]} /><meshStandardMaterial color="#111827" /></mesh>
            {[0.27, -0.27].map((x) => <mesh key={x} position={[x, 0.0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.06, 0.06, 0.04, 14]} /><meshStandardMaterial color="#1f2937" /></mesh>)}
            <mesh position={[0.2, -0.1, 0.14]} rotation={[0, -0.9, 0.5]}><cylinderGeometry args={[0.008, 0.008, 0.22, 6]} /><meshStandardMaterial color="#111827" /></mesh>
            <mesh position={[0.1, -0.15, 0.22]}><sphereGeometry args={[0.02, 8, 6]} /><meshStandardMaterial color="#374151" /></mesh>
          </group>
        )}
        {boss && (
          <group position={[0, 0.005, HR + 0.012]}>
            {[0.088, -0.088].map((gx) => <mesh key={gx} position-x={gx}><torusGeometry args={[0.055, 0.01, 6, 20]} /><meshStandardMaterial color="#111" /></mesh>)}
            <mesh><boxGeometry args={[0.07, 0.01, 0.01]} /><meshStandardMaterial color="#111" /></mesh>
          </group>
        )}
      </group>

      {[[armL, 0.255, sleeveL, forearmL], [armR, -0.255, sleeveR, forearmR]].map(([ref, x, sl, fa]) => (
        <group key={x} ref={ref} position={[x, 0.33, 0]}>
          <mesh castShadow position-y={-0.07}><capsuleGeometry args={[0.068, 0.12, 6, 14]} /><Mat color={sl} rough={0.8} /></mesh>
          <mesh castShadow position-y={-0.25}><capsuleGeometry args={[0.06, 0.17, 6, 14]} /><Mat color={fa} rough={0.7} /></mesh>
          <mesh position-y={-0.4}><sphereGeometry args={[0.066, 14, 12]} /><Mat color={look.skin} rough={0.65} /></mesh>
          {x < 0 && look.prop && !boss && <group ref={prop} position={[0, -0.45, 0.02]}><Prop kind={look.prop} /></group>}
        </group>
      ))}

      {[[legL, 0.1], [legR, -0.1]].map(([ref, lx]) => (
        <group key={lx} ref={ref} position={[lx, -0.14, 0]}>
          <mesh castShadow position-y={-0.3}><capsuleGeometry args={[0.088, 0.34, 6, 14]} /><Mat color={boss ? '#1e2533' : look.pants} rough={0.85} /></mesh>
          <mesh castShadow position={[0, -0.6, 0.05]} scale={[0.95, 0.6, 1.55]}><sphereGeometry args={[0.1, 18, 12]} /><Mat color={boss ? '#111' : look.shoes ?? '#f2f2f2'} rough={0.5} /></mesh>
        </group>
      ))}
    </group>
  );
}
