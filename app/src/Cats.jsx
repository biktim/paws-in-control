// Ofis kedileri: odaları dolaşır, sorunu olan bir agent varsa koşup yanına oturur ve haber verir,
// arada dinlenme odasında uyurlar. Yalnızca görsel bir bekçilik — asıl kontrolü güvenlik agent'ı yapar.
// İsimler ve renkler .agent-office.json içindeki "cats" alanından değiştirilebilir.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useOffice, positions } from './store.js';
import { findPath } from './pathfinding.js';
import { rank } from './severity.js';
import { tr } from './i18n.js';

export const DEFAULT_CATS = [
  { name: 'Duman', color: '#8a8f98', belly: '#c9ccd1', eyes: '#9ee37d' },
  { name: 'Tarçın', color: '#d9822b', belly: '#f1c08a', eyes: '#f5d142', stripes: '#a85a17' },
  { name: 'Pamuk', color: '#f4f1ea', belly: '#ffffff', eyes: '#7cc7ff' },
];
const SPEED = 1.7; // hücre/sn
export const catPos = new Map(); // kedi adı → konum (yaralı kediye ve köpeklere)
const claimed = new Map(); // agentId -> kedi adı (aynı soruna iki kedi koşmasın)
// ara ara tüm kediler bir anda dağılır ve ortalığı kolaçan eder ("zoomies")
let scatterId = 0;
(function scheduleScatter() { setTimeout(() => { scatterId++; scheduleScatter(); }, 110000 + Math.random() * 130000); })();
export const triggerScatter = () => { scatterId++; };
const visited = new Map(); // agentId -> son ziyaret zamanı

const rnd = (a, b) => a + Math.random() * (b - a);
// Kedinin ilgilenmesi gereken sorunlar: henüz başka kedi gitmemiş ve son 45 sn'de ziyaret edilmemiş
const troubleList = (O) => Object.values(O.agents)
  .filter((a) => a.state === 'panic' || a.down || rank(a.sev ?? 'info') >= 2)
  .filter((a) => !claimed.has(a.id) && (!visited.get(a.id) || Date.now() - visited.get(a.id) > 45_000))
  .sort((x, y) => rank(y.sev ?? 'info') - rank(x.sev ?? 'info'));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function freeCellIn(L, room, tries = 30) {
  for (let i = 0; i < tries; i++) {
    const x = Math.round(rnd(room.x[0] + 1, room.x[1] - 1));
    const z = Math.round(rnd(room.z[0] + 1, room.z[1] - 1));
    if (L.isFree(x, z)) return [x, z];
  }
  return null;
}
function nearFree(L, [x, z]) {
  const opts = [[1, 1], [-1, 1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1], [2, 1], [-2, 1]];
  for (const [dx, dz] of opts) if (L.isFree(Math.round(x + dx), Math.round(z + dz))) return [Math.round(x + dx), Math.round(z + dz)];
  return null;
}

