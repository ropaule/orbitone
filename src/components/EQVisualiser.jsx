import { useRef } from 'react';
import * as Tone from 'tone';
import { analyser } from '../audio/output';
import { palette } from '../themes';
import { useCanvas } from '../hooks/useCanvas';

const POINTS = 48;
const LOW_HZ = 50;
const HIGH_HZ = 14000;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function drawLayer(ctx, pts, h, blur, hue, alphaBase, alphaTop) {
  ctx.save();
  ctx.filter = `blur(${blur}px)`;
  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, `hsla(${hue}, 72%, 45%, ${alphaBase})`);
  grad.addColorStop(0.5, `hsla(${hue - 10}, 80%, 60%, ${alphaBase * 0.6})`);
  grad.addColorStop(1, `hsla(${hue - 20}, 90%, 75%, ${alphaTop})`);

  ctx.beginPath();
  ctx.moveTo(pts[0].x, h);
  ctx.lineTo(pts[0].x, pts[0].y);
  for (let i = 0; i < pts.length - 1; i++) {
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
  }
  ctx.lineTo(pts.at(-1).x, pts.at(-1).y);
  ctx.lineTo(pts.at(-1).x, h);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
}

// Spectrum as a soft cloud. Frequencies are spaced like pitch, so bass doesn't crowd one edge.
export function EQVisualiser() {
  const levels = useRef(new Float32Array(POINTS));

  const canvasRef = useCanvas((ctx, w, h, now) => {
    const bins = analyser.getValue();
    const binHz = Tone.getContext().sampleRate / 2 / bins.length;
    const pts = Array.from({ length: POINTS }, (_, i) => {
      const from = LOW_HZ * (HIGH_HZ / LOW_HZ) ** (i / POINTS);
      const to = LOW_HZ * (HIGH_HZ / LOW_HZ) ** ((i + 1) / POINTS);
      let db = -Infinity;
      for (let b = Math.floor(from / binHz); b <= Math.floor(to / binHz); b++) db = Math.max(db, bins[b]);
      const level = Math.min(1, Math.max(0, (db + 95) / 80));
      const idle = reducedMotion.matches ? 0.03 : 0.04 * (0.5 + 0.5 * Math.sin(now / 1800 + i * 0.5));
      levels.current[i] = levels.current[i] * 0.6 + Math.max(level, idle) * 0.4;
      // Overshoot both edges so the blur doesn't fade them out.
      return { x: (i / (POINTS - 1)) * (w + 80) - 40, y: h - levels.current[i] * h * 0.85 };
    });
    const { hue } = palette();
    drawLayer(ctx, pts, h, h / 6, hue, 0.5, 0);
    drawLayer(ctx, pts, h, h / 13, hue - 10, 0.6, 0.04);
    drawLayer(ctx, pts, h, h / 40, hue - 25, 0.7, 0.1);
  });

  return <canvas ref={canvasRef} className="spectrum" aria-hidden="true" />;
}
