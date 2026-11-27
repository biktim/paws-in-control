// Test/vitrin görünümü: adres çubuğuna ?lineup eklenince tüm kadro bahçede iki sıra halinde durur.
// Normal kullanımda hiçbir şey çizmez.
import { useMemo, useRef } from 'react';
import Person from './Person.jsx';
import { crewFor } from './crew.js';
import { useOffice } from './store.js';

const ON = (() => { try { return new URLSearchParams(location.search).has('lineup'); } catch { return false; } })();

function Stand({ id, color, x, z, mode }) {
  const pose = useRef({ mode, moving: false });
  return <group position={[x, 0, z]}><Person color={color} look={crewFor(id)} pose={pose} /></group>;
}

export default function Lineup() {
  const agents = useOffice((s) => s.agents);
  const list = useMemo(() => Object.values(agents).filter((a) => a.id !== 'manager').map((a) => ({ id: a.id, color: a.color })), [agents]);
  if (!ON) return null;
  const all = [{ id: 'manager', color: '#e0b44a' }, ...list];
  const per = Math.ceil(all.length / 2);
  return (
    <group>
      {all.map((a, i) => {
        const row = Math.floor(i / per), col = i % per;
        return <Stand key={a.id} id={a.id} color={a.color} x={(col - (per - 1) / 2) * 1.15} z={row * 2.2 - 1.1} mode="idle" />;
      })}
    </group>
  );
}