function CatModel({ cat, pose }) {
  const body = useRef(), head = useRef(), tail = useRef(), legs = [useRef(), useRef(), useRef(), useRef()];
  useFrame(() => {
    const t = performance.now() / 1000;
    const { mode, moving } = pose.current;
    const sit = mode === 'sit' || mode === 'alert';
    const sleep = mode === 'sleep';
    if (body.current) {
      body.current.position.y = sleep ? 0.11 : sit ? 0.2 : 0.2 + (moving ? Math.abs(Math.sin(t * 12)) * 0.015 : 0);
      body.current.rotation.x = sit ? -0.55 : 0;
      body.current.scale.set(1, sleep ? 0.8 : 1, sleep ? 0.85 : 1);
    }
    if (head.current) {
      head.current.position.set(0, sleep ? 0.15 : sit ? 0.42 : 0.31, sleep ? 0.2 : sit ? 0.12 : 0.24);
      head.current.rotation.y = mode === 'alert' ? Math.sin(t * 3) * 0.35 : sleep ? 0.6 : Math.sin(t * 0.7) * 0.15;
      head.current.rotation.x = sleep ? 0.5 : 0;
    }
    if (tail.current) {
      tail.current.rotation.x = mode === 'alert' ? -1.2 + Math.sin(t * 9) * 0.15 : sleep ? 0.9 : -0.5 + Math.sin(t * 2.4) * 0.25;
      tail.current.rotation.y = sleep ? 1.4 : Math.sin(t * (moving ? 6 : 2)) * 0.4;
      tail.current.position.y = sleep ? 0.12 : sit ? 0.1 : 0.24;
    }
    legs.forEach((l, i) => {
      if (!l.current) return;
      const front = i < 2;
      l.current.visible = !sleep;
      const swing = moving ? Math.sin(t * 12 + (i % 2 ? Math.PI : 0) + (front ? 0 : Math.PI / 2)) * 0.6 : 0;
      l.current.rotation.x = sit && !front ? -1.3 : swing;
      l.current.position.y = sit && !front ? 0.06 : 0.12;
    });
  });
  const fur = cat.color, belly = cat.belly ?? cat.color;
  return (
    <group scale={0.95}>
      <group ref={body}>
        <mesh castShadow rotation-x={Math.PI / 2}><capsuleGeometry args={[0.1, 0.26, 6, 14]} /><meshStandardMaterial color={fur} roughness={0.95} /></mesh>
        <mesh position={[0, -0.05, 0.02]} rotation-x={Math.PI / 2} scale={[0.8, 1, 0.6]}><capsuleGeometry args={[0.08, 0.2, 6, 12]} /><meshStandardMaterial color={belly} roughness={0.95} /></mesh>
        {cat.stripes && [-0.1, 0, 0.1].map((z) => (
          <mesh key={z} position={[0, 0.02, z]} rotation-x={Math.PI / 2}><torusGeometry args={[0.1, 0.012, 6, 16, Math.PI]} /><meshStandardMaterial color={cat.stripes} /></mesh>
        ))}
      </group>
      <group ref={head} position={[0, 0.31, 0.24]}>
        <mesh castShadow><sphereGeometry args={[0.095, 18, 14]} /><meshStandardMaterial color={fur} roughness={0.95} /></mesh>
        <mesh position={[0, -0.03, 0.06]} scale={[1, 0.7, 0.8]}><sphereGeometry args={[0.05, 12, 10]} /><meshStandardMaterial color={belly} roughness={0.95} /></mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.055, 0.085, 0]} rotation-z={-s * 0.3}><coneGeometry args={[0.035, 0.075, 4]} /><meshStandardMaterial color={fur} /></mesh>
            <mesh position={[s * 0.055, 0.08, 0.008]} rotation-z={-s * 0.3}><coneGeometry args={[0.02, 0.05, 4]} /><meshStandardMaterial color="#e8a0a8" /></mesh>
            <mesh position={[s * 0.035, 0.015, 0.083]} scale={[1, 1.3, 0.6]}><sphereGeometry args={[0.016, 10, 8]} /><meshBasicMaterial color={cat.eyes ?? '#9ee37d'} /></mesh>
            <mesh position={[s * 0.035, 0.015, 0.09]} scale={[0.35, 1.2, 0.5]}><sphereGeometry args={[0.012, 8, 6]} /><meshBasicMaterial color="#111" /></mesh>
          </group>
        ))}
        <mesh position={[0, -0.012, 0.096]}><sphereGeometry args={[0.012, 8, 6]} /><meshStandardMaterial color="#e57f8f" /></mesh>
      </group>
      <group ref={tail} position={[0, 0.24, -0.22]}>
        <mesh position={[0, 0, -0.13]} rotation-x={Math.PI / 2}><capsuleGeometry args={[0.022, 0.24, 4, 8]} /><meshStandardMaterial color={cat.stripes ?? fur} roughness={0.95} /></mesh>
      </group>
      {[[-0.06, 0.15], [0.06, 0.15], [-0.06, -0.15], [0.06, -0.15]].map(([x, z], i) => (
        <group key={i} ref={legs[i]} position={[x, 0.12, z]}>
          <mesh position-y={-0.06}><cylinderGeometry args={[0.024, 0.022, 0.13, 8]} /><meshStandardMaterial color={fur} roughness={0.95} /></mesh>
          <mesh position={[0, -0.12, 0.01]}><sphereGeometry args={[0.026, 8, 6]} /><meshStandardMaterial color={belly} /></mesh>
        </group>
      ))}
    </group>
  );
}

