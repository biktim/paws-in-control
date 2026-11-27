// Ofis köpekleri Max ile Duke: John Wick'in çevresinde dolaşırlar, hep yan yana yürürler.
// Kedilerle araları mükemmel: ara ara bir kediye uğrar, yaralı bir kedi olursa yanına koşarlar.
// Kırmızı alarmda onlar da bahçedeki halkaya gelir. Alt kata (gizli oda) inmezler.
// İsimler ve renkler .agent-office.json içindeki "dogs" alanından değiştirilebilir.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useOffice, positions } from './store.js';
import { findPath } from './pathfinding.js';
import { catPos } from './Cats.jsx';

export const DEFAULT_DOGS = [
  { name: 'Max', size: 0.8, color: '#3b3028', belly: '#c9a27a', ears: 'up' },
  { name: 'Duke', size: 1.25, color: '#d9c7a8', belly: '#f5efe4', ears: 'down' },
];
const SPEED = 1.9; // hücre/sn
const pack = { goal: null, purpose: null, n: 0 }; // önden giden karar verir, öbürü hemen yanında yürür
const dogPos = new Map();
if (typeof window !== 'undefined') window.__dogPos = dogPos; // testler için
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function freeCellIn(L, room, tries = 30) {
  for (let i = 0; i < tries; i++) {
    const x = Math.round(rnd(room.x[0] + 1, room.x[1] - 1));
    const z = Math.round(rnd(room.z[0] + 1, room.z[1] - 1));
    if (L.isFree(x, z)) return [x, z];
  }
  return null;
}
function nearFree(L, [x, z], spread = 1) {
  const opts = [[1, 1], [-1, 1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1], [2, 1], [-2, 1], [2, 0], [-2, 0], [0, 2]];
  for (const [dx, dz] of opts) {
    const p = [Math.round(x + dx * spread), Math.round(z + dz * spread)];
    if (L.isFree(...p)) return p;
  }
  return null;
}

