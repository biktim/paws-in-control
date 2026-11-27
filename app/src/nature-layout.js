// Ofis çevresindeki ağaç, çalı, çiçek, kaya, bank ve fener yerleşimi (saf JS).
// Hem 3D ofis (Nature.jsx) hem Blender maket verisi bunu kullanır; aynı tohumla hep aynı bahçe çıkar.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// ---------- yerleşim ----------
export const TYPES = ['round', 'cypress', 'olive', 'pine', 'cherry', 'palm'];
const INNER_W = { olive: 0.28, round: 0.24, cypress: 0.16, pine: 0.12, cherry: 0.1, palm: 0.1 };
const BELT_W = { cypress: 0.3, pine: 0.24, round: 0.24, olive: 0.15, cherry: 0.05, palm: 0.02 };
// sekiz yön, sekiz koru: her sektörde bir tür biraz daha baskın
const SECTOR_FAV = ['cypress', 'olive', 'pine', 'cherry', 'round', 'olive', 'palm', 'cypress'];
const SIZE = { round: 1.0, cypress: 0.9, olive: 1.0, pine: 1.2, cherry: 0.9, palm: 0.85 };

export function natureLayout(L) {
  const R = Math.max(L.W, L.H) * 0.66, Rg = R + 1.4;
  const [cx, cz] = L.center ?? [L.W / 2, L.H / 2];
  const W = L.W, H = L.H;
  // mandalaya uzaklık haritası (ızgara adımı)
  const dist = new Float32Array(W * H).fill(1e9), q = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (L.inside?.[z]?.[x]) { dist[z * W + x] = 0; q.push(z * W + x); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, z = (i - x) / W, d = dist[i] + 1;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const j = nz * W + nx;
      if (dist[j] > d) { dist[j] = d; q.push(j); }
    }
  }
  const dIn = (wx, wz) => {
    const gx = Math.round(wx + cx), gz = Math.round(wz + cz);
    if (gx < 0 || gz < 0 || gx >= W || gz >= H) return 99;
    return dist[gz * W + gx];
  };
  const gates = [[0, -cz], [0, H - 1 - cz], [-cx, 0], [W - 1 - cx, 0]];
  const nearGate = (x, z, m) => gates.some(([gx, gz]) => Math.hypot(x - gx, z - gz) < m);
  const onPath = (x, z, w) => (Math.abs(x) < w && Math.abs(z) > Math.min(cx, cz) - 3) || (Math.abs(z) < w && Math.abs(x) > Math.min(cx, cz) - 3);

  // hız için kova ızgarası
  const B = 4, buckets = new Map();
  const key = (x, z) => `${Math.floor(x / B)},${Math.floor(z / B)}`;
  const addPt = (p) => { const k = key(p.x, p.z); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(p); };
  const clear = (x, z, r) => {
    const bx = Math.floor(x / B), bz = Math.floor(z / B), s = Math.ceil(r / B) + 1;
    for (let i = -s; i <= s; i++) for (let j = -s; j <= s; j++) {
      for (const p of buckets.get(`${bx + i},${bz + j}`) ?? []) if (Math.hypot(p.x - x, p.z - z) < Math.max(r, p.r)) return false;
    }
    return true;
  };
  const pick = (w, fav, r) => {
    const ww = { ...w }; ww[fav] = (ww[fav] ?? 0) + 0.35;
    const tot = Object.values(ww).reduce((a, b) => a + b, 0);
    let u = r() * tot;
    for (const t of TYPES) { u -= ww[t] ?? 0; if (u <= 0) return t; }
    return 'round';
  };

  const r = rng(20261127);
  const trees = [], bushes = [], flowers = [], rocks = [];
  const inner = 0.775 * Rg - 1.4, beltA = 0.878 * Rg, beltB = 0.982 * Rg;
  const sectorOf = (x, z) => ((Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 8) % 8) + 8) % 8;

  // 1) mandala ile yürüyüş halkası arası: korular
  for (let n = 0; n < 9000 && trees.length < 230; n++) {
    const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * inner, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (dIn(x, z) < 3.2 || nearGate(x, z, 7) || onPath(x, z, 3.2)) continue;
    const type = pick(INNER_W, SECTOR_FAV[sectorOf(x, z)], r);
    const s = SIZE[type] * (0.85 + r() * 0.45);
    const rad = (type === 'cypress' ? 1.6 : 2.6) * s;
    if (!clear(x, z, rad)) continue;
    const p = { x, z, r: rad, type, s, rot: r() * Math.PI * 2, tone: 0.82 + r() * 0.18 };
    trees.push(p); addPt(p);
  }
  // 2) dış yaprak kuşağı: orman halkası (dört yolda boşluk)
  for (let n = 0; n < 14000 && trees.length < 640; n++) {
    const a = r() * Math.PI * 2, rr = beltA + r() * (beltB - beltA), x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (onPath(x, z, 3.4)) continue;
    const type = pick(BELT_W, SECTOR_FAV[sectorOf(x, z)], r);
    const s = SIZE[type] * (0.95 + r() * 0.5);
    const rad = (type === 'cypress' ? 1.5 : 2.4) * s;
    if (!clear(x, z, rad)) continue;
    const p = { x, z, r: rad, type, s, rot: r() * Math.PI * 2, tone: 0.8 + r() * 0.2 };
    trees.push(p); addPt(p);
  }
  // 3) çalılar
  for (let n = 0; n < 9000 && bushes.length < 360; n++) {
    const belt = r() < 0.4;
    const a = r() * Math.PI * 2, rr = belt ? beltA - 0.6 + r() * (beltB - beltA + 1.6) : Math.sqrt(r()) * inner, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if ((!belt && dIn(x, z) < 1.6) || nearGate(x, z, 4) || onPath(x, z, 2.4)) continue;
    const s = 0.7 + r() * 0.8;
    if (!clear(x, z, 0.75 * s)) continue;
    const p = { x, z, r: 0.75 * s, s, rot: r() * Math.PI * 2, tone: 0.8 + r() * 0.2 };
    bushes.push(p); addPt(p);
  }
  // 4) çiçek öbekleri: mandala duvarlarının dibinde ve yolların kenarında
  const FLOWER = ['#ef4444', '#f59e0b', '#ec4899', '#a855f7', '#fde047', '#ffffff', '#fb7185', '#60a5fa'];
  for (let n = 0; n < 12000 && flowers.length < 300; n++) {
    const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * (inner + 1), x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const d = dIn(x, z);
    const edge = d >= 1.3 && d <= 2.8;
    const pathEdge = onPath(x, z, 3.8) && !onPath(x, z, 2.2) && rr > 0.7 * Rg;
    if (!(edge || pathEdge) || nearGate(x, z, 3)) continue;
    if (!clear(x, z, 0.55)) continue;
    const p = { x, z, r: 0.55, s: 0.8 + r() * 0.5, rot: r() * Math.PI * 2, color: FLOWER[Math.floor(r() * FLOWER.length)] };
    flowers.push(p); addPt(p);
  }
  // 5) kayalar
  for (let n = 0; n < 3000 && rocks.length < 46; n++) {
    const belt = r() < 0.7;
    const a = r() * Math.PI * 2, rr = belt ? beltA + r() * (beltB - beltA) : Math.sqrt(r()) * inner, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if ((!belt && dIn(x, z) < 2) || onPath(x, z, 2.6) || nearGate(x, z, 5)) continue;
    const s = 0.6 + r() * 1.1;
    if (!clear(x, z, 0.8 * s)) continue;
    const p = { x, z, r: 0.8 * s, s, rot: r() * Math.PI * 2 };
    rocks.push(p); addPt(p);
  }
  // 6) yürüyüş halkası: fener direkleri ve banklar (yollarla çakışmaz)
  const ringR = 0.82 * Rg;
  const lamps = Array.from({ length: 16 }, (_, k) => { const a = ((k + 0.5) / 16) * Math.PI * 2; return { x: Math.cos(a) * (ringR + 2.6), z: Math.sin(a) * (ringR + 2.6), s: 1, rot: 0 }; });
  const benches = Array.from({ length: 8 }, (_, k) => {
    const a = ((k + 0.5) / 8) * Math.PI * 2 + Math.PI / 16;
    const x = Math.cos(a) * (ringR + 2.4), z = Math.sin(a) * (ringR + 2.4);
    return { x, z, s: 1, rot: Math.atan2(-x, -z) + Math.PI };
  });
  return { trees, bushes, flowers, rocks, lamps, benches, Rg };
}

