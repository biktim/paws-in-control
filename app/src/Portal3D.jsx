// Rick'in garajındaki yeşil portal: kapalıyken koyu halka + loş çekirdek, açıkken dönen yeşil girdap (store.portal.until).
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useOffice } from './store.js';

export default function Portal3D({ L }) {
  const p = L.portal;
  const ring = useRef(), disc = useRef(), swirl = useRef(), glow = useRef();
  useFrame(() => {
    const open = (useOffice.getState().portal?.until ?? 0) > Date.now();
    const t = performance.now() / 1000;
    if (disc.current) disc.current.material.color.set(open ? '#39ff7a' : '#0d3b24');
    if (ring.current) ring.current.material.color.set(open ? '#5b7a6a' : '#2b3a33');
    if (swirl.current) { swirl.current.visible = open; swirl.current.rotation.z = t * 4; }
    if (glow.current) { glow.current.visible = open; glow.current.intensity = 1.6 + Math.sin(t * 6) * 0.5; }
  });
  if (!p) return null;
  const [x, z0] = p.ring[0], z1 = p.ring[p.ring.length - 1][1];
  const [wx, wz] = L.toWorld([x + 0.5, (z0 + z1) / 2 + 0.5]);
  return (
    <group position={[wx, 1.15, wz]} rotation={[0, Math.PI / 2, 0]} scale={[1, 1, 1]}>
      <mesh ref={ring}><torusGeometry args={[1, 0.14, 12, 32]} /><meshStandardMaterial color="#2b3a33" roughness={0.6} /></mesh>
      <mesh ref={disc}><circleGeometry args={[0.9, 32]} /><meshBasicMaterial color="#0d3b24" side={2} /></mesh>
      <mesh ref={swirl} position={[0, 0, 0.02]} visible={false}><torusGeometry args={[0.55, 0.13, 8, 24, Math.PI * 1.5]} /><meshBasicMaterial color="#b9ffd0" /></mesh>
      <pointLight ref={glow} color="#39ff7a" distance={5} intensity={0} visible={false} position={[0, 0, 0.6]} />
    </group>
  );
}