function DogModel({ dog, pose }) {
  const body = useRef(), head = useRef(), tail = useRef(), legs = [useRef(), useRef(), useRef(), useRef()];
  useFrame(() => {
    const t = performance.now() / 1000;
    const { mode, moving, happy } = pose.current;
    const sit = mode === 'sit' || mode === 'alert';
    const sleep = mode === 'sleep';
    if (body.current) {
      body.current.position.y = sleep ? 0.13 : sit ? 0.27 : 0.27 + (moving ? Math.abs(Math.sin(t * 10)) * 0.02 : 0);
      body.current.rotation.x = sit ? -0.45 : 0;
      body.current.scale.set(1, sleep ? 0.8 : 1, 1);
    }
    if (head.current) {
      head.current.position.set(0, sleep ? 0.17 : sit ? 0.55 : 0.43, sleep ? 0.27 : sit ? 0.17 : 0.3);
      head.current.rotation.y = mode === 'alert' ? Math.sin(t * 3) * 0.35 : sleep ? 0.5 : Math.sin(t * 0.8) * 0.2;
      head.current.rotation.x = sleep ? 0.45 : 0;
    }
    if (tail.current) {
      const wag = happy || moving ? 14 : 4;
      tail.current.rotation.y = sleep ? 1.2 : Math.sin(t * wag) * (happy ? 0.7 : 0.35);
      tail.current.rotation.x = sleep ? 0.8 : -0.9;
      tail.current.position.y = sleep ? 0.14 : sit ? 0.12 : 0.32;
    }
    legs.forEach((l, i) => {
      if (!l.current) return;
      const front = i < 2;
      l.current.visible = !sleep;
      const swing = moving ? Math.sin(t * 11 + (i % 2 ? Math.PI : 0) + (front ? 0 : Math.PI / 2)) * 0.6 : 0;
      l.current.rotation.x = sit && !front ? -1.25 : swing;
      l.current.position.y = sit && !front ? 0.08 : 0.17;
    });
  });
  const fur = dog.color, belly = dog.belly ?? dog.color;
  return (
    <group scale={dog.size ?? 1}>
      <group ref={body}>
        <mesh castShadow rotation-x={Math.PI / 2}><capsuleGeometry args={[0.13, 0.32, 6, 14]} /><meshStandardMaterial color={fur} roughness={0.95} /></mesh>
        <mesh position={[0, -0.06, 0.02]} rotation-x={Math.PI / 2} scale={[0.8, 1, 0.6]}><capsuleGeometry args={[0.1, 0.26, 6, 12]} /><meshStandardMaterial color={belly} roughness={0.95} /></mesh>
      </group>
      <group ref={head} position={[0, 0.43, 0.3]}>
        <mesh castShadow><sphereGeometry args={[0.12, 18, 14]} /><meshStandardMaterial color={fur} roughness={0.95} /></mesh>
        <mesh position={[0, -0.03, 0.12]} castShadow><boxGeometry args={[0.1, 0.08, 0.13]} /><meshStandardMaterial color={belly} roughness={0.95} /></mesh>
        <mesh position={[0, 0.0, 0.19]}><sphereGeometry args={[0.025, 10, 8]} /><meshStandardMaterial color="#111" roughness={0.4} /></mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            {dog.ears === 'up'
              ? <mesh position={[s * 0.07, 0.11, -0.01]} rotation-z={-s * 0.25}><coneGeometry args={[0.04, 0.09, 4]} /><meshStandardMaterial color={fur} /></mesh>
              : <mesh position={[s * 0.11, 0.01, -0.01]} rotation-z={s * 0.35} scale={[0.45, 1.2, 0.8]}><sphereGeometry args={[0.07, 10, 8]} /><meshStandardMaterial color={fur} roughness={1} /></mesh>}
            <mesh position={[s * 0.045, 0.04, 0.1]}><sphereGeometry args={[0.018, 10, 8]} /><meshBasicMaterial color="#1a1410" /></mesh>
          </group>
        ))}
        <mesh position={[0, -0.075, 0.15]} rotation-x={0.2}><boxGeometry args={[0.05, 0.01, 0.06]} /><meshStandardMaterial color="#e57f8f" /></mesh>
      </group>
      <group ref={tail} position={[0, 0.32, -0.27]}>
        <mesh position={[0, 0, -0.1]} rotation-x={Math.PI / 2}><capsuleGeometry args={[0.025, 0.17, 4, 8]} /><meshStandardMaterial color={fur} roughness={0.95} /></mesh>
      </group>
      {[[-0.08, 0.18], [0.08, 0.18], [-0.08, -0.18], [0.08, -0.18]].map(([x, z], i) => (
        <group key={i} ref={legs[i]} position={[x, 0.17, z]}>
          <mesh position-y={-0.08}><cylinderGeometry args={[0.03, 0.028, 0.18, 8]} /><meshStandardMaterial color={fur} roughness={0.95} /></mesh>
          <mesh position={[0, -0.17, 0.015]}><sphereGeometry args={[0.032, 8, 6]} /><meshStandardMaterial color={belly} /></mesh>
        </group>
      ))}
    </group>
  );
}

