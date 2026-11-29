import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Html, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useOffice } from './store.js';
import { SEV, visibleSev } from './severity.js';
import Decor from './Details.jsx';
import Windows from './Windows.jsx';
import Cats from './Cats.jsx';
import Dogs from './Dogs.jsx';
import Nature from './Nature.jsx';
import Lineup from './Lineup.jsx';
import Portal3D from './Portal3D.jsx';
import { useStoneTexture } from './ArchiveDecor.jsx';
import { tr } from './i18n.js';
import { goRoom } from './CameraRig.jsx';
import { yinYang } from './layout.js';
import { ALARM_COLOR } from './MandalaDecor.jsx';

export const C = {
  wall: '#f3eee6', cap: '#3a3f48', glass: '#d6ebf7', frame: '#565e6a', deskTop: '#f4f1ec', metal: '#2a2e35',
  screenOff: '#0f1218', chair: '#2f343d', oak: '#c99f76',
};
const center = (a, b) => (a + b) / 2;

// ---------- Teksturalar ----------
function useWoodTexture(W, H) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const rows = 12, plankW = 512 / rows;
    for (let r = 0; r < rows; r++) {
      let x = -Math.random() * 300;
      while (x < 512) {
        const len = 160 + Math.random() * 220;
        g.fillStyle = `hsl(${29 + Math.random() * 5}, ${38 + Math.random() * 8}%, ${66 + Math.random() * 8}%)`;
        g.fillRect(x, r * plankW, len, plankW);
        g.globalAlpha = 0.07;
        for (let i = 0; i < 6; i++) { g.fillStyle = '#5a3a1e'; g.fillRect(x, r * plankW + Math.random() * plankW, len, 1); }
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(70,45,20,0.35)';
        g.fillRect(x, r * plankW, 1.5, plankW);
        x += len;
      }
      g.fillStyle = 'rgba(70,45,20,0.3)';
      g.fillRect(0, r * plankW, 512, 1.5);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  tex.repeat.set(W / 4, H / 4);
  return tex;
}

// Monitor ekranidagi terminal: agentning oxirgi loglari
function useTerminal(agent, enabled, sevFill) {
  const canvas = useMemo(() => { const c = document.createElement('canvas'); c.width = 512; c.height = 300; return c; }, []);
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }, [canvas]);
  const log = agent?.log;
  const panic = agent?.state === 'panic';
  useEffect(() => {
    const LINE = { info: '#9fe2bf', minor: '#FACC15', moderate: '#FB923C', major: '#F87171', critical: '#FCA5A5' };
    if (!enabled) return;
    const g = canvas.getContext('2d');
    g.fillStyle = panic ? '#2a0507' : '#0b1017';
    g.fillRect(0, 0, 512, 300);
    g.fillStyle = sevFill ?? (panic ? '#ff3b47' : agent?.color ?? '#4cc38a');
    g.fillRect(0, 0, 512, 26);
    g.fillStyle = '#0b1017';
    g.font = '600 17px "JetBrains Mono", ui-monospace, monospace';
    g.fillText(`${agent?.name ?? ''} — ${panic ? tr('ERROR!') : 'terminal'}`, 10, 19);
    g.font = '15px "JetBrains Mono", ui-monospace, monospace';
    const lines = (log ?? []).slice(0, 13).reverse();
    lines.forEach((l, i) => {
      g.fillStyle = LINE[l.severity ?? 'info'] ?? '#9fe2bf';
      const txt = `${l.time.slice(0, 5)} ${l.source ? `[${l.source}] ` : ''}${l.text}${l.count > 1 ? ` ×${l.count}` : ''}`;
      g.fillText(txt.length > 54 ? txt.slice(0, 53) + '…' : txt, 10, 46 + i * 19);
    });
    if (!lines.length) { g.fillStyle = '#5f6778'; g.fillText('$ _', 10, 50); }
    tex.needsUpdate = true;
  }, [log, panic, enabled, agent?.color, agent?.name, canvas, tex, sevFill]);
  return tex;
}

