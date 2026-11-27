// "3D dışa aktar": ofis sahnesini Blender'da (ve Unity/Unreal/web) açılan tek bir .glb dosyası olarak indirir.
// Tamamen tarayıcıda olur; dosya hiçbir sunucuya gitmez, doğrudan bu bilgisayara iner.
import * as THREE from 'three';

let sceneRef = null;
export const setExportScene = (s) => { sceneRef = s; };

// Instanced (çoğaltılmış) nesneleri tek tek nesneye çevir: her içe aktarıcı okuyabilsin.
// Aynı geometri/malzeme paylaşılır, dosya şişmez; örnek rengi olanlar renge göre malzeme kopyası alır.
function expandInstances(root) {
  const list = [];
  root.traverse((o) => { if (o.isInstancedMesh) list.push(o); });
  const tinted = new Map();
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (const im of list) {
    const g = new THREE.Group();
    g.name = im.name || 'çoğaltılmış';
    g.position.copy(im.position); g.quaternion.copy(im.quaternion); g.scale.copy(im.scale);
    for (let i = 0; i < im.count; i++) {
      let mat = im.material;
      if (im.instanceColor && !Array.isArray(mat)) {
        im.getColorAt(i, c);
        c.setRGB(Math.round(c.r * 12) / 12, Math.round(c.g * 12) / 12, Math.round(c.b * 12) / 12); // ton farklarını birkaç kademeye indir
        const key = `${mat.uuid}|${c.getHexString()}`;
        if (!tinted.has(key)) { const m = mat.clone(); m.color.multiply(c); tinted.set(key, m); }
        mat = tinted.get(key);
      }
      const mesh = new THREE.Mesh(im.geometry, mat);
      im.getMatrixAt(i, m4);
      m4.decompose(mesh.position, mesh.quaternion, mesh.scale);
      g.add(mesh);
    }
    im.parent.add(g);
    im.parent.remove(im);
  }
  return list.length;
}

function contentKey(g) {
  if (g.userData.__aoKey) return g.userData.__aoKey;
  const a = g.attributes.position.array;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < a.length; i++) { h ^= Math.round(a[i] * 1000); h = Math.imul(h, 16777619) >>> 0; }
  const key = `${a.length}:${h.toString(16)}:${g.index ? g.index.count : 0}`;
  g.userData.__aoKey = key;
  return key;
}

// Satır içi tanımlanan aynı malzeme/geometrileri tekilleştir: dosya küçülür, Blender'da malzeme listesi sadeleşir.
function dedupe(root) {
  const mats = new Map(), geos = new Map();
  const hex = (c) => (c ? c.getHexString() : '');
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (!Array.isArray(o.material)) {
      const m = o.material;
      const k = [m.type, hex(m.color), hex(m.emissive), m.emissiveIntensity, m.roughness, m.metalness, m.map?.uuid, m.transparent, m.opacity, m.side, m.vertexColors, m.toneMapped, m.wireframe, m.flatShading].join('|');
      if (!mats.has(k)) mats.set(k, m);
      o.material = mats.get(k);
    }
    const g = o.geometry;
    if (g?.attributes?.position) {
      const k = g.parameters && !g.parameters.shapes
        ? g.type + JSON.stringify(g.parameters)
        : `${g.type}|${contentKey(g)}`; // köşe verisinden özet (yuvarlatılmış kutular gibi parametresiz geometriler)
      if (!geos.has(k)) geos.set(k, g);
      o.geometry = geos.get(k);
    }
  });
  return { materials: mats.size, geometries: geos.size };
}

export async function exportOfficeGlb(onState = () => {}) {
  if (!sceneRef) throw new Error('sahne hazır değil');
  onState('busy');
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const root = new THREE.Group();
  root.name = 'Paws in Control';
  for (const child of sceneRef.children) {
    if (child.isLight || child.isCamera) continue;
    const copy = child.clone(true);
    root.add(copy);
  }
  // ışıklar, görünmeyenler ve yardımcılar dışarıda kalır
  const drop = [];
  root.traverse((o) => { if (o.isLight || o.isCamera || o.visible === false || o.isSprite || o.isPoints) drop.push(o); });
  drop.forEach((o) => o.parent?.remove(o));
  const n = expandInstances(root);
  const d = dedupe(root);
  root.updateMatrixWorld(true);
  const exporter = new GLTFExporter();
  const glb = await exporter.parseAsync(root, { binary: true, onlyVisible: true, maxTextureSize: 1024 });
  const blob = new Blob([glb], { type: 'model/gltf-binary' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `agent-ofis-${new Date().toISOString().slice(0, 10)}.glb`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  onState('done');
  return { bytes: blob.size, instancedGroups: n, ...d };
}