function Dog({ dog, index, L, leaderName }) {
  const root = useRef();
  const pose = useRef({ mode: 'sit', moving: false, happy: false });
  const st = useRef(null);
  const [bubble, setBubble] = useState(null);
  const boss = useOffice((s) => s.boss);
  const cinema = useOffice((s) => s.cinema);
  const leader = index === 0;

  useEffect(() => {
    const beds = L.lounge.dogBeds?.length ? L.lounge.dogBeds : L.lounge.spots ?? [[2, 17]];
    const start = beds[index % beds.length];
    st.current = { x: start[0], z: start[1], rot: Math.random() * 6, path: [], i: 0, mode: 'sleep', until: performance.now() + rnd(2500, 6000) + index * 600, purpose: null, seen: pack.n };
  }, [L, index]);

  const say = (text, ms = 3000) => {
    setBubble(text);
    clearTimeout(st.current?.bubbleTimer);
    if (st.current) st.current.bubbleTimer = setTimeout(() => setBubble(null), ms);
  };
  const walkTo = (goal) => {
    const s = st.current;
    const path = goal && findPath(L, [Math.round(s.x), Math.round(s.z)], goal);
    if (!path || !path.length) { s.mode = 'sit'; s.until = performance.now() + 2000; return false; }
    s.path = path; s.i = 0; s.mode = 'walk';
    return true;
  };
  const go = (goal, purpose) => {
    const s = st.current;
    s.purpose = purpose;
    if (leader) { pack.goal = goal; pack.purpose = purpose; pack.n++; s.seen = pack.n; }
    return walkTo(goal);
  };

  // önden giden (Max) nereye gideceğine karar verir
  const decideLeader = () => {
    const s = st.current;
    const O = useOffice.getState();
    const now = performance.now();
    // kırmızı alarm: bahçedeki halkaya
    if ((O.alarm?.level ?? 0) >= 3 && L.garden?.gather?.length) {
      const g = L.garden.gather[(index * 7 + 18) % L.garden.gather.length];
      const goal = nearFree(L, g);
      if (goal && Math.hypot(goal[0] - s.x, goal[1] - s.z) > 1.5) return go(goal, 'meeting');
      s.mode = 'alert'; s.until = now + 4000; return;
    }
    // yaralı bir kedi varsa yanına
    const hurt = O.catHurt;
    if (hurt && catPos.get(hurt.name)) {
      const goal = nearFree(L, catPos.get(hurt.name), 2);
      if (goal && Math.hypot(goal[0] - s.x, goal[1] - s.z) > 2) { say('🐶💛', 2500); return go(goal, 'guard'); }
      s.mode = 'alert'; s.until = now + 4000; return;
    }
    const r = Math.random();
    const mgr = positions.manager;
    if (r < 0.5 && mgr) {
      // John Wick'in yanına
      const goal = nearFree(L, [mgr.x, mgr.z], 1.5);
      if (goal && Math.hypot(goal[0] - s.x, goal[1] - s.z) > 2.5) return go(goal, 'follow');
      s.mode = 'sit'; s.until = now + rnd(4000, 8000); pose.current.happy = true; return;
    }
    if (r < 0.66 && catPos.size) {
      const c = pick([...catPos.values()]);
      const goal = c && nearFree(L, c, 1.5);
      if (goal) return go(goal, 'cat');
    }
    if (r < 0.8) {
      const room = pick(L.rooms.filter((x) => x.kind === 'courtyard' || x.kind === 'canteen'));
      const goal = room && freeCellIn(L, room);
      if (goal) return go(goal, 'play');
    }
    const beds = L.lounge.dogBeds ?? [];
    if (beds.length) return go(beds[index % beds.length], 'sleep');
    s.mode = 'sit'; s.until = now + 3000;
  };

  // arkadan gelen (Duke) hep önden gidenin yanında
  const follow = () => {
    const s = st.current;
    s.seen = pack.n;
    if (pack.purpose === 'sleep') {
      const beds = L.lounge.dogBeds ?? [];
      if (beds.length) { s.purpose = 'sleep'; return walkTo(beds[index % beds.length]); }
    }
    const g = pack.goal ?? dogPos.get(leaderName);
    const goal = g && nearFree(L, [g[0] + 1, g[1]]);
    s.purpose = pack.purpose ?? 'follow';
    if (goal) return walkTo(goal);
    s.mode = 'sit'; s.until = performance.now() + 1500;
  };

  const arrived = () => {
    const s = st.current;
    const now = performance.now();
    pose.current.happy = s.purpose === 'follow' || s.purpose === 'play' || s.purpose === 'cat';
    if (s.purpose === 'sleep') { s.mode = 'sleep'; s.until = now + rnd(15000, 28000); if (leader) say('💤', 2500); return; }
    if (s.purpose === 'guard') { s.mode = 'alert'; s.until = now + rnd(4000, 6000); say('🐾😟', 2500); return; }
    if (s.purpose === 'meeting') { s.mode = 'sit'; s.until = now + rnd(8000, 14000); return; }
    if (s.purpose === 'cat' && Math.random() < 0.7) say('🐾💛🐈', 2500);
    if (s.purpose === 'play' && Math.random() < 0.6) say(pick(['🎾', '🐾', '😄']), 2000);
    s.mode = 'sit'; s.until = now + rnd(4000, 9000);
  };

  useFrame((_, dtRaw) => {
    const s = st.current;
    if (!s || !root.current) return;
    const dt = Math.min(dtRaw, 0.5);
    let moving = false;
    dogPos.set(dog.name, [Math.round(s.x), Math.round(s.z)]);
    if (s.mode === 'walk') {
      let budget = SPEED * (s.purpose === 'guard' || s.purpose === 'meeting' ? 1.7 : 1) * (leader ? 1 : 1.12) * dt;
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
    } else if (!leader && s.seen !== pack.n) {
      follow();
    } else if (performance.now() > s.until) {
      if (leader) decideLeader();
      else {
        const m = dogPos.get(leaderName);
        if (m && Math.hypot(m[0] - s.x, m[1] - s.z) > 3) follow();
        else { s.mode = 'sit'; s.until = performance.now() + rnd(2000, 4000); }
      }
    } else if (leader && s.mode === 'sit' && performance.now() - (s.lastLook ?? 0) > 6000) {
      // Max, Duke yanında olmazsa huzursuzlanır
      s.lastLook = performance.now();
      const duke = [...dogPos.entries()].find(([n]) => n !== dog.name)?.[1];
      if (duke && Math.hypot(duke[0] - s.x, duke[1] - s.z) > 5 && Math.random() < 0.5) say('😟', 1800);
    }
    // kırmızı alarm: yürüyor olsalar bile hemen bahçeye dönerler
    if (leader && (useOffice.getState().alarm?.level ?? 0) >= 3 && s.purpose !== 'meeting' && !s.redTurn) { s.redTurn = true; s.path = []; s.i = 0; decideLeader(); }
    if ((useOffice.getState().alarm?.level ?? 0) < 3) s.redTurn = false;
    pose.current.mode = s.mode === 'walk' ? 'idle' : s.mode;
    pose.current.moving = moving;
    const [wx, wz] = L.toWorld([s.x, s.z]);
    root.current.position.set(wx, 0, wz);
    root.current.rotation.y = s.rot;
  });

  const poke = (e) => { e.stopPropagation(); pose.current.happy = true; say(pick(['Hav! 🐾', 'Hav hav! 🐶', 'Woof 💛', '🎾?']), 2000); };

  return (
    <group ref={root} onClick={poke}>
      <DogModel dog={dog} pose={pose} />
      <Html position={[0, 0.95 * (dog.size ?? 1), 0]} center distanceFactor={boss || cinema ? 5 : 13} zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
        <div className="tag-wrap cat">
          {bubble && <div className="bubble cat-bubble">{bubble}</div>}
          <div className="tag cat-tag">🐕 {dog.name}</div>
        </div>
      </Html>
    </group>
  );
}

export default function Dogs({ L }) {
  const custom = useOffice((s) => s.office?.dogs);
  const dogs = useMemo(() => {
    const list = Array.isArray(custom) ? custom : DEFAULT_DOGS;
    return list.slice(0, 2).map((d, i) => ({ ...DEFAULT_DOGS[i % DEFAULT_DOGS.length], ...d }));
  }, [custom]);
  if (!L.lounge?.spots || !dogs.length) return null;
  return dogs.map((d, i) => <Dog key={`${d.name}-${i}`} dog={d} index={i} L={L} leaderName={dogs[0].name} />);
}