function Cat({ cat, index, L }) {
  const root = useRef();
  const pose = useRef({ mode: 'sit', moving: false });
  const st = useRef(null);
  const [bubble, setBubble] = useState(null);
  const boss = useOffice((s) => s.boss);
  const cinema = useOffice((s) => s.cinema);

  // yerleşim değişince kediler dinlenme odasından başlar
  useEffect(() => {
    const beds = L.lounge.catBeds ?? L.lounge.spots ?? [[2, 17]];
    const start = beds[index % beds.length];
    st.current = { x: start[0], z: start[1], rot: Math.random() * 6, path: [], i: 0, mode: 'sleep', until: performance.now() + rnd(1500, 5000) + index * 1200, purpose: null, target: null, seenScatter: scatterId };
    for (const [k, v] of claimed) if (v === cat.name) claimed.delete(k);
  }, [L, index, cat.name]);

  const say = (text, ms = 4000) => {
    setBubble(text);
    clearTimeout(st.current?.bubbleTimer);
    if (st.current) st.current.bubbleTimer = setTimeout(() => setBubble(null), ms);
  };

  const decide = () => {
    const s = st.current;
    const O = useOffice.getState();
    const now = performance.now();
    if (s.purpose === 'alert' && s.target) claimed.delete(s.target);
    s.purpose = null; s.target = null;
    // 0) kediler korkuluktur: biri yaralandıysa o yatar, öbürleri yanına koşar
    const hurt = O.catHurt;
    if (hurt?.name === cat.name) { s.path = []; s.mode = 'sleep'; s.purpose = 'hurt'; s.until = now + 5000; say('🩹', 5200); return; }
    if (hurt && catPos.get(hurt.name)) {
      const goal = nearFree(L, catPos.get(hurt.name));
      if (goal && Math.hypot(goal[0] - s.x, goal[1] - s.z) > 1.5) { s.purpose = 'guard'; return walkTo(goal); }
      s.mode = 'alert'; s.until = now + 4000; say('😿', 3000); return;
    }
    // 🪤 tuzak: tuzağı kuran kedi yakalanan karakterin yanına koşar ve bir süre başında bekler
    const caught = O.catCatch;
    if (caught?.name === cat.name && Date.now() - caught.at < 90_000) {
      const p = positions[caught.actor];
      const goal = p && nearFree(L, [p.x, p.z]);
      if (goal && Math.hypot(goal[0] - s.x, goal[1] - s.z) > 1.5) { s.purpose = 'alert'; say('🪤', 2500); return walkTo(goal); }
      s.mode = 'alert'; s.until = now + 6000; say(tr('🪤 Caught you!'), 4000); return;
    }
    // kırmızı alarmda kediler de bahçedeki halkaya gelir
    if ((O.alarm?.level ?? 0) >= 3 && L.garden?.gather?.length) {
      const g = L.garden.gather[(index * 9 + 4) % L.garden.gather.length];
      const goal = nearFree(L, [g[0] + (index - 1), g[1] + 1]);
      if (goal && Math.hypot(goal[0] - s.x, goal[1] - s.z) > 1.5) { s.purpose = 'meeting'; return walkTo(goal); }
    }
    // 1) sorunu olan biri var mı?
    const trouble = troubleList(O);
    if (trouble.length) {
      const a = trouble[0];
      const p = positions[a.id];
      const goal = p && nearFree(L, [p.x, p.z]);
      if (goal) {
        claimed.set(a.id, cat.name);
        s.purpose = 'alert'; s.target = a.id;
        return walkTo(goal);
      }
    }
    // 2) toplantı varsa kediler de katılır
    if (O.meeting && Math.random() < 0.7) {
      const room = L.rooms.find((r) => r.kind === 'canteen' || r.kind === 'meeting');
      const cell = room && freeCellIn(L, room);
      if (cell) { s.purpose = 'meeting'; return walkTo(cell); }
    }
    // 3) uyku
    if (Math.random() < 0.18) {
      const beds = L.lounge.catBeds ?? L.lounge.spots;
      const bed = beds[index % beds.length];
      s.purpose = 'sleep';
      return walkTo(bed);
    }
    // 3) devriye: rastgele bir oda
    const rooms = L.rooms.filter((r) => r.kind !== 'corridor');
    for (let k = 0; k < 6; k++) {
      const room = pick(rooms);
      const cell = freeCellIn(L, room);
      if (cell) { s.purpose = 'patrol'; s.target = room.id; return walkTo(cell); }
    }
    s.mode = 'sit'; s.until = now + 3000;
  };

  const walkTo = (goal) => {
    const s = st.current;
    const path = findPath(L, [Math.round(s.x), Math.round(s.z)], goal);
    if (!path || !path.length) { s.mode = 'sit'; s.until = performance.now() + 2000; return; }
    s.path = path; s.i = 0; s.mode = 'walk';
  };

  const arrived = () => {
    const s = st.current;
    const now = performance.now();
    const O = useOffice.getState();
    if (s.purpose === 'alert' && s.target) {
      const a = O.agents[s.target];
      visited.set(s.target, Date.now());
      const desk = a && L.desks[a.deskId];
      const room = desk ? L.roomOf(desk.room) : null;
      const text = desk?.post ? tr('Meow! Trouble at the door') : tr('Meow! Trouble in {room}', { room: room?.name || a?.title || a?.name || '' });
      if (a) {
        say(`🐾 ${text}`, 5500);
        O.notice(`🐈 ${cat.name}`, cat.color === '#f4f1ea' ? '#cbd5e1' : cat.color, `${text} (${a.name})`, 'minor');
      }
      s.mode = 'alert'; s.until = now + rnd(6000, 9000);
      return;
    }
    if (s.purpose === 'guard') { s.mode = 'alert'; s.until = now + rnd(4000, 6000); say('🐾😿', 3000); return; }
    if (s.purpose === 'sleep') { s.mode = 'sleep'; s.until = now + rnd(15000, 30000); say('💤', 3000); return; }
    if (s.purpose === 'meeting') { s.mode = 'sit'; s.until = now + rnd(8000, 15000); if (Math.random() < 0.4) say('😺', 2000); return; }
    if (s.purpose === 'scatter') { s.mode = 'sit'; s.until = now + rnd(2000, 5000); if (Math.random() < 0.5) say('👀', 1800); return; }
    if (s.purpose === 'patrol' && Math.random() < 0.12) {
      const room = L.roomOf(s.target);
      if (room?.name) say(`🐾 ${tr('All quiet in {room}', { room: room.name })}`, 2500);
    }
    s.mode = 'sit'; s.until = now + rnd(3500, 9000);
  };

  useFrame((_, dtRaw) => {
    const s = st.current;
    if (!s || !root.current) return;
    const dt = Math.min(dtRaw, 0.5);
    let moving = false;
    catPos.set(cat.name, [Math.round(s.x), Math.round(s.z)]);
    const hurtNow = useOffice.getState().catHurt;
    if (hurtNow?.name === cat.name && s.purpose !== 'hurt') { s.path = []; s.i = 0; decide(); }
    else if (!hurtNow && s.purpose === 'hurt') { s.purpose = null; s.mode = 'sit'; s.until = performance.now() + 1500; say('😺', 2500); }
    const catchNow = useOffice.getState().catCatch;
    if (catchNow?.name === cat.name && s.lastCatch !== catchNow.at) { s.lastCatch = catchNow.at; s.path = []; s.i = 0; s.mode = 'sit'; decide(); }
    if (s.mode === 'walk') {
      let budget = SPEED * (s.purpose === 'alert' ? 1.8 : s.purpose === 'scatter' ? 2.6 : 1) * dt;
      while (budget > 0 && s.i < s.path.length) {
        const [tx, tz] = s.path[s.i];
        const dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
        if (d <= budget) { s.x = tx; s.z = tz; s.i++; budget -= d; }
        else {
          s.x += (dx / d) * budget; s.z += (dz / d) * budget; budget = 0;
          let diff = Math.atan2(dx, dz) - s.rot;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          s.rot += diff * Math.min(1, dt * 10);
          moving = true;
        }
      }
      if (s.i >= s.path.length) arrived();
    } else if (performance.now() > s.until) {
      decide();
    } else if (s.seenScatter !== scatterId && s.mode !== 'alert') {
      // dağılma anı: rastgele uzak bir köşeye koş
      s.seenScatter = scatterId;
      const rooms = L.rooms.filter((r) => r.kind !== 'corridor');
      for (let k = 0; k < 8; k++) {
        const cell = Math.random() < 0.4 ? [Math.round(rnd(2, L.gridW - 3)), Math.round(rnd(2, L.H - 3))] : freeCellIn(L, pick(rooms));
        if (cell && L.isFree(...cell) && Math.hypot(cell[0] - s.x, cell[1] - s.z) > 15) { s.purpose = 'scatter'; say('💨', 1500); walkTo(cell); break; }
      }
    } else if (s.mode !== 'alert' && performance.now() - (s.lastScan ?? 0) > 1000 + index * 150) {
      // uyuyan ya da oturan kedi yeni bir sorunu fark edince hemen kalkar
      s.lastScan = performance.now();
      if (troubleList(useOffice.getState()).length) decide();
    }
    pose.current.mode = s.mode === 'walk' ? 'idle' : s.mode;
    pose.current.moving = moving;
    const [wx, wz] = L.toWorld([s.x, s.z]);
    root.current.position.set(wx + (index - 1) * 0.12, 0, wz);
    if (s.mode === 'walk' && s.purpose === 'scatter' && Math.random() < 0.002) say('💨', 900);
    root.current.rotation.y = s.rot;
  });

  const poke = (e) => { e.stopPropagation(); say(pick(['Miyav 🐾', 'Mrrr… 😺', 'Prrr 💛', 'Miyav?']), 2000); };

  return (
    <group ref={root} onClick={poke}>
      <CatModel cat={cat} pose={pose} />
      <Html position={[0, 0.75, 0]} center distanceFactor={boss || cinema ? 5 : 13} zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
        <div className="tag-wrap cat">
          {bubble && <div className="bubble cat-bubble">{bubble}</div>}
          <div className="tag cat-tag">🐈 {cat.name}</div>
        </div>
      </Html>
    </group>
  );
}

export default function Cats({ L }) {
  const custom = useOffice((s) => s.office?.cats);
  const cats = useMemo(() => {
    const list = Array.isArray(custom) && custom.length ? custom : DEFAULT_CATS;
    return list.slice(0, 6).map((c, i) => ({ ...DEFAULT_CATS[i % DEFAULT_CATS.length], ...c }));
  }, [custom]);
  if (!L.lounge?.spots) return null;
  return cats.map((c, i) => <Cat key={`${c.name}-${i}`} cat={c} index={i} L={L} />);
}
