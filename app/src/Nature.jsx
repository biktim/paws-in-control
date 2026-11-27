// Ofisin çevresi: Akdeniz bahçesi. Mandala ile altın yürüyüş halkası arasındaki boş araziye ve
// dıştaki yaprak kuşağına ağaçlar (zeytin, selvi, fıstık çamı, yuvarlak ağaç, sakura, palmiye),
// çalılar, çiçek öbekleri, kayalar; yürüyüş halkasına banklar ve fener direkleri.
// Hepsi kodla kurulur ve instanced çizilir; dışarıdan hiçbir dosya/model indirilmez.
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useOffice } from './store.js';
import { natureLayout, TYPES } from './nature-layout.js';

export { natureLayout };

// ---------- küçük yardımcılar ----------
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const V = (a) => new THREE.Vector3(...a);
const Q = (r) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...r));

// Bir parçayı yerine koy, renklendir ve birleştirmeye hazırla.
function part(geo, color, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], wobble = 0, seed = 1 } = {}) {
  let g = geo;
  if (wobble) {
    // organik görünüm: köşeleri normal yönünde biraz oynat (aynı noktalar aynı miktarda)
    g = g.index ? g.toNonIndexed() : g.clone();
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    g = mergeVertices(g, 1e-4);
    const p = g.attributes.position, r = rng(seed);
    const off = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!off.has(k)) off.set(k, 1 + (r() - 0.5) * wobble);
      const f = off.get(k);
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
    }
    g.computeVertexNormals();
  }
  g = g.index ? g.toNonIndexed() : g.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(V(pos), Q(rot), V(scale)));
  const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const merge = (parts) => mergeGeometries(parts, false);
const blob = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const cyl = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s);

