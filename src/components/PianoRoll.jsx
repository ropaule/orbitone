import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { readOrbits } from '../audio/engine';
import { lapBeats } from '../audio/clock';
import { useCanvas } from '../hooks/useCanvas';
import { isBlackKey, midiToNote } from '../music/harmony';
import { orbitColor } from './orbitColor';
import './PianoRoll.css';

const ROW = { fine: 11, coarse: 22, max: 24 };
const PLAYHEAD = 0.16; // share of the width, leaves room to see what just sounded
const coarse = window.matchMedia('(pointer: coarse)');

// --- Drawing ---

function drawRows(ctx, w, { range, rowH }, hover) {
  for (let n = range.max; n >= range.min; n--) {
    const y = (range.max - n) * rowH;
    if (isBlackKey(n)) {
      ctx.fillStyle = 'rgb(0 0 0 / 0.055)';
      ctx.fillRect(0, y, w, rowH);
    }
    if (hover?.note === n) {
      ctx.fillStyle = 'rgb(46 91 199 / 0.12)';
      ctx.fillRect(0, y, w, rowH);
    }
    ctx.fillStyle = n % 12 === 0 ? 'rgb(0 0 0 / 0.22)' : 'rgb(0 0 0 / 0.05)'; // octaves start at C
    ctx.fillRect(0, y + rowH - 1, w, 1);
  }
}

