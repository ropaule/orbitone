import { useEffect, useRef, useState } from 'react';
import { readOrbits } from '../audio/engine';
import { THEMES, ramp, toCss } from '../themes';
import { LIQUID_AT, RINGS_AT, Visual, wellDepth, wellRadius } from '../visuals/Visual';

const TAU = 2 * Math.PI;
const NEVER = 99;
const STEPS_PER_TURN = 16; // of a dot in the liquid: one bar, or it would whip the paint up
const coarse = window.matchMedia('(pointer: coarse)');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// What the pictures need to know about every orbit, see Visual.js.
function readVoices({ kind, theme, muted, hovered, playing }, ages) {
  const look = THEMES[theme];
  const { started, orbits } = readOrbits();
  const n = orbits.length;
  const s = { started, ph: [], hp: [], hit: [], spd: [], col: [], fresh: [], drop: 1 };
  const stops = (kind === 'well' && look.well.notes) || look.notes;
  let drops = 0;
  orbits.forEach(({ pos, phase, age, lap }, i) => {
    const off = muted.includes(i);
    const turn = kind === 'liquid' ? (pos / STEPS_PER_TURN) % 1 : phase;
    const turnSeconds = kind === 'liquid' ? (lap * STEPS_PER_TURN) / 4 : lap;
    const since = started && !off ? age : Infinity;
    if (since < (ages[i] ?? Infinity) && since < 0.2) s.fresh.push(i);
    ages[i] = since;
    s.ph.push(turn);
    s.hp.push(Number.isFinite(since) ? (((turn - since / turnSeconds) % 1) + 1) % 1 : 0);
    // The light fades within a lap, however long that is.
    s.hit.push(Math.min(NEVER, since * (kind === 'liquid' ? 1 : Math.max(1, Math.sqrt(2.4 / lap)))));
    s.spd.push(playing ? 1 / turnSeconds : 0);
    s.col.push(off ? mix(ramp(stops, i, n), look.muted, 0.88) : ramp(stops, i, n));
    drops += off ? 0 : 1 / lap;
    if (hovered === i && !off && kind !== 'well' && kind !== 'liquid') s.hit[i] = Math.min(s.hit[i], 0.25);
  });
  s.drop = Math.min(1, Math.max(0.42, Math.sqrt(5 / Math.max(drops, 1)))); // many notes, small drops
  return s;
}