// ---------- ağaç modelleri (birim boy; örnek başına ölçeklenir) ----------
// Her model: { bark, leaf, shadow (gölge yarıçapı) }. Renkler vertex color; örnek rengi ton farkı verir.
function buildModels() {
  const M = {};
  // yuvarlak yapraklı ağaç
  M.round = {
    bark: merge([
      part(cyl(0.12, 0.19, 1.8), '#6b4a2e', { pos: [0, 0.9, 0] }),
      part(cyl(0.05, 0.08, 0.8), '#6b4a2e', { pos: [0.28, 1.75, 0.05], rot: [0, 0, -0.7] }),
    ]),
    leaf: merge([
      part(blob(1.05, 2), '#4d9e4a', { pos: [0, 2.45, 0], wobble: 0.16, seed: 3 }),
      part(blob(0.78), '#62b35c', { pos: [0.6, 2.85, 0.2], wobble: 0.18, seed: 5 }),
      part(blob(0.72), '#3f8a3d', { pos: [-0.55, 2.6, -0.3], wobble: 0.18, seed: 7 }),
      part(blob(0.6), '#6fbf63', { pos: [0.05, 3.25, -0.15], wobble: 0.2, seed: 9 }),
    ]),
    shadow: 1.5,
  };
  // Akdeniz selvisi: ince uzun alev
  const flame = new THREE.LatheGeometry(
    [[0, 0], [0.38, 0.15], [0.55, 0.8], [0.56, 1.7], [0.46, 2.7], [0.26, 3.6], [0.06, 4.15], [0, 4.25]].map(([r, y]) => new THREE.Vector2(r, y)), 14,
  );
  M.cypress = {
    bark: merge([part(cyl(0.08, 0.12, 0.7), '#5a3f28', { pos: [0, 0.35, 0] })]),
    leaf: merge([
      part(flame, '#2f5d3a', { pos: [0, 0.45, 0], wobble: 0.1, seed: 11 }),
      part(blob(0.32, 1), '#3a6e45', { pos: [0.22, 1.6, 0.25], wobble: 0.2, seed: 13 }),
      part(blob(0.28, 1), '#28503a', { pos: [-0.25, 2.4, -0.1], wobble: 0.2, seed: 15 }),
    ]),
    shadow: 0.8,
  };
  // zeytin: çatallı, eğik gövde; geniş, gümüşi yeşil, basık taç
  M.olive = {
    bark: merge([
      part(cyl(0.1, 0.2, 1.1), '#7a6650', { pos: [0, 0.55, 0], rot: [0, 0, 0.12] }),
      part(cyl(0.07, 0.11, 1.0), '#7a6650', { pos: [-0.3, 1.35, 0.05], rot: [0.1, 0, 0.55] }),
      part(cyl(0.07, 0.11, 1.0), '#7a6650', { pos: [0.32, 1.35, -0.05], rot: [-0.15, 0, -0.5] }),
    ]),
    leaf: merge([
      part(blob(0.8), '#8fa67a', { pos: [-0.55, 1.95, 0.1], scale: [1.2, 0.6, 1.1], wobble: 0.22, seed: 21 }),
      part(blob(0.75), '#9db08a', { pos: [0.6, 2.0, -0.1], scale: [1.2, 0.55, 1.1], wobble: 0.22, seed: 23 }),
      part(blob(0.7, 2), '#7f9a6c', { pos: [0, 2.35, 0.3], scale: [1.3, 0.55, 1.1], wobble: 0.22, seed: 25 }),
      part(blob(0.55), '#a7b894', { pos: [0.1, 2.15, -0.55], scale: [1.2, 0.6, 1.0], wobble: 0.22, seed: 27 }),
    ]),
    shadow: 1.6,
  };
  // fıstık çamı: uzun çıplak gövde, şemsiye taç
  M.pine = {
    bark: merge([
      part(cyl(0.11, 0.2, 3.4), '#7b5236', { pos: [0, 1.7, 0], rot: [0, 0, 0.08] }),
      part(cyl(0.05, 0.08, 1.1), '#7b5236', { pos: [0.5, 3.2, 0], rot: [0, 0, -1.0] }),
      part(cyl(0.05, 0.08, 1.0), '#7b5236', { pos: [-0.35, 3.25, 0.2], rot: [0.3, 0, 0.9] }),
    ]),
    leaf: merge([
      part(blob(1.2, 2), '#4f7a3e', { pos: [0.15, 3.75, 0], scale: [1.55, 0.42, 1.45], wobble: 0.2, seed: 31 }),
      part(blob(0.8), '#5d8a47', { pos: [0.95, 3.55, 0.3], scale: [1.4, 0.4, 1.3], wobble: 0.22, seed: 33 }),
      part(blob(0.75), '#466e37', { pos: [-0.75, 3.6, -0.35], scale: [1.4, 0.42, 1.3], wobble: 0.22, seed: 35 }),
    ]),
    shadow: 1.9,
  };
  // sakura (yer yer pembe renk)
  M.cherry = {
    bark: merge([
      part(cyl(0.1, 0.17, 1.5), '#5b3a32', { pos: [0, 0.75, 0] }),
      part(cyl(0.05, 0.08, 0.9), '#5b3a32', { pos: [0.3, 1.6, 0], rot: [0, 0, -0.65] }),
      part(cyl(0.05, 0.08, 0.9), '#5b3a32', { pos: [-0.3, 1.6, 0.1], rot: [0.2, 0, 0.6] }),
    ]),
    leaf: merge([
      part(blob(0.85, 2), '#f4b6c8', { pos: [0.45, 2.2, 0], wobble: 0.2, seed: 41 }),
      part(blob(0.8), '#f7c9d6', { pos: [-0.45, 2.15, 0.15], wobble: 0.2, seed: 43 }),
      part(blob(0.7), '#efa3bb', { pos: [0, 2.65, -0.2], wobble: 0.2, seed: 45 }),
      part(blob(0.5), '#fbd9e3', { pos: [0.1, 2.3, 0.6], wobble: 0.22, seed: 47 }),
    ]),
    shadow: 1.4,
  };
  // palmiye: kavisli boğumlu gövde, sarkan yapraklar, hindistancevizleri
  {
    const curve = new THREE.CatmullRomCurve3([V([0, 0, 0]), V([0.15, 1.2, 0]), V([0.45, 2.4, 0]), V([0.85, 3.4, 0])]);
    const trunk = [part(new THREE.TubeGeometry(curve, 16, 0.13, 8, false), '#8b6b4a')];
    for (let i = 1; i < 9; i++) {
      const p = curve.getPoint(i / 9);
      trunk.push(part(new THREE.TorusGeometry(0.135, 0.03, 5, 10), '#6f5238', { pos: [p.x, p.y, p.z], rot: [Math.PI / 2, 0, -0.2 * (i / 9)] }));
    }
    const top = curve.getPoint(1);
    const leaves = [];
    for (let k = 0; k < 8; k++) {
      // tek yaprak: yukarı kalkıp aşağı sarkan, ortası geniş şerit
      const n = 10, pos = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = t * 1.9, y = Math.sin(t * Math.PI * 0.85) * 0.55 - t * t * 0.9, w = Math.sin(t * Math.PI) * 0.28 + 0.02;
        pos.push(x, y, -w, x, y + 0.04, 0, x, y, w);
        if (i < n) {
          const a = i * 3;
          idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      leaves.push(part(g, k % 2 ? '#4c8f3c' : '#5fa346', { pos: [top.x, top.y, top.z], rot: [0, (k / 8) * Math.PI * 2 + 0.2, 0.1 * (k % 3)] }));
    }
    for (let k = 0; k < 3; k++) leaves.push(part(new THREE.SphereGeometry(0.11, 8, 6), '#5b4127', { pos: [top.x + Math.cos(k * 2.1) * 0.16, top.y - 0.15, Math.sin(k * 2.1) * 0.16] }));
    M.palm = { bark: merge(trunk), leaf: merge(leaves), shadow: 1.3, twoSided: true };
  }
  return M;
}

function buildSmall() {
  return {
    bush: merge([
      part(blob(0.42), '#4f8f45', { pos: [0, 0.3, 0], scale: [1, 0.8, 1], wobble: 0.25, seed: 51 }),
      part(blob(0.32), '#5ea352', { pos: [0.32, 0.25, 0.12], wobble: 0.25, seed: 53 }),
      part(blob(0.3), '#3f7d3a', { pos: [-0.28, 0.22, -0.1], wobble: 0.25, seed: 55 }),
    ]),
    flowerBase: merge([
      part(blob(0.26, 1), '#4f8f45', { pos: [0, 0.12, 0], scale: [1.3, 0.55, 1.3], wobble: 0.2, seed: 61 }),
    ]),
    blossoms: merge(
      Array.from({ length: 7 }, (_, i) => {
        const a = i * 2.4, r = i ? 0.18 + (i % 2) * 0.07 : 0;
        return part(new THREE.IcosahedronGeometry(0.075, 1), '#ffffff', { pos: [Math.cos(a) * r, 0.26 + (i % 3) * 0.03, Math.sin(a) * r] });
      }),
    ),
    rock: merge([
      part(new THREE.DodecahedronGeometry(0.5, 0), '#9a968e', { pos: [0, 0.18, 0], scale: [1.2, 0.6, 1], wobble: 0.3, seed: 71 }),
      part(new THREE.DodecahedronGeometry(0.28, 0), '#aaa59c', { pos: [0.45, 0.1, 0.2], scale: [1, 0.7, 1], wobble: 0.3, seed: 73 }),
    ]),
    benchWood: merge([
      part(new THREE.BoxGeometry(1.6, 0.07, 0.42), '#9b6b43', { pos: [0, 0.46, 0] }),
      part(new THREE.BoxGeometry(1.6, 0.32, 0.06), '#9b6b43', { pos: [0, 0.72, -0.2], rot: [-0.18, 0, 0] }),
    ]),
    benchIron: merge([
      ...[-0.68, 0.68].flatMap((x) => [
        part(new THREE.BoxGeometry(0.06, 0.46, 0.4), '#2b2f36', { pos: [x, 0.23, 0] }),
        part(new THREE.BoxGeometry(0.06, 0.4, 0.05), '#2b2f36', { pos: [x, 0.66, -0.2], rot: [-0.18, 0, 0] }),
      ]),
    ]),
    lampPole: merge([
      part(cyl(0.05, 0.08, 3.0), '#23262c', { pos: [0, 1.5, 0] }),
      part(cyl(0.14, 0.18, 0.12), '#23262c', { pos: [0, 0.06, 0] }),
      part(new THREE.ConeGeometry(0.24, 0.18, 8), '#23262c', { pos: [0, 3.42, 0] }),
    ]),
    lampGlass: merge([part(new THREE.SphereGeometry(0.17, 12, 10), '#fff3d6', { pos: [0, 3.2, 0] })]),
  };
}

// ---------- rüzgâr: yaprak malzemesine hafif salınım ----------
const windTime = { value: 0 };
function withWind(mat, amp = 0.03) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = windTime;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
      #else
        float ph = 0.0;
      #endif
      float k = max(0.0, transformed.y - 0.8) * ${amp.toFixed(3)};
      transformed.x += sin(uWind * 1.3 + ph) * k;
      transformed.z += cos(uWind * 1.05 + ph * 1.3) * k * 0.6;`);
  };
  mat.customProgramCacheKey = () => `wind${amp}`;
  return mat;
}

function Inst({ geometry, material, items, y = 0, shadow = true, colorOf, scaleOf }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), c = new THREE.Color();
    items.forEach((p, i) => {
      const s = scaleOf ? scaleOf(p) : [p.s, p.s, p.s];
      m.compose(new THREE.Vector3(p.x, y, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.rot, 0)), new THREE.Vector3(...s));
      ref.current.setMatrixAt(i, m);
      if (colorOf) ref.current.setColorAt(i, c.set(colorOf(p)));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [items, y, colorOf, scaleOf]);
  if (!items.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={shadow} receiveShadow frustumCulled={false} />;
}

function useBlobShadowTex() {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(0.6, 'rgba(0,0,0,0.25)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
}

const toneHex = (base, t) => '#' + new THREE.Color(base).multiplyScalar(t).getHexString();

export default function Nature() {
  const L = useOffice((s) => s.layout);
  const lampsOn = useOffice((s) => s.sky.lamps);
  const N = useMemo(() => natureLayout(L), [L]);
  const models = useMemo(buildModels, []);
  const small = useMemo(buildSmall, []);
  const shadowTex = useBlobShadowTex();

  const mats = useMemo(() => ({
    bark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    leaf: withWind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), 0.03),
    palm: withWind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), 0.045),
    bush: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    petal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
    rock: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }),
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.5 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffd58a', emissiveIntensity: 0, roughness: 0.3 }),
    blob: new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.8 }),
  }), [shadowTex]);
  const blobGeo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);

  useFrame((_, dt) => { windTime.value += Math.min(dt, 0.1); });
  mats.glass.emissiveIntensity = 2.2 * lampsOn;

  const byType = useMemo(() => Object.fromEntries(TYPES.map((t) => [t, N.trees.filter((p) => p.type === t)])), [N]);
  const colorTone = useMemo(() => (p) => toneHex('#ffffff', p.tone ?? 1), []);
  const flowerColor = useMemo(() => (p) => p.color, []);
  const blobScale = useMemo(() => (p) => { const d = (models[p.type]?.shadow ?? 0.8) * 2 * p.s; return [d, 1, d]; }, [models]);

  return (
    <group>
      {TYPES.map((t) => (
        <group key={t}>
          <Inst geometry={models[t].bark} material={mats.bark} items={byType[t]} />
          <Inst geometry={models[t].leaf} material={t === 'palm' ? mats.palm : mats.leaf} items={byType[t]} colorOf={colorTone} />
        </group>
      ))}
      <Inst geometry={blobGeo} material={mats.blob} items={N.trees} y={0.02} shadow={false} scaleOf={blobScale} />
      <Inst geometry={small.bush} material={mats.bush} items={N.bushes} colorOf={colorTone} />
      <Inst geometry={small.flowerBase} material={mats.bush} items={N.flowers} shadow={false} />
      <Inst geometry={small.blossoms} material={mats.petal} items={N.flowers} shadow={false} colorOf={flowerColor} />
      <Inst geometry={small.rock} material={mats.rock} items={N.rocks} />
      <Inst geometry={small.benchWood} material={mats.wood} items={N.benches} />
      <Inst geometry={small.benchIron} material={mats.iron} items={N.benches} />
      <Inst geometry={small.lampPole} material={mats.iron} items={N.lamps} />
      <Inst geometry={small.lampGlass} material={mats.glass} items={N.lamps} shadow={false} />
    </group>
  );
}
