// Sol alttaki kamera düğmeleri: basılı tutunca klavyedeki WASD/oklarla aynı işi yapar.
import { hold, release } from './nav.js';
import { tr } from './i18n.js';
import { useOffice } from './store.js';

function Btn({ act, label, title, hint, cls = '' }) {
  const down = (e) => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} hold(act); };
  const up = () => release(act);
  const kd = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) hold(act); } };
  const ku = (e) => { if (e.key === 'Enter' || e.key === ' ') release(act); };
  return (
    <button type="button" className={`np-btn ${cls}`} title={`${title}${hint ? ` (${hint})` : ''}`} aria-label={title}
      onPointerDown={down} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onKeyDown={kd} onKeyUp={ku} onBlur={up} onContextMenu={(e) => e.preventDefault()}>
      {label}{hint && <i>{hint}</i>}
    </button>
  );
}

export default function NavPad() {
  const hidden = useOffice((s) => !!(s.boss || s.cinema)); // Patron modunda WASD yürütür; sinemada kamera kendi gider
  if (hidden) return null;
  return (
    <div className="navpad" role="group" aria-label={tr('Camera controls')}>
      <div className="np-grp np-move" role="group" aria-label={tr('Move')}>
        <span />
        <Btn act="panF" label="▲" hint="W" title={tr('Move forward')} />
        <span />
        <Btn act="panL" label="◀" hint="A" title={tr('Move left')} />
        <Btn act="panB" label="▼" hint="S" title={tr('Move back')} />
        <Btn act="panR" label="▶" hint="D" title={tr('Move right')} />
      </div>
      <div className="np-grp np-turn" role="group" aria-label={tr('Turn and tilt')}>
        <span />
        <Btn act="tiltUp" label="⤒" hint="↑" title={tr('Tilt up')} />
        <span />
        <Btn act="turnL" label="⟲" hint="←" title={tr('Turn left')} />
        <Btn act="tiltDown" label="⤓" hint="↓" title={tr('Tilt down')} />
        <Btn act="turnR" label="⟳" hint="→" title={tr('Turn right')} />
      </div>
      <div className="np-grp np-zoom" role="group" aria-label={tr('Zoom')}>
        <Btn act="zoomIn" label="＋" hint="+" title={tr('Zoom in')} />
        <Btn act="zoomOut" label="－" hint="-" title={tr('Zoom out')} />
        <Btn act="reset" label="⌂" hint="R" title={tr('Reset view')} />
      </div>
    </div>
  );
}
