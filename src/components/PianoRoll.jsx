import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { readOrbits } from '../audio/engine';
import { useCanvas } from '../hooks/useCanvas';
import { BAR_STEPS, RANGE, pitchesOf, place } from '../music/edit';
import { isBlackKey, midiToNote } from '../music/harmony';
import { orbitColor } from './orbitColor';
import './PianoRoll.css';

const ROW = { fine: 7.5, coarse: 22, max: 20 };
const EDGE_PX = 9; // right end of a note that changes its length
const coarse = window.matchMedia('(pointer: coarse)');
const ACCENT = '#2e5bc7';
const bassColor = (a) => `hsl(222 62% 48% / ${a})`;

const noteAt = (notes, { n, s }) => notes.find((x) => x.n === n && s >= x.s && s < x.s + x.l);

// --- Drawing ---

function drawGrid(ctx, w, { max, min, rowH }, cursor) {
  for (let n = max; n >= min; n--) {
    const y = (max - n) * rowH;
    if (isBlackKey(n)) {
      ctx.fillStyle = 'rgb(0 0 0 / 0.055)';
      ctx.fillRect(0, y, w, rowH);
    }
    if (cursor?.n === n) {
      ctx.fillStyle = 'rgb(46 91 199 / 0.1)';
      ctx.fillRect(0, y, w, rowH);
    }
    ctx.fillStyle = n % 12 === 0 ? 'rgb(0 0 0 / 0.22)' : 'rgb(0 0 0 / 0.04)'; // octaves start at C
    ctx.fillRect(0, y + rowH - 1, w, 1);
  }
  for (let s = 1; s < BAR_STEPS; s++) {
    ctx.fillStyle = `rgb(0 0 0 / ${s % 4 ? 0.06 : 0.2})`;
    ctx.fillRect(Math.round((s * w) / BAR_STEPS), 0, 1, (max - min + 1) * rowH);
  }
}

function drawNote(ctx, x, y, w, rowH, color, { muted, lit }) {
  const h = Math.max(5, rowH - 2);
  const top = y + (rowH - 1 - h) / 2;
  ctx.beginPath();
  ctx.roundRect(x + 1, top, w - 2, h, Math.min(4, h / 2));
  if (muted) {
    ctx.strokeStyle = color(0.5);
    ctx.lineWidth = 1.25;
    ctx.stroke();
    return;
  }
  if (lit) {
    ctx.shadowColor = color(0.9);
    ctx.shadowBlur = 12;
  }
  ctx.fillStyle = color(lit ? 1 : 0.72);
  ctx.fill();
  ctx.shadowBlur = 0;
  if (w > 16 && h >= 6) {
    ctx.fillStyle = 'rgb(255 255 255 / 0.6)'; // grip for the length
    ctx.fillRect(x + w - 6, top + h * 0.22, 1.5, h * 0.56);
  }
}

function drawTrack(ctx, w, geo, kind, { on, notes }, muted) {
  const { started, beat, orbits } = readOrbits();
  const cell = w / BAR_STEPS;
  const pitches = pitchesOf(notes);
  for (const x of notes) {
    const i = pitches.indexOf(x.n);
    const pos = kind === 'bass' ? beat : orbits[i]?.bar ?? 0;
    drawNote(ctx, x.s * cell, (geo.max - x.n) * geo.rowH, x.l * cell, geo.rowH,
      kind === 'bass' ? bassColor : (a) => orbitColor(i, pitches.length, a),
      { muted: !on || (kind === 'synth' && muted.includes(x.n)), lit: started && pos >= x.s && pos < x.s + x.l });
  }
  if (!started) return;
  ctx.fillStyle = ACCENT;
  ctx.globalAlpha = kind === 'bass' ? 1 : 0.35;
  ctx.fillRect(beat * cell - 1, 0, 2, (geo.max - geo.min + 1) * geo.rowH);
  ctx.globalAlpha = 1;
  // Each orbit has drifted to its own place in the bar.
  if (kind === 'synth') {
    pitches.forEach((n, i) => {
      ctx.fillStyle = '#1c1c1c';
      ctx.fillRect((orbits[i]?.bar ?? 0) * cell - 1.5, (geo.max - n) * geo.rowH - 1, 3, geo.rowH + 1);
    });
  }
}

// --- Component ---