function drawBar(ctx, x, y, len, rowH, color, { muted, lit }) {
  const h = Math.max(4, rowH - 3);
  ctx.beginPath();
  ctx.roundRect(x, y + (rowH - 1 - h) / 2, len, h, Math.min(4, h / 2));
  if (muted) {
    ctx.strokeStyle = color(0.5);
    ctx.lineWidth = 1.25;
    ctx.stroke();
    return;
  }
  if (lit > 0) {
    ctx.shadowColor = color(0.9);
    ctx.shadowBlur = 14 * lit;
  }
  ctx.fillStyle = color(0.8 + 0.2 * lit);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function vline(ctx, x, h, alpha, width = 1) {
  ctx.fillStyle = `rgb(0 0 0 / ${alpha})`;
  ctx.fillRect(Math.round(x - width / 2), 0, width, h);
}

// The orbits unrolled: time runs to the left, and each row repeats at its own pace.
function drawOrbits(ctx, w, h, geo, { notes, muted, shift }) {
  const { started, beats, phases, ages } = readOrbits();
  const beatPx = Math.min(110, Math.max(48, w / 8));
  const x0 = w * PLAYHEAD;

  for (let k = -Math.ceil(x0 / beatPx); k * beatPx < w; k++) {
    const bar = (Math.floor(beats) + k) % 4 === 0;
    vline(ctx, x0 + (k - (beats % 1)) * beatPx, h, bar ? 0.16 : 0.06);
  }
  notes.forEach((n, i) => {
    const lap = lapBeats(i, shift) * beatPx;
    const y = (geo.range.max - n) * geo.rowH;
    const phase = phases[i] ?? 0;
    const color = (a) => orbitColor(i, notes.length, a);
    for (let k = -Math.ceil(x0 / lap) - 1; ; k++) {
      const x = x0 + (k - phase) * lap;
      if (x > w) break;
      const isPast = k < 0 || (k === 0 && started);
      if (isPast && ((phase - k) * lap) / beatPx > beats + 0.01) continue; // before the first beat
      if (k < 0 && !started) continue;
      drawBar(ctx, x, y, beatPx * 0.3, geo.rowH, color, {
        muted: muted.includes(n),
        lit: k === 0 && started ? Math.max(0, 1 - ages[i] / 0.35) : 0,
      });
    }
  });
  ctx.fillStyle = '#2e5bc7';
  ctx.fillRect(x0 - 1, 0, 2, h);
}

function drawBass(ctx, w, h, geo, { bass, bassRate, bassOn }) {
  const { started, beats } = readOrbits();
  const cell = w / bass.length;
  const at = started ? (beats * bassRate) % bass.length : -1;
  for (let i = 0; i <= bass.length; i++) vline(ctx, i * cell, h, i % bassRate === 0 ? 0.18 : 0.06);
  bass.forEach((n, i) => {
    if (n === null) return;
    drawBar(ctx, i * cell + 2, (geo.range.max - n) * geo.rowH, cell - 4, geo.rowH,
      (a) => `hsl(222 62% 48% / ${a})`, { muted: !bassOn, lit: Math.floor(at) === i ? 1 - (at % 1) : 0 });
  });
  if (at >= 0) {
    ctx.fillStyle = '#2e5bc7';
    ctx.fillRect(at * cell - 1, 0, 2, h);
  }
}

// --- Component ---

// One roll for both tracks. `track` says how: { kind, notes, limits, columns, has, set, clear, move, preview, label }.
export function PianoRoll({ track, patch, shift }) {
  const viewRef = useRef(null);
  const [height, setHeight] = useState(0);
  const [touch, setTouch] = useState(coarse.matches);
  const [cursor, setCursor] = useState(null); // cell under the pointer or the arrow keys
  const [frozen, setFrozen] = useState(null); // row height while dragging, so rows don't move under the note
  const drag = useRef(null);
  const bass = track.kind === 'bass';

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setHeight(e.contentRect.height));
    ro.observe(viewRef.current);
    const onPointer = () => setTouch(coarse.matches);
    coarse.addEventListener('change', onPointer);
    return () => { ro.disconnect(); coarse.removeEventListener('change', onPointer); };
  }, []);

  // The zoom follows the notes: all of them fit if the rows stay big enough to hit. Everything else is a scroll away.
  const { min, max } = track.limits;
  const low = Math.min(...track.notes);
  const high = Math.max(...track.notes);
  const span = Math.max(track.notes.length ? high - low + 5 : 0, 18);
  const fitted = Math.min(ROW.max, Math.max(touch ? ROW.coarse : ROW.fine, height / span));
  const rowH = frozen ?? fitted;
  const rows = max - min + 1;

  const last = useRef(null);
  useLayoutEffect(() => {
    const view = viewRef.current;
    if (!height || frozen) return;
    const prev = last.current;
    last.current = { kind: track.kind, rowH };
    const same = prev?.kind === track.kind;
    if (same && prev.rowH !== rowH) view.scrollTop = ((view.scrollTop + height / 2) * rowH) / prev.rowH - height / 2;
    const top = (max - high) * rowH;
    const bottom = (max - low + 1) * rowH;
    const hidden = top < view.scrollTop || bottom > view.scrollTop + height;
    if (!same) view.scrollTop = ((Number.isFinite(top) ? top + bottom : rows * rowH) - height) / 2;
    else if (hidden && bottom - top <= height) view.scrollTop = (top + bottom - height) / 2;
  }, [height, frozen, track.kind, high, low, max, rows, rowH]);

  // The canvas covers just the visible part and is drawn shifted by the scroll position.
  const canvasRef = useCanvas((ctx, w) => {
    const geo = { range: track.limits, rowH };
    const sheet = rows * rowH;
    ctx.save();
    ctx.translate(0, -viewRef.current.scrollTop);
    drawRows(ctx, w, geo, cursor);
    if (bass) {
      if (cursor) {
        ctx.fillStyle = 'rgb(46 91 199 / 0.16)';
        ctx.fillRect((cursor.step * w) / track.columns, (max - cursor.note) * rowH, w / track.columns, rowH);
      }
      drawBass(ctx, w, sheet, geo, patch);
    } else {
      drawOrbits(ctx, w, sheet, geo, { ...patch, shift });
    }
    ctx.restore();
  });

  const cellAt = (e) => {
    const box = canvasRef.current.getBoundingClientRect();
    const clamp = (v, top) => Math.min(top, Math.max(0, v));
    return {
      note: max - clamp(Math.floor((e.clientY - box.top + viewRef.current.scrollTop) / rowH), rows - 1),
      step: clamp(Math.floor(((e.clientX - box.left) / box.width) * track.columns), track.columns - 1),
    };
  };

  const toggle = (cell) => {
    if (track.has(cell)) track.clear(cell);
    else if (track.set(cell)) track.preview(cell.note);
  };

  // Mouse and pen press to set and drag to move. Touch taps, so that a swipe can scroll.
  const onPointerDown = (e) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const cell = cellAt(e);
    const existed = track.has(cell);
    if (!existed) {
      if (!track.set(cell)) return;
      track.preview(cell.note);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setFrozen(rowH);
    drag.current = { cell, existed, moved: false };
  };

  const onPointerMove = (e) => {
    if (e.pointerType === 'touch') return;
    const cell = cellAt(e);
    if (cell.note !== cursor?.note || cell.step !== cursor?.step) setCursor(cell);
    const d = drag.current;
    if (d) {
      const box = canvasRef.current.getBoundingClientRect();
      if (e.clientY < box.top) viewRef.current.scrollTop -= rowH;
      if (e.clientY > box.bottom) viewRef.current.scrollTop += rowH;
    }
    if (!d || (cell.note === d.cell.note && (!bass || cell.step === d.cell.step))) return;
    d.moved = true;
    if (track.move(d.cell, cell)) {
      if (cell.note !== d.cell.note) track.preview(cell.note);
      d.cell = cell;
    }
  };

  const onPointerUp = () => {
    const d = drag.current;
    if (d?.existed && !d.moved) track.clear(d.cell);
    drag.current = null;
    setFrozen(null);
  };

  const onKeyDown = (e) => {
    const c = cursor ?? { note: track.notes[0] ?? min + 12, step: 0 };
    const by = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (by) {
      e.preventDefault();
      const next = {
        note: Math.min(max, Math.max(min, c.note + by[0])),
        step: Math.min(track.columns - 1, Math.max(0, c.step + by[1])),
      };
      setCursor(next);
      const y = (max - next.note) * rowH;
      const view = viewRef.current;
      view.scrollTop = Math.min(y, Math.max(view.scrollTop, y + rowH - height));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      setCursor(c);
      toggle(c);
    }
  };

  const spoken = cursor && `${midiToNote(cursor.note)}${bass ? `, step ${cursor.step + 1}` : ''}, ${track.has(cursor) ? 'on' : 'off'}`;

  return (
    <div className="roll" ref={viewRef}>
      <div className="roll-sheet" style={{ height: rows * rowH, '--row': `${rowH}px` }}>
        <div className="roll-keys" aria-hidden="true" onPointerDown={(e) => {
          const n = Number(e.target.dataset.note);
          if (n) track.preview(n);
        }}>
          {Array.from({ length: rows }, (_, i) => max - i).map((n) => {
            const used = track.notes.includes(n);
            return (
              <div key={n} data-note={n} className={`roll-key${isBlackKey(n) ? ' roll-key--black' : ''}${used ? ' roll-key--used' : ''}`}>
                {(n % 12 === 0 || used || cursor?.note === n) && midiToNote(n)}
              </div>
            );
          })}
        </div>
        <canvas
          ref={canvasRef}
          style={{ height }}
          tabIndex={0}
          role="application"
          aria-label={`${track.label}. Arrow keys choose a place, Enter sets or removes a note.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={() => setCursor(null)}
          onClick={(e) => { if (e.nativeEvent.pointerType === 'touch') toggle(cellAt(e)); }}
          onKeyDown={onKeyDown}
        />
      </div>
      <span className="sr-only" aria-live="polite">{spoken}</span>
    </div>
  );
}