// ---------- Duvarlar ----------
function Walls({ L }) {
  return L.wallSegments.map((s, i) => {
    const len = s.b - s.a + 1;
    const [x, z] = s.dir === 'h' ? L.toWorld([center(s.a, s.b), s.at]) : L.toWorld([s.at, center(s.a, s.b)]);
    if (s.stone) {
      const size = s.dir === 'h' ? [len, 0.45] : [0.45, len];
      return (
        <mesh key={i} position={[x, 1.6, z]} castShadow receiveShadow>
          <boxGeometry args={[size[0], 3.2, size[1]]} /><meshStandardMaterial color="#7d7468" roughness={0.95} />
        </mesh>
      );
    }
    const h = s.outer ? 1.3 : 1.5;
    const t = s.outer ? 0.28 : 0.08;
    const size = s.dir === 'h' ? [len, t] : [t, len];
    if (s.rail) {
      // balkon korkuluğu: alçak cam ve metal tırabzan
      return (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={0.5} renderOrder={2}><boxGeometry args={[size[0], 0.9, Math.max(size[1], 0.05)]} /><meshStandardMaterial color={C.glass} transparent opacity={0.2} roughness={0.02} metalness={0.2} depthWrite={false} /></mesh>
          <mesh position-y={0.97}><boxGeometry args={[size[0] + 0.04, 0.06, size[1] + 0.04]} /><meshStandardMaterial color="#9aa3ad" metalness={0.8} roughness={0.25} /></mesh>
          <mesh position-y={0.05}><boxGeometry args={[size[0] + 0.02, 0.1, size[1] + 0.02]} /><meshStandardMaterial color="#9aa3ad" metalness={0.8} roughness={0.25} /></mesh>
        </group>
      );
    }
    if (s.outer) {
      return (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={h / 2} castShadow receiveShadow><boxGeometry args={[size[0], h, size[1]]} /><meshStandardMaterial color={s.dark ? '#3a3f48' : C.wall} roughness={0.92} /></mesh>
          <mesh position-y={h + 0.015}><boxGeometry args={[size[0] + 0.01, 0.03, size[1] + 0.01]} /><meshStandardMaterial color={C.cap} roughness={0.7} /></mesh>
          <mesh position-y={0.06}><boxGeometry args={[size[0] + 0.02, 0.12, size[1] + 0.02]} /><meshStandardMaterial color="#e2dbd0" roughness={0.8} /></mesh>
        </group>
      );
    }
    return (
      <group key={i} position={[x, 0, z]}>
        <mesh position-y={h / 2} renderOrder={2}>
          <boxGeometry args={[size[0], h, size[1]]} />
          <meshStandardMaterial color={C.glass} transparent opacity={0.16} roughness={0.02} metalness={0.2} envMapIntensity={2.5} depthWrite={false} />
        </mesh>
        <mesh position-y={h}><boxGeometry args={[size[0] + 0.02, 0.035, size[1] + 0.02]} /><meshStandardMaterial color={C.frame} metalness={0.6} roughness={0.35} /></mesh>
        <mesh position-y={0.03}><boxGeometry args={[size[0] + 0.02, 0.06, size[1] + 0.02]} /><meshStandardMaterial color={C.frame} metalness={0.6} roughness={0.35} /></mesh>
      </group>
    );
  });
}