// One bar that stands still. Click sets a note, drag moves it, its right end changes the length, a second click removes it.
export function PianoRoll({ kind, track, muted, onChange, onPreview, onMute }) {
  const { notes } = track;
  const { min, max } = RANGE[kind];
  const viewRef = useRef(null);
  const [height, setHeight] = useState(0);
  const [touch, setTouch] = useState(coarse.matches);
  const [cursor, setCursor] = useState(null); // cell under the pointer or the arrow keys
  const [pointer, setPointer] = useState('crosshair');
  const [frozen, setFrozen] = useState(null); // row height while dragging, so rows don't move under the note
  const drag = useRef(null);
  const length = useRef({ synth: 4, bass: 2 }); // new notes get the length used last

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setHeight(e.contentRect.height));
    ro.observe(viewRef.current);
    const onPointer = () => setTouch(coarse.matches);
    coarse.addEventListener('change', onPointer);
    return () => { ro.disconnect(); coarse.removeEventListener('change', onPointer); };
  }, []);

  // The zoom follows the notes: all of them fit if the rows stay big enough to hit. Everything else is a scroll away.
  const pitches = pitchesOf(notes);
  const low = pitches[0] ?? (kind === 'bass' ? 36 : 60);
  const high = pitches.at(-1) ?? low;
  const fitted = Math.min(ROW.max, Math.max(touch ? ROW.coarse : ROW.fine, height / Math.max(high - low + 3, 15)));
  const rowH = frozen ?? fitted;
  const rows = max - min + 1;

  const last = useRef(null);
  useLayoutEffect(() => {
    const view = viewRef.current;
    if (!height || frozen) return;
    const prev = last.current;
    last.current = { kind, rowH };
    const top = (max - high) * rowH;
    const bottom = (max - low + 1) * rowH;
    if (prev?.kind === kind) {
      if (prev.rowH !== rowH) view.scrollTop = ((view.scrollTop + height / 2) * rowH) / prev.rowH - height / 2;
      const visible = top >= view.scrollTop && bottom <= view.scrollTop + height;
      if (visible || bottom - top > height) return;
    }
    view.scrollTop = (top + bottom - height) / 2;
  }, [height, frozen, kind, high, low, max, rowH]);

  // The canvas covers just the visible part and is drawn shifted by the scroll position.
  const canvasRef = useCanvas((ctx, w) => {
    const geo = { min, max, rowH };
    ctx.save();
    ctx.translate(0, -viewRef.current.scrollTop);
    drawGrid(ctx, w, geo, cursor);
    if (cursor && !noteAt(notes, cursor)) {
      ctx.fillStyle = 'rgb(46 91 199 / 0.18)';
      ctx.fillRect((cursor.s * w) / BAR_STEPS, (max - cursor.n) * rowH, w / BAR_STEPS, rowH);
    }
    drawTrack(ctx, w, geo, kind, track, muted);
    ctx.restore();
  });

  const locate = (e) => {
    const box = canvasRef.current.getBoundingClientRect();
    const clamp = (v, top) => Math.min(top, Math.max(0, v));
    const cell = box.width / BAR_STEPS;
    const x = e.clientX - box.left;
    const at = {
      n: max - clamp(Math.floor((e.clientY - box.top + viewRef.current.scrollTop) / rowH), rows - 1),
      s: clamp(Math.floor(x / cell), BAR_STEPS - 1),
      end: clamp(Math.round(x / cell), BAR_STEPS),
    };
    const note = noteAt(notes, at);
    return { ...at, note, edge: Boolean(note) && (note.s + note.l) * cell - x < Math.min(EDGE_PX, note.l * cell * 0.4) };
  };

  const without = (note) => notes.filter((x) => x !== note);

  const add = (at) => {
    const note = { n: at.n, s: at.s, l: Math.min(length.current[kind], BAR_STEPS - at.s) };
    // Fill the gap up to the next note rather than replacing it.
    const next = notes.filter((x) => x.s > at.s && (kind === 'bass' || x.n === at.n)).map((x) => x.s);
    note.l = Math.min(note.l, Math.min(...next, BAR_STEPS) - at.s);
    if (!onChange(place(kind, notes, note))) return null;
    onPreview(note.n);
    return note;
  };

  // On a touch screen a swipe scrolls, unless it starts on a note.
  const onNote = useRef(null);
  useEffect(() => { onNote.current = (t) => Boolean(locate(t).note); });
  useEffect(() => {
    const el = canvasRef.current;
    const onTouch = (e) => { if (e.touches.length === 1 && onNote.current(e.touches[0])) e.preventDefault(); };
    el.addEventListener('touchstart', onTouch, { passive: false });
    return () => el.removeEventListener('touchstart', onTouch);
  }, [canvasRef]);

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    const at = locate(e);
    if (!at.note && e.pointerType === 'touch') return; // becomes a tap or a scroll, see onClick
    const note = at.note ?? add(at);
    if (!note) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setFrozen(rowH);
    // Everything is worked out from the notes as they were, so passing over a note doesn't destroy it.
    drag.current = { note, others: without(at.note), mode: !at.note || at.edge ? 'length' : 'move', grab: at.s - note.s, existed: Boolean(at.note), moved: false, now: note };
  };

  const onPointerMove = (e) => {
    const at = locate(e);
    const d = drag.current;
    if (!d) {
      if (e.pointerType === 'touch') return;
      if (at.n !== cursor?.n || at.s !== cursor?.s) setCursor({ n: at.n, s: at.s });
      setPointer(at.edge ? 'ew-resize' : at.note ? 'grab' : 'crosshair');
      return;
    }
    const box = canvasRef.current.getBoundingClientRect();
    if (e.clientY < box.top) viewRef.current.scrollTop -= rowH;
    if (e.clientY > box.bottom) viewRef.current.scrollTop += rowH;
    const { note } = d;
    const next = d.mode === 'length'
      ? { ...note, l: Math.max(1, at.end - note.s) }
      : { ...note, n: at.n, s: Math.min(BAR_STEPS - note.l, Math.max(0, at.s - d.grab)) };
    // A fresh note keeps its given length until the pointer leaves it.
    if (d.mode === 'length' && !d.existed && !d.moved && at.s === note.s) return;
    if (next.n === d.now.n && next.s === d.now.s && next.l === d.now.l) return;
    if (!onChange(place(kind, d.others, next))) return;
    if (next.n !== d.now.n) onPreview(next.n);
    d.moved = true;
    d.now = next;
    length.current[kind] = next.l;
    setCursor({ n: next.n, s: next.s });
  };

  const onPointerUp = (e) => {
    const d = drag.current;
    if (!d) return;
    if (e.type === 'pointerup' && d.existed && !d.moved && d.mode === 'move') onChange(d.others);
    drag.current = null;
    setFrozen(null);
  };

  const onKeyDown = (e) => {
    const c = cursor ?? { n: low, s: 0 };
    const note = noteAt(notes, c);
    const by = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (by && e.shiftKey && by[1] && note) {
      const l = Math.min(BAR_STEPS - note.s, Math.max(1, note.l + by[1]));
      length.current[kind] = l;
      onChange(place(kind, without(note), { ...note, l }));
      setCursor({ n: note.n, s: note.s });
    } else if (by) {
      const next = { n: Math.min(max, Math.max(min, c.n + by[0])), s: Math.min(BAR_STEPS - 1, Math.max(0, c.s + by[1])) };
      setCursor(next);
      const y = (max - next.n) * rowH;
      const view = viewRef.current;
      view.scrollTop = Math.min(y, Math.max(view.scrollTop, y + rowH - height));
    } else if (e.key === 'Enter' || ((e.key === 'Delete' || e.key === 'Backspace') && note)) {
      setCursor(c);
      if (note) onChange(without(note));
      else add(c);
    } else if (e.code === 'KeyM' && kind === 'synth' && pitches.includes(c.n)) {
      e.stopPropagation(); // M is also a bass key
      onMute(c.n);
    } else return;
    e.preventDefault();
  };

  const here = cursor && noteAt(notes, cursor);
  const spoken = cursor && `${midiToNote(cursor.n)}, step ${cursor.s + 1}, ${here ? `note, length ${here.l}` : 'empty'}${muted.includes(cursor.n) ? ', muted' : ''}`;

  return (
    <div className="roll" ref={viewRef}>
      <div className="roll-sheet" style={{ height: rows * rowH, '--row': `${rowH}px` }}>
        <div className="roll-keys" aria-hidden="true" onPointerDown={(e) => {
          const n = Number(e.target.dataset.note);
          if (n) onPreview(n);
        }}>
          {Array.from({ length: rows }, (_, i) => max - i).map((n) => {
            const used = pitches.includes(n);
            // Small rows: a name needs the space of two, so C gives way to a note next to it.
            const named = used ? rowH >= 11 || !pitches.includes(n + 1) : n % 12 === 0 && (rowH >= 11 || !(pitches.includes(n - 1) || pitches.includes(n + 1)));
            return (
              <div key={n} data-note={n} className={`roll-key${isBlackKey(n) ? ' roll-key--black' : ''}${used ? ' roll-key--used' : ''}`}>
                {(named || cursor?.n === n) && <span>{midiToNote(n)}</span>}
              </div>
            );
          })}
        </div>
        <canvas
          ref={canvasRef}
          style={{ height, cursor: pointer }}
          tabIndex={0}
          role="application"
          aria-label={`Piano roll for the ${kind}, one bar. Arrow keys choose a place, Enter sets or removes a note, Shift with left or right changes its length${kind === 'synth' ? ', M mutes the pitch' : ''}.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={() => { if (!drag.current) setCursor(null); }}
          onContextMenu={(e) => {
            e.preventDefault();
            const { note } = locate(e);
            if (note && !drag.current) onChange(without(note));
          }}
          onClick={(e) => {
            if (e.nativeEvent.pointerType !== 'touch') return;
            const at = locate(e);
            if (!at.note) add(at);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <span className="sr-only" aria-live="polite">{spoken}</span>
    </div>
  );
}