// For browsers without WebGL2: the same lines and dots, drawn flat.
function drawFlat(canvas, s, theme) {
  const ctx = canvas.getContext('2d');
  const c = canvas.width / 2;
  const look = THEMES[theme];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  s.ph.forEach((ph, i) => {
    const r = (RINGS_AT.from + i * RINGS_AT.gap(s.ph.length)) * c;
    const lit = Math.exp(-s.hit[i] * 2.2);
    ctx.lineWidth = c / 180;
    ctx.strokeStyle = toCss(look.rings.ink, 0.25 + 0.5 * lit);
    ctx.beginPath();
    ctx.arc(c, c, r, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = toCss(s.col[i]);
    ctx.beginPath();
    ctx.arc(c + Math.sin(ph * TAU) * r, c - Math.cos(ph * TAU) * r, c * (0.017 + 0.008 * lit), 0, TAU);
    ctx.fill();
  });
}

// The orbit under a point of the disc (-1 to 1), or -1.
function orbitAt(x, y, { kind, theme, count }, visual) {
  if (kind === 'well' && visual?.vp) {
    const m = visual.vp;
    let best = [0.05, -1];
    for (let i = 0; i < count; i++) {
      const r = wellRadius(i, count);
      for (let k = 0; k < 90; k++) {
        const p = [Math.sin((k / 90) * TAU) * r, wellDepth(r), -Math.cos((k / 90) * TAU) * r];
        const [px, py, , pw] = [0, 1, 2, 3].map((row) => m[row] * p[0] + m[4 + row] * p[1] + m[8 + row] * p[2] + m[12 + row]);
        const d = Math.hypot(px / pw - x, py / pw - y);
        if (d < best[0]) best = [d, i];
      }
    }
    return best[1];
  }
  let r = Math.hypot(x, y);
  const at = kind === 'liquid' ? LIQUID_AT : RINGS_AT;
  if (kind !== 'liquid' && THEMES[theme].rings.glass) r *= 1.105 + 0.06 * r ** 6; // the slab of glass bends the view
  const gap = at.gap(count);
  const i = Math.round((r - at.from) / gap);
  return i >= 0 && i < count && Math.abs(r - at.from - i * gap) < Math.min(gap / 2, 0.06) ? i : -1;
}

// The disc in the middle. A click on an orbit mutes it.
// `graphics` is auto, full or light. Auto steps down on a slow machine and calls `onSlow` when even that isn't enough.
export function Visualiser({ notes, muted, theme, visual: wanted, graphics, status, onToggle, onSlow }) {
  const [hovered, setHovered] = useState(-1);
  const [flat, setFlat] = useState(false);
  const [simple, setSimple] = useState(false); // this graphics card cannot draw the well and the liquid
  const kind = simple && ['well', 'liquid'].includes(wanted) ? 'rings' : wanted;
  const canvasRef = useRef(null);
  const visual = useRef(null);
  const now = useRef({});
  useEffect(() => { now.current = { kind, theme, muted, hovered, graphics, status, onSlow, count: notes.length, playing: status === 'playing' }; });

  // Stop empties the bowl, and the well is entered anew.
  useEffect(() => {
    const V = visual.current;
    if (!V) return;
    V.dive = calm.matches ? 9 : 0;
    if (status === 'stopped' && V.v) V.liquidInit(THEMES[now.current.theme].liquid);
  }, [status === 'stopped', kind]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const canvas = canvasRef.current;
    let raf;
    let last = 0;
    let slow = 0;
    let busy = 0; // keep drawing until then
    let before = '';
    let width = 0;
    const ages = [];

    const begin = () => {
      try {
        visual.current = new Visual(canvas);
        visual.current.dive = calm.matches ? 9 : 0;
        setSimple(!visual.current.hdr);
      } catch {
        visual.current = null;
        setFlat(true);
      }
    };
    begin();

    const resize = new ResizeObserver(([e]) => { width = e.contentRect.width; before = ''; });
    resize.observe(canvas);

    const frame = (time) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (time - last) / 1000);
      last = time;
      const state = now.current;
      const V = visual.current;
      if (!width || !state.kind || V?.gl.isContextLost()) return;

      // Nothing moves: don't draw the same picture again.
      const key = [state.kind, state.theme, state.hovered, state.status, state.muted, state.count, state.graphics].join();
      if (key !== before) busy = time + (state.kind === 'liquid' ? 7000 : 1200);
      before = key;
      if (!state.playing && state.kind !== 'well' && time > busy) return;

      const light = state.graphics === 'light' || (state.graphics === 'auto' && coarse.matches);
      if (V && state.graphics !== 'auto') V.quality = light ? 0.5 : 1;
      else if (V && light) V.quality = Math.min(V.quality, 0.65);
      const size = Math.round(Math.min(1400, width * Math.min(window.devicePixelRatio, V?.quality < 0.6 ? 1 : 2)));
      if (Math.abs(canvas.width - size) > 1) { canvas.width = size; canvas.height = size; }

      const s = readVoices(state, ages);
      const look = THEMES[state.theme];
      if (!V) { drawFlat(canvas, s, state.theme); return; }
      V.t += dt;
      if (state.playing) V.dive += dt;
      if (state.kind === 'liquid') {
        V.liquidStep(s, look.liquid, Math.max(dt, 0.004));
        V.liquid(s, look.liquid);
      } else if (state.kind === 'well') V.well(s, look.well);
      else V.rings(s, look.rings, state.kind === 'arcs' ? 1 : 0);

      if (state.graphics !== 'auto') return;
      slow = slow * 0.97 + (dt > (V.quality > 0.5 ? 0.03 : 0.048) ? 0.03 : 0);
      if (slow < 0.8) return;
      slow = 0;
      if (V.quality > 0.5) {
        V.quality = 0.5;
        if (V.v) V.liquidInit(look.liquid);
      } else if (state.kind === 'well' || state.kind === 'liquid') state.onSlow();
    };
    raf = requestAnimationFrame(frame);

    const lost = (e) => e.preventDefault(); // without this it never comes back
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', begin);
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', begin);
    };
  }, []);

  const find = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    return orbitAt(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2, { kind, theme, count: notes.length }, visual.current);
  };

  return (
    <div className="port" data-visual={flat ? 'rings' : kind}>
      <canvas
        ref={canvasRef}
        aria-hidden="true" /* the piano roll is the accessible version */
        style={{ cursor: hovered >= 0 ? 'pointer' : 'default' }}
        onPointerMove={(e) => e.pointerType === 'mouse' && setHovered(find(e))}
        onPointerLeave={() => setHovered(-1)}
        onClick={(e) => { const i = find(e); if (i >= 0) onToggle(i); }}
      />
      <i className="frame" />
      <i className="ring" />
      <i className="dome" />
      {hovered >= 0 && hovered < notes.length && <span className="port-note" aria-hidden="true">{notes[hovered]}{muted.includes(hovered) && ' muted'}</span>}
    </div>
  );
}
