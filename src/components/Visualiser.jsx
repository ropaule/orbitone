import { useMemo, useRef, useState } from 'react';
import { readOrbits } from '../audio/engine';
import { analyser } from '../audio/output';
import { useCanvas } from '../hooks/useCanvas';
import { createSky } from './sky';
import { sparkColor } from './orbitColor';

const TAU = 2 * Math.PI;
const TOP = -Math.PI / 2;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Radii as a share of the dish radius.
const INNER = 0.2;
const OUTER = 0.86;
const orbitRadius = (i, total) => INNER + (i / Math.max(total - 1, 1)) * (OUTER - INNER);

// How loud it is right now, from 0 to 1.
function loudness() {
  const bins = analyser.getValue();
  let peak = -Infinity;
  for (const db of bins) peak = Math.max(peak, db);
  return Math.min(1, Math.max(0, (peak + 70) / 50));
}

export function Visualiser({ notes, muted, theme, onToggle }) {
  const [hovered, setHovered] = useState(-1);
  const total = notes.length;

  const [drawSky] = useState(createSky);
  const colors = useMemo(() => Array.from({ length: total }, (_, i) => sparkColor(i, total)), [total, theme]); // eslint-disable-line react-hooks/exhaustive-deps -- the colours come from the theme
  const level = useRef(0);

  const canvasRef = useCanvas((ctx, w, h, now) => {
    const { started, orbits } = readOrbits();
    level.current += (loudness() - level.current) * 0.2;
    drawSky(ctx, w, now, {
      started,
      level: level.current,
      calm: reducedMotion.matches,
      orbits: colors.map((color, i) => ({
        r: orbitRadius(i, total),
        angle: TOP + (orbits[i]?.phase ?? 0) * TAU,
        age: orbits[i]?.age ?? Infinity,
        color, muted: muted.includes(i), hovered: hovered === i,
      })),
    });
  });

  const orbitAt = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const r = Math.hypot(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2) / (box.width / 2);
    const i = Math.round(((r - INNER) / (OUTER - INNER)) * (total - 1));
    const gap = (OUTER - INNER) / Math.max(total - 1, 1);
    return i >= 0 && i < total && Math.abs(r - orbitRadius(i, total)) < Math.min(gap / 2, 0.06) ? i : -1;
  };

  return (
    <div className="dish">
      <canvas
        ref={canvasRef}
        aria-hidden="true" /* the piano roll is the accessible version */
        style={{ cursor: hovered >= 0 ? 'pointer' : 'default' }}
        onPointerMove={(e) => e.pointerType === 'mouse' && setHovered(orbitAt(e))}
        onPointerLeave={() => setHovered(-1)}
        onClick={(e) => { const i = orbitAt(e); if (i >= 0) onToggle(i); }}
      />
      {hovered >= 0 && hovered < total && <span className="dish-note" aria-hidden="true">{notes[hovered]}</span>}
    </div>
  );
}
