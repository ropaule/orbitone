import { useState } from 'react';
import { readOrbits } from '../audio/engine';
import { useCanvas } from '../hooks/useCanvas';
import { palette } from '../themes';
import { orbitColor } from './orbitColor';

const PULSE_S = 0.35;
const TAU = 2 * Math.PI;
const TOP = -Math.PI / 2;
const TRAIL = TAU / 3;

// Radii as a share of the dish radius.
const INNER = 0.2;
const OUTER = 0.86;
const orbitRadius = (i, total) => INNER + (i / Math.max(total - 1, 1)) * (OUTER - INNER);

function drawOrbit(ctx, c, r, phase, age, color, { started, muted, hovered }) {
  const angle = TOP + phase * TAU;
  const pulse = muted ? 0 : Math.max(0, 1 - age / PULSE_S);

  ctx.beginPath();
  ctx.arc(c, c, r, 0, TAU);
  ctx.strokeStyle = color(muted ? 0.12 : 0.22 + pulse * 0.25 + (hovered ? 0.35 : 0));
  ctx.lineWidth = hovered ? 2 : 1;
  ctx.stroke();

  if (started && !muted) {
    const grad = ctx.createConicGradient(angle - TRAIL, c, c);
    grad.addColorStop(0, color(0));
    grad.addColorStop(TRAIL / TAU, color(0.75));
    ctx.beginPath();
    ctx.arc(c, c, r, angle - TRAIL, angle);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  const x = c + r * Math.cos(angle);
  const y = c + r * Math.sin(angle);
  if (pulse > 0) {
    const glow = 12 + pulse * 12;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, glow);
    grad.addColorStop(0, color(0.3 + pulse * 0.4));
    grad.addColorStop(1, color(0));
    ctx.beginPath();
    ctx.arc(x, y, glow, 0, TAU);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, 4.5 + pulse * 2, 0, TAU);
  ctx.fillStyle = color(muted ? 0.3 : 1);
  ctx.fill();
}

export function Visualiser({ notes, muted, onToggle }) {
  const [hovered, setHovered] = useState(-1);
  const total = notes.length;

  const canvasRef = useCanvas((ctx, w) => {
    const c = w / 2;
    const { started, orbits } = readOrbits();

    // The beat: an orbit passes here once per lap.
    ctx.beginPath();
    ctx.moveTo(c, c - c * (INNER - 0.06));
    ctx.lineTo(c, c - c * (OUTER + 0.06));
    ctx.strokeStyle = `rgb(${palette().ink} / 0.28)`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    for (let i = 0; i < total; i++) {
      drawOrbit(ctx, c, c * orbitRadius(i, total), orbits[i]?.phase ?? 0, orbits[i]?.age ?? Infinity,
        (a) => orbitColor(i, total, a), { started, muted: muted.includes(i), hovered: hovered === i });
    }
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