// ---------- Oda zeminleri ----------
const floorCache = {};
function floorTexture(style) {
  if (floorCache[style]) return floorCache[style];
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const noise = (base, amt = 10, n = 900) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * amt / 100})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } };
  let repeat = 2;
  if (style === 'checker') { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#111111' : '#f3f1ea'; g.fillRect(x * 32, y * 32, 32, 32); } repeat = 1.2; }
  else if (style === 'parquet') { noise('#5a3b22', 8); for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 64) { g.fillStyle = `hsl(25, 40%, ${22 + Math.random() * 8}%)`; g.fillRect(x + ((y / 32) % 2) * 32, y, 62, 30); } repeat = 2.5; }
  else if (style === 'dark') { noise('#16181c', 6); g.strokeStyle = 'rgba(255,255,255,0.06)'; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } }
  else if (style === 'dark-blue') { noise('#111a2b', 6); }
  else if (style === 'dark-green') { noise('#0f1d17', 6); }
  else if (style === 'neon') { g.fillStyle = '#120f22'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(168,85,247,0.55)'; g.lineWidth = 2; for (let i = 0; i <= 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } repeat = 1.5; }
  else if (style === 'soil') { noise('#6b4f36', 14, 1600); for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(86,140,70,${0.3 + Math.random() * 0.4})`; g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3); } }
  else if (style === 'grass') { noise('#7fae5c', 12, 1600); }
  else if (style === 'marble') { g.fillStyle = '#f1efea'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(120,120,130,0.25)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(Math.random() * 256, 0); g.bezierCurveTo(Math.random() * 256, 90, Math.random() * 256, 170, Math.random() * 256, 256); g.stroke(); } g.strokeStyle = 'rgba(0,0,0,0.08)'; for (let i = 0; i <= 256; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } }
  else if (style === 'terrazzo') { noise('#ece7dd', 6, 600); const cols = ['#14b8a6', '#f59e0b', '#ec4899', '#6366f1', '#94a3b8']; for (let i = 0; i < 260; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = 0.55; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 3, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1; repeat = 2; }
  else if (style === 'confetti') { noise('#efe6f7', 5, 500); const cols = ['#8e44ad', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4']; for (let i = 0; i < 160; i++) { g.save(); g.translate(Math.random() * 256, Math.random() * 256); g.rotate(Math.random() * 6); g.fillStyle = cols[i % cols.length]; g.fillRect(-4, -1.5, 8, 3); g.restore(); } repeat = 1.6; }
  else if (style === 'server') { noise('#1b1f24', 5); g.strokeStyle = 'rgba(148,163,184,0.25)'; g.lineWidth = 2; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } g.fillStyle = 'rgba(148,163,184,0.18)'; for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) for (let k = 0; k < 12; k++) g.fillRect(x + 8 + (k % 4) * 13, y + 10 + Math.floor(k / 4) * 16, 6, 6); }
  else if (style === 'tatami') { noise('#e7dcb8', 6, 700); g.strokeStyle = 'rgba(120,98,52,0.35)'; g.lineWidth = 3; for (const [x, y, w, h] of [[0, 0, 128, 256], [128, 0, 128, 128], [128, 128, 128, 128]]) g.strokeRect(x + 2, y + 2, w - 4, h - 4); repeat = 1.2; }
  else if (style === 'concrete') { noise('#9ca3af', 10, 1800); g.strokeStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.moveTo(0, 128); g.lineTo(256, 128); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke(); }
  else if (style === 'disco') { const cols = ['#db2777', '#7c3aed', '#2563eb', '#f59e0b', '#10b981']; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = cols[(x * 3 + y * 2) % cols.length]; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } repeat = 1.2; }
  else if (style === 'deck') { noise('#9a6b42', 8); for (let y = 0; y < 256; y += 21) { g.fillStyle = `hsl(28, 38%, ${34 + Math.random() * 8}%)`; g.fillRect(0, y, 256, 19); } repeat = 2; }
  else if (style.startsWith('carpet:')) { noise(style.slice(7), 7, 1400); }
  else noise('#c9c6c0', 7);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.repeat = repeat;
  floorCache[style] = t;
  return t;
}
function RoomFloor({ L, r }) {
  const w = r.x[1] - r.x[0] + 1, d = r.z[1] - r.z[0] + 1;
  const [cx, cz] = L.toWorld([center(r.x[0], r.x[1]), center(r.z[0], r.z[1])]);
  const tex = useMemo(() => { const t = floorTexture(r.floor || 'carpet:#c9c6c0').clone(); t.needsUpdate = true; t.repeat.set((w / 4) * t.userData.repeat, (d / 4) * t.userData.repeat); return t; }, [r.floor, w, d]);
  const isCourt = r.kind === 'courtyard';
  return (
    <mesh rotation-x={-Math.PI / 2} position={[cx, 0.006, cz]} receiveShadow>
      <planeGeometry args={[w + (isCourt ? 2 : 0), d + (isCourt ? 2 : 0)]} /><meshStandardMaterial map={tex} roughness={r.floor === 'marble' ? 0.3 : 0.9} />
    </mesh>
  );
}

function HallFloor({ L, r }) {
  const w = r.x[1] - r.x[0] + 1, d = r.z[1] - r.z[0] + 1;
  const stone = useStoneTexture(w, d);
  const [cx, cz] = L.toWorld([center(r.x[0], r.x[1]), center(r.z[0], r.z[1])]);
  const cp = L.hall?.carpet;
  const [kx, kz0] = cp ? L.toWorld([cp.x, cp.z0]) : [cx, cz];
  const [, kz1] = cp ? L.toWorld([cp.x, cp.z1]) : [cx, cz];
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[cx, 0.006, cz]} receiveShadow>
        <planeGeometry args={[w, d]} /><meshStandardMaterial map={stone} roughness={0.9} />
      </mesh>
      {/* kapıdan kütüphanecinin masasına uzanan kırmızı halı */}
      {cp && (
        <group>
          <mesh rotation-x={-Math.PI / 2} position={[kx, 0.012, (kz0 + kz1) / 2]} receiveShadow>
            <planeGeometry args={[1.5, kz1 - kz0]} /><meshStandardMaterial color="#6e1f1f" roughness={1} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position={[kx, 0.013, (kz0 + kz1) / 2]}>
            <planeGeometry args={[1.2, kz1 - kz0 - 0.2]} /><meshStandardMaterial color="#8a2a24" roughness={1} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function useMandalaFloor(L) {
  return useMemo(() => {
    const px = 8, c = document.createElement('canvas'); c.width = L.W * px; c.height = L.H * px;
    const g = c.getContext('2d');
    const cxp = (L.center?.[0] ?? L.W / 2) * px + px / 2, czp = (L.center?.[1] ?? L.H / 2) * px + px / 2;
    for (let z = 0; z < L.H; z++) for (let x = 0; x < L.W; x++) {
      if (L.inside && !L.inside[z][x]) continue;
      const d = yinYang(x, z) === 'dark';
      g.fillStyle = d ? ((x + z) % 2 ? '#3a3f48' : '#363b44') : ((x + z) % 2 ? '#ece7dc' : '#e6e0d3');
      g.fillRect(x * px, z * px, px, px);
    }
    // mandala halkaları ve sekiz ışın
    g.lineWidth = 2;
    for (const r of [20, 26, 32, 38, 44, 50]) { g.strokeStyle = r % 12 === 8 ? 'rgba(180,138,60,0.75)' : 'rgba(180,138,60,0.4)'; g.beginPath(); g.arc(cxp, czp, r * px, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = 'rgba(180,138,60,0.35)';
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; g.beginPath(); g.moveTo(cxp + Math.cos(a) * 18 * px, czp + Math.sin(a) * 18 * px); g.lineTo(cxp + Math.cos(a) * 56 * px, czp + Math.sin(a) * 56 * px); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }, [L]);
}
function MandalaGround({ L }) {
  const ground = useOffice((s) => s.sky.ground);
  const R = Math.max(L.W, L.H) * 0.66;
  const tex = useMemo(() => {
    const n = 2048, c = document.createElement('canvas'); c.width = n; c.height = n;
    const g = c.getContext('2d'), m = n / 2;
    // çimen: açık yeşil zemin ve hafif doku lekeleri
    let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    g.fillStyle = '#cde9ad'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 14000; i++) {
      g.fillStyle = rnd() < 0.55 ? 'rgba(92,140,64,0.16)' : 'rgba(245,250,220,0.22)';
      const s = 3 + rnd() * 7; g.fillRect(rnd() * n, rnd() * n, s, s * (0.5 + rnd()));
    }
    const ring = (r, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(m, m, r * m, 0, Math.PI * 2); g.stroke(); };
    // orman kuşağının tabanı biraz daha koyu
    g.fillStyle = 'rgba(96,140,70,0.22)'; g.beginPath(); g.arc(m, m, 0.995 * m, 0, Math.PI * 2); g.arc(m, m, 0.865 * m, 0, Math.PI * 2, true); g.fill();
    // yürüyüş halkası (krem taş)
    g.fillStyle = '#f1e9d6'; g.beginPath(); g.arc(m, m, 0.865 * m, 0, Math.PI * 2); g.arc(m, m, 0.775 * m, 0, Math.PI * 2, true); g.fill();
    // dört yol: kapılardan dışarı, kumlu taş
    {
      const unit = m / (R + 1.4), hw = 1.9 * unit, a0 = 0.68 * m;
      g.fillStyle = '#eadcbf';
      g.fillRect(m - hw, 0, hw * 2, m - a0); g.fillRect(m - hw, m + a0, hw * 2, m - a0);
      g.fillRect(0, m - hw, m - a0, hw * 2); g.fillRect(m + a0, m - hw, m - a0, hw * 2);
      g.strokeStyle = 'rgba(180,138,60,0.45)'; g.lineWidth = 3;
      for (const [x, y, w, h] of [[m - hw, 0, hw * 2, m - a0], [m - hw, m + a0, hw * 2, m - a0], [0, m - hw, m - a0, hw * 2], [m + a0, m - hw, m - a0, hw * 2]]) g.strokeRect(x, y, w, h);
    }
    // dış lotus yaprakları
    for (const [count, r0, r1, col] of [[32, 0.86, 0.99, 'rgba(150,196,120,0.55)'], [16, 0.88, 0.97, 'rgba(120,176,100,0.45)']]) {
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2, b = Math.PI / count;
        g.fillStyle = col; g.beginPath();
        g.moveTo(m + Math.cos(a - b) * r0 * m, m + Math.sin(a - b) * r0 * m);
        g.quadraticCurveTo(m + Math.cos(a) * (r1 + 0.04) * m, m + Math.sin(a) * (r1 + 0.04) * m, m + Math.cos(a + b) * r0 * m, m + Math.sin(a + b) * r0 * m);
        g.fill();
      }
    }
    ring(0.86, '#b48a3c', 6); ring(0.82, '#e9dfc7', 18); ring(0.78, '#b48a3c', 3);
    for (let k = 0; k < 64; k++) { const a = (k / 64) * Math.PI * 2; g.fillStyle = k % 2 ? '#e9dfc7' : '#b48a3c'; g.beginPath(); g.arc(m + Math.cos(a) * 0.8 * m, m + Math.sin(a) * 0.8 * m, 6, 0, Math.PI * 2); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }, []);
  return (
    <group>
      <mesh position-y={-0.32} receiveShadow><cylinderGeometry args={[R + 1.5, R + 2.2, 0.6, 128]} /><meshStandardMaterial color={ground} roughness={1} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.015} receiveShadow><circleGeometry args={[R + 1.4, 128]} /><meshStandardMaterial map={tex} color={ground} roughness={1} /></mesh>
    </group>
  );
}

function Floors({ L }) {
  const floorTex = useMandalaFloor(L);
  const theme = useOffice((s) => (s.sky.lamps > 0.5 ? 'night' : 'day'));
  const boss = useOffice((s) => s.boss);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[L.W, L.H]} />
        <meshStandardMaterial map={floorTex} transparent alphaTest={0.5} roughness={0.5} />
      </mesh>
      {L.rooms.map((r) => {
        if (r.kind === 'corridor') return null;
        const [cx] = L.toWorld([center(r.x[0], r.x[1]), 0]);
        const labelZ = L.toWorld([0, r.z[1]])[1] + 0.25;
        if (r.kind === 'archive') {
          return (
            <group key={r.id}>
              <HallFloor L={L} r={r} />
              {r.name && (
                <Html position={[cx, 0.05, labelZ]} center distanceFactor={boss ? 7 : 16} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
                  <div className={`room-label hall ${theme}`}>📜 {r.name}</div>
                </Html>
              )}
            </group>
          );
        }
        return (
          <group key={r.id}>
            <RoomFloor L={L} r={r} />
            {r.name && (
              <Html position={[cx, 0.05, labelZ]} center distanceFactor={boss ? 7 : 16} zIndexRange={[5, 0]}>
                <div className={`room-label ${theme} ${r.kind === 'skill' ? 'skill' : ''} click`} title={tr('Zoom in')} onClick={() => goRoom(r.id)}>{r.kind === 'skill' ? `✨ ${r.name}` : r.name}</div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}

// ---------- Ish stoli ----------
function Monitor({ x, rotY = 0, on, color, night, map, lift }) {
  return (
    <group position={[x, lift ? 0.42 : 0, -0.22]} rotation-y={rotY}>
      <RoundedBox args={[0.66, 0.4, 0.03]} radius={0.012} position-y={1.12} castShadow><meshStandardMaterial color={C.metal} roughness={0.4} /></RoundedBox>
      <mesh position={[0, 1.13, 0.017]}>
        <planeGeometry args={[0.62, 0.35]} />
        {map ? (
          <meshBasicMaterial map={map} toneMapped={false} />
        ) : (
          <meshStandardMaterial
            color={on ? color : night ? '#1a2a44' : C.screenOff}
            emissive={on ? color : night ? '#1a2a44' : '#000'}
            emissiveIntensity={on ? 1.1 : night ? 0.4 : 0}
            roughness={0.2}
          />
        )}
      </mesh>
      <mesh position={[0, 0.88, -0.02]}><boxGeometry args={[0.04, 0.24, 0.04]} /><meshStandardMaterial color="#9aa0a8" metalness={0.7} roughness={0.3} /></mesh>
      <mesh position={[0, 0.775, -0.02]}><boxGeometry args={[0.22, 0.012, 0.14]} /><meshStandardMaterial color="#9aa0a8" metalness={0.7} roughness={0.3} /></mesh>
    </group>
  );
}

export function OfficeChair({ color = C.chair }) {
  return (
    <group>
      <RoundedBox args={[0.56, 0.09, 0.52]} radius={0.04} position-y={0.48} castShadow><meshStandardMaterial color={color} roughness={0.8} /></RoundedBox>
      <RoundedBox args={[0.52, 0.62, 0.07]} radius={0.04} position={[0, 0.86, 0.27]} rotation-x={-0.12} castShadow><meshStandardMaterial color={color} roughness={0.8} /></RoundedBox>
      <mesh position-y={0.25}><cylinderGeometry args={[0.035, 0.035, 0.42, 10]} /><meshStandardMaterial color="#9aa0a8" metalness={0.8} roughness={0.3} /></mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[Math.sin((i / 5) * Math.PI * 2) * 0.17, 0.05, Math.cos((i / 5) * Math.PI * 2) * 0.17]} rotation-y={(i / 5) * Math.PI * 2}>
          <boxGeometry args={[0.04, 0.03, 0.34]} /><meshStandardMaterial color={C.metal} />
        </mesh>
      ))}
    </group>
  );
}

const DESK_TOP = { executive: '#4a3221', wood: '#5a3b22', dark: '#16181c', trading: '#1b1f27', gaming: '#18162a', potting: '#8a6a4a', reception: '#f4f1ec' };
function Desk({ L, id, desk, seat, rot = 0, style }) {
  const owner = useOffice((s) => Object.values(s.agents).find((a) => a.deskId === id));
  const night = useOffice((s) => s.sky.lamps > 0.5);
  const settings = useOffice((s) => s.settings);
  const vis = owner ? visibleSev(owner.state === 'panic' ? (owner.alarm?.severity ?? owner.sev) : owner.sev, settings) : null;
  const sevFill = vis ? SEV[vis].fill : null;
  const on = !!owner && (owner.state === 'working' || owner.state === 'panic');
  const term = useTerminal(owner, !!owner && style !== 'armchair' && style !== 'potting', sevFill);
  const [x, z] = L.toWorld(desk);
  const [sx, sz] = L.toWorld(seat);
  const accent = sevFill ?? (owner?.state === 'panic' ? '#ff2d3a' : owner?.color ?? '#7a8494');
  const lamp = sevFill ?? '#ffd9a0';
  const lampOn = night || !!sevFill;
  if (style === 'cushion') {
    // Aydınlanma Odası: alçak sehpa ve yumuşak bir puf
    return (
      <group>
        <group position={[x, 0, z]}>
          <RoundedBox args={[0.9, 0.06, 0.6]} radius={0.02} position-y={0.36} castShadow><meshStandardMaterial color="#a57a4c" roughness={0.6} /></RoundedBox>
          {[-0.38, 0.38].map((ax) => <mesh key={ax} position={[ax, 0.17, 0]}><boxGeometry args={[0.05, 0.34, 0.5]} /><meshStandardMaterial color="#7c5a3a" /></mesh>)}
          <mesh position={[0.2, 0.42, 0]}><cylinderGeometry args={[0.06, 0.07, 0.06, 12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          {sevFill && <mesh position={[-0.2, 0.45, 0]}><sphereGeometry args={[0.05, 10, 8]} /><meshBasicMaterial color={sevFill} toneMapped={false} /></mesh>}
        </group>
        <group position={[sx, 0, sz]}>
          <mesh position-y={0.2} castShadow><cylinderGeometry args={[0.36, 0.4, 0.4, 20]} /><meshStandardMaterial color="#e0a84a" roughness={0.95} /></mesh>
        </group>
      </group>
    );
  }
  if (style === 'armchair') {
    // terapist: masa yerine küçük yan sehpa, sandalye yerine yumuşak koltuk
    return (
      <group>
        <group position={[x, 0, z]}>
          <mesh position-y={0.5}><cylinderGeometry args={[0.28, 0.28, 0.04, 20]} /><meshStandardMaterial color="#8a5a3a" roughness={0.4} /></mesh>
          <mesh position-y={0.25}><cylinderGeometry args={[0.04, 0.16, 0.5, 10]} /><meshStandardMaterial color="#5a3b22" /></mesh>
          <mesh position={[0.05, 0.56, 0]}><boxGeometry args={[0.14, 0.08, 0.1]} /><meshStandardMaterial color="#fafafa" /></mesh>
          {sevFill && <mesh position={[-0.1, 0.6, 0]}><sphereGeometry args={[0.05, 10, 8]} /><meshBasicMaterial color={sevFill} toneMapped={false} /></mesh>}
        </group>
        <group position={[sx, 0, sz]} rotation-y={rot}>
          <RoundedBox args={[0.9, 0.4, 0.85]} radius={0.12} position-y={0.32} castShadow><meshStandardMaterial color="#b5654a" roughness={0.95} /></RoundedBox>
          <RoundedBox args={[0.9, 0.7, 0.22]} radius={0.1} position={[0, 0.72, 0.34]} castShadow><meshStandardMaterial color="#b5654a" roughness={0.95} /></RoundedBox>
          {[-0.42, 0.42].map((ax) => <RoundedBox key={ax} args={[0.16, 0.5, 0.8]} radius={0.07} position={[ax, 0.5, 0.02]}><meshStandardMaterial color="#a0563d" roughness={0.95} /></RoundedBox>)}
        </group>
      </group>
    );
  }
  const top = DESK_TOP[style] ?? C.deskTop;
  const legs = style === 'potting' || style === 'wood' || style === 'executive' ? '#3e2814' : C.metal;
  return (
    <group>
      <group position={[x, 0, z]} rotation-y={rot}>
        <RoundedBox args={[style === 'executive' ? 2.0 : 1.7, 0.05, 0.85]} radius={0.02} position-y={0.75} castShadow receiveShadow><meshStandardMaterial color={top} roughness={style === 'dark' ? 0.3 : 0.4} /></RoundedBox>
        {[-0.78, 0.78].map((lx) => (
          <mesh key={lx} position={[lx, 0.37, 0]} castShadow><boxGeometry args={[0.05, 0.74, 0.72]} /><meshStandardMaterial color={legs} roughness={0.5} /></mesh>
        ))}
        {style === 'potting' ? (
          <group>
            {[-0.5, 0, 0.5].map((px, i) => (
              <group key={px} position={[px, 0.78, -0.15]}>
                <mesh position-y={0.09}><cylinderGeometry args={[0.1, 0.08, 0.18, 14]} /><meshStandardMaterial color="#c2703d" /></mesh>
                <mesh position-y={0.25}><icosahedronGeometry args={[0.11, 1]} /><meshStandardMaterial color={['#4d9e4a', '#f472b6', '#facc15'][i]} roughness={0.8} /></mesh>
              </group>
            ))}
            <mesh position={[0.2, 0.79, 0.2]}><boxGeometry args={[0.3, 0.02, 0.2]} /><meshStandardMaterial color="#e7e1d6" /></mesh>
          </group>
        ) : (
          <>
            <Monitor x={-0.34} rotY={0.12} on={on} color={accent} night={night} map={owner ? term : null} />
            <Monitor x={0.34} rotY={-0.12} on={on} color={accent} night={night} />
            {(style === 'trading' || style === 'gaming') && <Monitor x={0} rotY={0} on={on} color={style === 'gaming' ? '#a855f7' : '#22c55e'} night={night} lift />}
            <RoundedBox args={[0.46, 0.018, 0.15]} radius={0.006} position={[0, 0.785, 0.16]}><meshStandardMaterial color={style === 'gaming' ? '#7c3aed' : '#e4e6ea'} emissive={style === 'gaming' ? '#7c3aed' : '#000'} emissiveIntensity={style === 'gaming' ? 0.6 : 0} /></RoundedBox>
            <group position={[-0.72, 0.775, -0.25]}>
              <mesh position-y={0.2}><cylinderGeometry args={[0.012, 0.012, 0.4, 6]} /><meshStandardMaterial color={C.metal} /></mesh>
              <mesh position={[0.08, 0.4, 0.05]} rotation-z={-0.5}>
                <coneGeometry args={[0.07, 0.1, 16, 1, true]} />
                <meshStandardMaterial color={C.metal} emissive={lampOn ? lamp : '#000'} emissiveIntensity={lampOn ? (sevFill ? 2.2 : 1.5) : 0} side={THREE.DoubleSide} />
              </mesh>
            </group>
            <mesh position={[0.68, 0.82, 0.05]}><cylinderGeometry args={[0.04, 0.035, 0.09, 12]} /><meshStandardMaterial color={accent} /></mesh>
            {style === 'gaming' && <GamingTower />}
            {style === 'executive' && <mesh position={[0.6, 0.79, 0.15]}><boxGeometry args={[0.22, 0.03, 0.3]} /><meshStandardMaterial color="#1b1f27" /></mesh>}
          </>
        )}
      </group>
      <group position={[sx, 0, sz]} rotation-y={rot}><OfficeChair color={style === 'gaming' ? '#7c3aed' : style === 'dark' ? '#0b0c0f' : style === 'executive' ? '#3e2814' : C.chair} /></group>
    </group>
  );
}

function GamingTower() {
  const mat = useRef();
  useFrame(() => { if (mat.current) mat.current.color.setHSL((performance.now() / 4000) % 1, 0.9, 0.55); });
  return (
    <group position={[1.15, 0, -0.1]}>
      <mesh position-y={0.32}><boxGeometry args={[0.24, 0.64, 0.5]} /><meshStandardMaterial color="#0d0d14" metalness={0.4} /></mesh>
      <mesh position={[-0.125, 0.32, 0]}><planeGeometry args={[0.46, 0.58]} /><meshBasicMaterial ref={mat} transparent opacity={0.6} toneMapped={false} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

// ---------- Majlis xonasi ----------
function Meeting({ L }) {
  const night = useOffice((s) => s.sky.lamps > 0.5);
  const m = L.meeting;
  if (!m.table) return null;
  const [x, z] = L.toWorld([center(...m.table.x), center(...m.table.z)]);
  const [scx, scz] = L.toWorld([m.screen.x, m.screen.z]);
  return (
    <group>
      <RoundedBox args={[m.table.x[1] - m.table.x[0] + 0.6, 0.07, m.table.z[1] - m.table.z[0] + 1.1]} radius={0.03} position={[x, 0.75, z]} castShadow receiveShadow><meshStandardMaterial color={C.oak} roughness={0.45} /></RoundedBox>
      {[-1, 1].map((sg) => <mesh key={sg} position={[x + sg * ((m.table.x[1] - m.table.x[0]) / 2 - 0.4), 0.37, z]} castShadow><boxGeometry args={[0.08, 0.74, 1.6]} /><meshStandardMaterial color={C.metal} /></mesh>)}
      {m.seats.map((s, i) => {
        const [sx, sz] = L.toWorld(s);
        const back = s[1] < m.table.z[0] ? -1 : 1;
        return (
          <group key={i} position={[sx, 0, sz]}>
            <RoundedBox args={[0.5, 0.1, 0.48]} radius={0.05} position-y={0.47} castShadow><meshStandardMaterial color="#d97a4a" roughness={0.85} /></RoundedBox>
            <RoundedBox args={[0.48, 0.42, 0.07]} radius={0.04} position={[0, 0.74, back * 0.24]} castShadow><meshStandardMaterial color="#d97a4a" roughness={0.85} /></RoundedBox>
            <mesh position-y={0.22}><cylinderGeometry args={[0.03, 0.12, 0.44, 10]} /><meshStandardMaterial color={C.metal} /></mesh>
          </group>
        );
      })}
      <group position={[scx, 0, scz + 0.18]}>
        <RoundedBox args={[2.6, 1.0, 0.06]} radius={0.02} position-y={0.95} castShadow><meshStandardMaterial color={C.metal} /></RoundedBox>
        <mesh position={[0, 0.95, 0.032]}><planeGeometry args={[2.48, 0.88]} /><meshStandardMaterial color="#2b5cab" emissive="#3a72d6" emissiveIntensity={night ? 1.2 : 0.55} /></mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[-0.8 + i * 0.5, 0.78 + (i % 2) * 0.12, 0.035]}><planeGeometry args={[0.32, 0.3 + (i % 3) * 0.12]} /><meshBasicMaterial color="#9ecbff" transparent opacity={0.7} /></mesh>
        ))}
      </group>
    </group>
  );
}

// ---------- Dam olish xonasi ----------
function Lounge({ L }) {
  const night = useOffice((s) => s.sky.lamps > 0.5);
  const lo = L.lounge;
  if (!lo.couch) return null;
  const [x, z] = L.toWorld([center(...lo.couch.x), lo.couch.z]);
  const [kx, kz] = L.toWorld(lo.coffee);
  const [tx, tz] = L.toWorld([center(...lo.coffeeTable.x), lo.coffeeTable.z]);
  return (
    <group>
      <group position={[x, 0, z + 0.1]}>
        <RoundedBox args={[5, 0.32, 0.95]} radius={0.08} position-y={0.24} castShadow receiveShadow><meshStandardMaterial color="#56606e" roughness={0.95} /></RoundedBox>
        <RoundedBox args={[5, 0.55, 0.25]} radius={0.1} position={[0, 0.6, 0.36]} castShadow><meshStandardMaterial color="#56606e" roughness={0.95} /></RoundedBox>
        {[-2.45, 2.45].map((ax) => <RoundedBox key={ax} args={[0.22, 0.5, 0.95]} radius={0.08} position={[ax, 0.38, 0]} castShadow><meshStandardMaterial color="#4a5260" roughness={0.95} /></RoundedBox>)}
        {[-1.6, -0.55, 0.55, 1.6].map((cx, i) => (
          <RoundedBox key={cx} args={[0.95, 0.14, 0.72]} radius={0.06} position={[cx, 0.46, -0.08]} castShadow><meshStandardMaterial color={i % 2 ? '#e0a03a' : '#6b7685'} roughness={0.95} /></RoundedBox>
        ))}
      </group>
      <group position={[tx, 0, tz]}>
        <mesh position-y={0.38} castShadow receiveShadow><cylinderGeometry args={[0.75, 0.75, 0.05, 40]} /><meshStandardMaterial color={C.oak} roughness={0.4} /></mesh>
        <mesh position-y={0.18}><cylinderGeometry args={[0.06, 0.25, 0.36, 16]} /><meshStandardMaterial color={C.metal} /></mesh>
        <mesh position={[0.2, 0.44, 0.05]}><cylinderGeometry args={[0.05, 0.04, 0.08, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
        <mesh position={[-0.25, 0.43, -0.1]} rotation-y={0.4}><boxGeometry args={[0.3, 0.04, 0.22]} /><meshStandardMaterial color="#d9534f" /></mesh>
      </group>
      {lo.beanBags.map((b, i) => {
        const [bx, bz] = L.toWorld(b);
        return <mesh key={i} position={[bx, 0.25, bz]} scale={[1, 0.62, 1]} castShadow><sphereGeometry args={[0.42, 24, 18]} /><meshStandardMaterial color={i ? '#3f8f7a' : '#c0574b'} roughness={1} /></mesh>;
      })}
      {lo.tv && (
        <group position={[L.toWorld([lo.tv.x, lo.tv.z])[0] + 0.12, 0, L.toWorld([lo.tv.x, lo.tv.z])[1]]} rotation-y={Math.PI / 2}>
          <RoundedBox args={[1.9, 0.95, 0.05]} radius={0.015} position-y={0.95} castShadow><meshStandardMaterial color={C.metal} /></RoundedBox>
          <mesh position={[0, 0.95, 0.027]}><planeGeometry args={[1.82, 0.87]} /><meshStandardMaterial color="#1d3b2f" emissive="#2f9e64" emissiveIntensity={night ? 0.8 : 0.35} /></mesh>
        </group>
      )}
      <group position={[kx, 0, kz]}>
        <RoundedBox args={[0.95, 0.9, 0.7]} radius={0.03} position-y={0.45} castShadow><meshStandardMaterial color="#f2f2f0" roughness={0.4} /></RoundedBox>
        <RoundedBox args={[0.97, 0.04, 0.72]} radius={0.01} position-y={0.92}><meshStandardMaterial color={C.oak} /></RoundedBox>
        <RoundedBox args={[0.38, 0.42, 0.34]} radius={0.04} position={[0, 1.15, -0.05]} castShadow><meshStandardMaterial color="#2a2e36" metalness={0.3} roughness={0.4} /></RoundedBox>
        <mesh position={[0, 1.24, 0.123]}><planeGeometry args={[0.2, 0.08]} /><meshStandardMaterial color="#5ee0a0" emissive="#5ee0a0" emissiveIntensity={0.9} /></mesh>
      </group>
    </group>
  );
}

function Plants({ L }) {
  const pot = useMemo(() => new THREE.CylinderGeometry(0.23, 0.17, 0.46, 32), []);
  const potMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ece7df', roughness: 0.45 }), []);
  const soil = useMemo(() => new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24), []);
  const soilMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4a3626', roughness: 1 }), []);
  const leaf = useMemo(() => new THREE.IcosahedronGeometry(0.3, 4), []);
  const leafMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5aa166', roughness: 0.75 }), []);
  const leaf2Mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3f8350', roughness: 0.75 }), []);
  const leaf3Mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#79b86e', roughness: 0.75 }), []);
  const parts = [
    [pot, potMat, 0.23, [1, 1, 1]], [soil, soilMat, 0.45, [1, 1, 1]],
    [leaf, leaf2Mat, 0.78, [1.05, 1.25, 1.05]], [leaf, leafMat, 1.12, [0.85, 1.05, 0.85]],
    [leaf, leaf3Mat, 1.4, [0.55, 0.75, 0.55]],
  ];
  return parts.map(([g, m, y, s], k) => <Instanced key={`${k}-${L.key}`} L={L} cells={L.plants} geometry={g} material={m} y={y} scale={s} />);
}

function Instanced({ L, cells, geometry, material, y = 0, scale = [1, 1, 1] }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    cells.forEach((c, i) => {
      const [x, z] = L.toWorld(c);
      m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 1.3, 0)), new THREE.Vector3(...scale));
      ref.current.setMatrixAt(i, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [cells, y, scale, L]);
  return <instancedMesh ref={ref} args={[geometry, material, cells.length]} castShadow receiveShadow />;
}

function RoomLights({ L }) {
  const lamps = useOffice((s) => Math.round(s.sky.lamps * 20) / 20);
  const alarm = useOffice((s) => s.alarm?.level ?? 0);
  if (lamps < 0.05) return null;
  const col = alarm ? ALARM_COLOR[alarm] : '#ffd9a8';
  return L.rooms.filter((r) => !['archive', 'corridor', 'skill', 'courtyard'].includes(r.kind)).map((r) => {
    const [cx, cz] = L.toWorld([center(r.x[0], r.x[1]), center(r.z[0], r.z[1])]);
    return <pointLight key={r.id} position={[cx, 3.4, cz]} intensity={9 * lamps} distance={10} decay={1.6} color={col} />;
  });
}

// Alarm ışıkları: sarıda sabit, turuncuda yavaş, kırmızıda hızlı yanıp söner. Kırmızıda bahçenin merkezi de yanar.
function AlarmLights({ L }) {
  const alarm = useOffice((s) => s.alarm?.level ?? 0);
  const refs = useRef([]);
  const spots = useMemo(() => {
    const list = [L.center ?? [L.W / 2, L.H / 2]];
    if (L.crisis?.center) list.push(L.crisis.center);
    if (L.hall) list.push([(L.hall.x0 + L.hall.x1) / 2, (L.hall.z0 + L.hall.z1) / 2]);
    const c = L.roomOf('canteen'); if (c) list.push([(c.x[0] + c.x[1]) / 2, (c.z[0] + c.z[1]) / 2]);
    return list.map((p) => L.toWorld(p));
  }, [L]);
  useFrame(() => {
    const t = performance.now();
    const k = alarm === 3 ? 0.5 + 0.5 * Math.sin(t / 140) : alarm === 2 ? 0.6 + 0.4 * Math.sin(t / 420) : 1;
    refs.current.forEach((l) => { if (l) l.intensity = alarm ? (alarm === 3 ? 60 : alarm === 2 ? 35 : 18) * k : 0; });
  });
  if (!alarm) return null;
  return spots.map(([x, z], i) => <pointLight key={i} ref={(el) => { refs.current[i] = el; }} position={[x, 5, z]} color={ALARM_COLOR[alarm]} distance={alarm === 3 ? 60 : 28} decay={1.2} />);
}

function Ground({ L }) {
  const ground = useOffice((s) => s.sky.ground);
  return (
    <RoundedBox args={[L.W + 3, 0.6, L.H + 3]} radius={0.25} position-y={-0.31} receiveShadow>
      <meshStandardMaterial color={ground} roughness={1} />
    </RoundedBox>
  );
}

export default function Office() {
  const L = useOffice((s) => s.layout);
  return (
    <group>
      <RoomLights L={L} />
      <Windows L={L} />
      <MandalaGround L={L} key={`g${L.W}`} />
      <AlarmLights L={L} />
      <Floors L={L} />
      <Walls L={L} />
      {Object.entries(L.desks).map(([id, d]) => <Desk key={`${id}`} L={L} id={id} {...d} />)}
      <Meeting L={L} />
      <Lounge L={L} />
      {L.decor.map((d, i) => <Decor key={`${L.key}-${i}`} L={L} item={d} />)}
      <Plants L={L} />
      <Portal3D L={L} />
      <Cats L={L} />
      <Dogs L={L} />
      <Nature />
      <Lineup />
    </group>
  );
}
