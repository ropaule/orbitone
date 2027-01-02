import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { readOrbits } from '../audio/engine';
import { useCanvas } from '../hooks/useCanvas';
import { BAR_STEPS, RANGE, moveGroup, paste, pitchesOf, place, stretchGroup } from '../music/edit';
import { MAX_VOICES, isBlackKey, midiToNote } from '../music/harmony';
import { palette, ramp, THEMES, toCss } from '../themes';
import { Ruler } from './Ruler';

const ROW = { fine: 7.5, coarse: 22, max: 20 };
const CELL = { touch: 9, max: 60 }; // px per sixteenth; a finger needs some room, a mouse gets the whole loop
const KEYS_PX = 52;
const RULER_PX = 28;
const GAP_PX = 18; // between two lines, with the numbers of the bars
const LINE_BARS = 4; // longer loops continue on a second line, a mouse could not hit the steps otherwise
const EDGE_PX = 9; // right end of a note that changes its length
const CLICK_PX = 4;
const coarse = window.matchMedia('(pointer: coarse)');
const accent = (a = 1) => toCss(palette().accent, a);
const { min: MIN, max: MAX } = RANGE;
const ROWS = MAX - MIN + 1;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const noteAt = (notes, { n, s }) => notes.find((x) => x.n === n && s >= x.s && s < x.s + x.l);
const keyOf = (x) => `${x.n}:${x.s}`; // two notes never share pitch and start
const keysOf = (notes) => new Set(notes.map(keyOf));
const inBox = (x, { a, b }) =>
  x.n >= Math.min(a.n, b.n) && x.n <= Math.max(a.n, b.n) && x.s <= Math.max(a.s, b.s) && x.s + x.l > Math.min(a.s, b.s);

// --- Drawing ---

function drawGrid(ctx, { rowH, cell, steps, left, width }, cursor) {
  const { line, strong, shade } = palette();
  for (let n = MAX; n >= MIN; n--) {
    const y = (MAX - n) * rowH;
    if (isBlackKey(n)) {
      ctx.fillStyle = shade;
      ctx.fillRect(left, y, width, rowH);
    }
    if (cursor?.n === n) {
      ctx.fillStyle = accent(0.1);
      ctx.fillRect(left, y, width, rowH);
    }
    ctx.fillStyle = n % 12 === 0 ? strong : line; // octaves start at C
    ctx.fillRect(left, y + rowH - 1, width, 1);
  }
  for (let s = 1; s < steps; s++) {
    if (s % 4 && cell < 7) continue; // too dense to help
    ctx.fillStyle = s % 4 ? line : strong;
    const bar = s % BAR_STEPS === 0;
    for (let k = bar ? 2 : 1; k > 0; k--) ctx.fillRect(Math.round(s * cell), 0, bar ? 1.5 : 1, ROWS * rowH);
  }
}

// rgb: the colour of the voice
function drawNote(ctx, x, y, w, rowH, rgb, { muted, lit, picked }) {
  const { draw, mark } = palette();
  const h = Math.max(5, rowH - 2);
  const top = y + (rowH - 1 - h) / 2;
  const light = (t) => toCss(rgb.map((v) => v + (1 - v) * t));
  ctx.beginPath();
  ctx.roundRect(x + 1, top, w - 2, h, draw === 'outline' ? 0 : Math.min(draw === 'glow' ? 3 : 5, h / 2));
  if (muted) {
    ctx.strokeStyle = picked ? mark : toCss(rgb, 0.5);
    ctx.lineWidth = 1.25;
    ctx.stroke();
    return;
  }
  if (lit || draw !== 'gloss') {
    ctx.shadowColor = toCss(rgb, lit ? 1 : 0.6);
    ctx.shadowBlur = lit ? 14 : 7;
  }
  if (draw === 'outline') {
    ctx.fillStyle = toCss(rgb, lit || picked ? 0.9 : 0.38);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = toCss(rgb);
    ctx.fillRect(x + 1, top, Math.min(4, w / 3), h);
    ctx.strokeStyle = picked ? mark : toCss(rgb);
    ctx.lineWidth = picked ? 2 : 1.25;
    ctx.stroke();
    return;
  }
  const fill = ctx.createLinearGradient(0, top, 0, top + h);
  const up = lit ? 0.3 : 0;
  fill.addColorStop(0, light(Math.min(1, (draw === 'glow' ? 0.45 : 0.34) + up)));
  fill.addColorStop(0.55, light(up));
  fill.addColorStop(1, draw === 'glow' ? toCss(rgb.map((v) => v * 0.82)) : light(up));
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  if (picked) {
    ctx.strokeStyle = mark;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (w > 16 && h >= 6) {
    ctx.fillStyle = 'rgb(255 255 255 / 0.6)'; // grip for the length
    ctx.fillRect(x + w - 6, top + h * 0.22, 1.5, h * 0.56);
  }
}

function drawTrack(ctx, { rowH, cell, steps }, kind, notes, muted, selection) {
  const { started, beat: run, orbits } = readOrbits();
  const beat = run % steps;
  const pitches = pitchesOf(notes);
  for (const x of notes) {
    const i = pitches.indexOf(x.n);
    const pos = kind === 'bass' ? beat : orbits[i]?.pos ?? 0;
    drawNote(ctx, x.s * cell, (MAX - x.n) * rowH, x.l * cell, rowH,
      ramp(THEMES[palette().theme].notes, i, pitches.length),
      { muted: muted.includes(x.n), lit: started && pos >= x.s && pos < x.s + x.l, picked: selection.has(keyOf(x)) });
  }
  if (!started) return;
  ctx.fillStyle = accent();
  ctx.globalAlpha = kind === 'bass' ? 1 : 0.35;
  ctx.fillRect(beat * cell - 1, 0, 2, ROWS * rowH);
  ctx.globalAlpha = 1;
  // Each orbit has drifted to its own place in the loop.
  if (kind === 'synth') {
    pitches.forEach((n, i) => {
      ctx.fillStyle = palette().head;
      ctx.fillRect((orbits[i]?.pos ?? 0) * cell - 1.5, (MAX - n) * rowH - 1, 3, rowH + 1);
    });
  }
}

// The strip above every line but the first, which has the ruler.
function drawNumbers(ctx, y, { cell, left, width, from }) {
  ctx.fillStyle = palette().strong;
  ctx.fillRect(0, y, width, GAP_PX);
  ctx.fillStyle = palette().text;
  ctx.font = `600 11px ${getComputedStyle(ctx.canvas).fontFamily}`;
  ctx.textBaseline = 'middle';
  for (let i = 0; i < LINE_BARS; i++) ctx.fillText(from + i + 1, i * BAR_STEPS * cell - left + 7, y + GAP_PX / 2 + 1);
}

// --- Component ---

// The whole loop, standing still. Mouse and keys follow FL Studio: click sets a note, drag moves it, its right end
// changes the length, right-click removes, Ctrl selects, Shift-drag copies. A tap on a note removes it on a touch screen.
// `memoryRef` outlives a change of tab: { length, clipboard }, the length used last and the copied notes.
export function PianoRoll({ kind, track, muted, memoryRef, onBars, onChange, onPreview, onMute }) {
  const { notes } = track;
  const steps = track.bars * BAR_STEPS;
  const viewRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [touch, setTouch] = useState(coarse.matches);
  const [cursor, setCursor] = useState(null); // cell under the pointer or the arrow keys
  const [pointer, setPointer] = useState('crosshair');
  const [frozen, setFrozen] = useState(null); // row height while dragging, so rows don't move under the note
  const [selection, setSelection] = useState(() => new Set());
  const [box, setBox] = useState(null); // selection frame, from cell a to cell b
  const [zoom, setZoom] = useState(null);
  const [full, setFull] = useState(0);
  const drag = useRef(null);
  const keysRef = useRef(null);
  const picked = notes.filter((x) => selection.has(keyOf(x)));

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ width: e.contentRect.width, height: e.contentRect.height }));
    ro.observe(viewRef.current);
    const onPointer = () => setTouch(coarse.matches);
    coarse.addEventListener('change', onPointer);
    return () => { ro.disconnect(); coarse.removeEventListener('change', onPointer); };
  }, []);

  useEffect(() => {
    if (!full) return undefined;
    const id = setTimeout(() => setFull(0), 2500);
    return () => clearTimeout(id);
  }, [full]);

  // The zoom follows the notes: all of them fit if the rows stay big enough to hit. Everything else is a scroll away.
  const pitches = pitchesOf(notes);
  const low = pitches[0] ?? (kind === 'bass' ? 36 : 60);
  const high = pitches.at(-1) ?? low;
  const lines = touch ? 1 : Math.ceil(track.bars / LINE_BARS);
  const lineSteps = steps / lines;
  const area = Math.max(0, size.height - RULER_PX);
  const height = Math.max(0, (area - (lines - 1) * GAP_PX) / lines); // of one line; all lines show the same pitches
  const width = Math.max(0, size.width - KEYS_PX);
  const rowH = frozen ?? Math.min(ROW.max, Math.max(touch ? ROW.coarse : ROW.fine, height / Math.max(high - low + 3, 15)));
  const cell = Math.max(width / lineSteps, zoom ?? (touch ? CELL.touch : 0));

  const last = useRef(0);
  useLayoutEffect(() => {
    const view = viewRef.current;
    if (!height || frozen) return;
    const prev = last.current;
    last.current = rowH;
    const top = (MAX - high) * rowH;
    const bottom = (MAX - low + 1) * rowH;
    if (prev) {
      if (prev !== rowH) view.scrollTop = ((view.scrollTop + height / 2) * rowH) / prev - height / 2;
      const visible = top >= view.scrollTop && bottom <= view.scrollTop + height;
      if (visible || bottom - top > height) return;
    }
    view.scrollTop = (top + bottom - height) / 2;
  }, [height, frozen, high, low, rowH]);

  // Zooming keeps the place under the pointer.
  const anchor = useRef(null);
  useLayoutEffect(() => {
    if (!anchor.current) return;
    viewRef.current.scrollLeft = anchor.current.step * cell - anchor.current.x;
    anchor.current = null;
  }, [cell]);

  function drawRoll(ctx, geo) {
    drawGrid(ctx, geo, cursor);
    if (cursor && !box && !noteAt(notes, cursor)) {
      ctx.fillStyle = accent(0.18);
      ctx.fillRect(cursor.s * cell, (MAX - cursor.n) * rowH, cell, rowH);
    }
    drawTrack(ctx, geo, kind, notes, muted, selection);
    if (!box) return;
    const s = Math.min(box.a.s, box.b.s);
    const n = Math.max(box.a.n, box.b.n);
    const rect = [s * cell, (MAX - n) * rowH, (Math.abs(box.a.s - box.b.s) + 1) * cell, (Math.abs(box.a.n - box.b.n) + 1) * rowH];
    ctx.fillStyle = accent(0.14);
    ctx.fillRect(...rect);
    ctx.strokeStyle = accent();
    ctx.lineWidth = 1;
    ctx.strokeRect(...rect);
  }

  // The canvas covers just the visible part and is drawn shifted by the scroll position.
  const canvasRef = useCanvas((ctx) => {
    const { scrollLeft: left, scrollTop: top } = viewRef.current;
    keysRef.current.style.setProperty('--scroll', `${-top}px`);
    for (let line = 0; line < lines; line++) {
      const y = line * (height + GAP_PX);
      const first = line * lineSteps * cell; // where the line starts in the loop
      if (line) drawNumbers(ctx, y - GAP_PX, { cell, left, width, from: line * LINE_BARS });
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, y, width, height);
      ctx.clip();
      ctx.translate(-left - first, y - top);
      drawRoll(ctx, { rowH, cell, steps, left: left + first, width });
      ctx.restore();
    }
  });

  const lineAt = (e) => clamp(Math.floor((e.clientY - canvasRef.current.getBoundingClientRect().top + GAP_PX / 2) / (height + GAP_PX)), 0, lines - 1);

  // A drag stays on the line it started on, so that leaving it up or down doesn't jump by four bars.
  const locate = (e, line = lineAt(e)) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + viewRef.current.scrollLeft + line * lineSteps * cell;
    const at = {
      line,
      n: MAX - clamp(Math.floor((e.clientY - rect.top - line * (height + GAP_PX) + viewRef.current.scrollTop) / rowH), 0, ROWS - 1),
      s: clamp(Math.floor(x / cell), 0, steps - 1),
      end: clamp(Math.round(x / cell), 0, steps),
    };
    const note = noteAt(notes, at);
    return { ...at, note, edge: Boolean(note) && (note.s + note.l) * cell - x < Math.min(EDGE_PX, note.l * cell * 0.4) };
  };

  // Only the number of orbits can stand in the way of an edit.
  const commit = (next) => {
    const done = onChange(next);
    if (!done) setFull((v) => v + 1);
    return done;
  };
  // The result of a group edit; the group stays selected.
  const commitGroup = (result) => {
    if (!commit(result.notes)) return false;
    setSelection(keysOf(result.picked));
    return true;
  };
  const remove = (gone) => commit(notes.filter((x) => !gone.includes(x)));

  const add = (at) => {
    // Fill the gap up to the next note rather than replacing it.
    const next = notes.filter((x) => x.s > at.s && (kind === 'bass' || x.n === at.n)).map((x) => x.s);
    const note = { n: at.n, s: at.s, l: Math.min(memoryRef.current.length[kind], Math.min(...next, steps) - at.s) };
    if (!commit(place(kind, notes, note))) return null;
    onPreview(note.n);
    return note;
  };

  function onWheel(e) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const x = e.clientX - canvasRef.current.getBoundingClientRect().left;
    const next = clamp(cell * Math.exp(-e.deltaY * 0.002), width / lineSteps, Math.max(CELL.max, width / lineSteps));
    if (next === cell) return;
    anchor.current = { step: (viewRef.current.scrollLeft + x) / cell, x };
    setZoom(next);
  }

  function onShortcut(e) {
    const { clipboard } = memoryRef.current;
    if (e.altKey || drag.current || e.target.closest?.('input')) return;
    const key = e.key.toLowerCase();
    if (!e.ctrlKey && !e.metaKey) {
      const gone = picked.length ? picked : notes.filter((x) => cursor && x === noteAt(notes, cursor));
      if ((key === 'delete' || key === 'backspace') && gone.length) remove(gone);
      else if (key === 'escape' && picked.length) setSelection(new Set());
      else return;
      e.preventDefault();
      return;
    }
    if (e.shiftKey) return;
    const group = picked.length ? picked : notes;
    if (key === 'a') setSelection(keysOf(notes));
    else if (key === 'd') setSelection(new Set());
    else if (key === 'c' && group.length) memoryRef.current.clipboard = group;
    else if (key === 'x' && group.length) { memoryRef.current.clipboard = group; remove(group); }
    else if (key === 'v' && clipboard.length) commitGroup(paste(kind, notes, clipboard, cursor?.s ?? Math.min(...clipboard.map((x) => x.s)), steps));
    else if (key === 'b' && group.length) {
      // Right behind itself, on the next beat.
      const from = Math.min(...group.map((x) => x.s));
      const span = Math.ceil((Math.max(...group.map((x) => x.s + x.l)) - from) / 4) * 4;
      if (from + span < steps) commitGroup(paste(kind, notes, group, from + span, steps));
    } else if (!['a', 'b', 'c', 'd', 'v', 'x'].includes(key)) return;
    e.preventDefault();
  }

  // --- Listeners that React can't attach: they must be able to stop the browser, or work without focus. ---

  const handlers = useRef({});
  useEffect(() => { handlers.current = { onShortcut, onWheel, isNote: (t) => Boolean(locate(t).note) }; });
  useEffect(() => {
    const el = canvasRef.current;
    // On a touch screen a swipe scrolls, unless it starts on a note.
    const onTouch = (e) => { if (e.touches.length === 1 && handlers.current.isNote(e.touches[0])) e.preventDefault(); };
    const wheel = (e) => handlers.current.onWheel(e);
    const shortcut = (e) => handlers.current.onShortcut(e);
    el.addEventListener('touchstart', onTouch, { passive: false });
    el.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', shortcut);
    return () => {
      el.removeEventListener('touchstart', onTouch);
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', shortcut);
    };
  }, [canvasRef]);

  // --- Pointer ---

  const erase = (at) => {
    const d = drag.current;
    const gone = noteAt(d.notes, at);
    if (!gone) return;
    d.notes = d.notes.filter((x) => x !== gone);
    commit(d.notes);
  };

  const onPointerDown = (e) => {
    const at = locate(e);
    if (drag.current || e.button > 2 || e.button === 1) return;
    if (!at.note && e.pointerType === 'touch') return; // becomes a tap or a scroll, see onClick
    const hold = (d) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      setFrozen(rowH);
      drag.current = { x: e.clientX, y: e.clientY, at, moved: false, ...d };
    };
    if (e.button === 2) {
      if (e.ctrlKey) return; // Ctrl-click on a Mac
      hold({ mode: 'erase', notes });
      erase(at);
    } else if (e.ctrlKey || e.metaKey) {
      hold({ mode: 'select', base: e.shiftKey ? selection : new Set() });
    } else {
      const inGroup = at.note && selection.has(keyOf(at.note));
      if (!inGroup && selection.size) setSelection(new Set());
      const note = at.note ?? add(at);
      if (!note) return;
      if (at.note) memoryRef.current.length[kind] = note.l;
      // Everything is worked out from the notes as they were, so passing over a note doesn't destroy it.
      hold({
        mode: !at.note || at.edge ? 'length' : 'move', note, fresh: !at.note, copy: e.shiftKey && Boolean(at.note), inGroup,
        notes: at.note ? notes : [...notes, note], group: inGroup ? picked : [note], by: [0, 0],
      });
    }
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    const at = locate(e, d?.mode === 'move' || d?.mode === 'length' ? d.at.line : undefined);
    if (!d) {
      if (e.pointerType === 'touch') return;
      if (at.n !== cursor?.n || at.s !== cursor?.s) setCursor({ n: at.n, s: at.s });
      setPointer(e.ctrlKey || e.metaKey ? 'cell' : at.edge ? 'ew-resize' : at.note ? 'grab' : 'crosshair');
      return;
    }
    const rect = canvasRef.current.getBoundingClientRect();
    const view = viewRef.current;
    const top = rect.top + at.line * (height + GAP_PX);
    if (e.clientY < top) view.scrollTop -= rowH;
    if (e.clientY > top + height) view.scrollTop += rowH;
    if (e.clientX < rect.left) view.scrollLeft -= cell;
    if (e.clientX > rect.right) view.scrollLeft += cell;
    if (d.mode === 'erase') {
      erase(at);
      return;
    }
    if (d.mode === 'select') {
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < CLICK_PX) return;
      d.moved = true;
      const frame = { a: d.at, b: at };
      setBox(frame);
      setSelection(new Set([...d.base, ...keysOf(notes.filter((x) => inBox(x, frame)))]));
      return;
    }
    // A fresh note keeps its given length until the pointer leaves it.
    if (d.mode === 'length' && d.fresh && !d.moved && at.s === d.note.s) return;
    const by = d.mode === 'length'
      ? [0, Math.max(1, at.end - d.note.s) - d.note.l]
      : [at.n - d.at.n, at.s - d.at.s];
    if (by[0] === d.by[0] && by[1] === d.by[1]) return;
    const result = d.mode === 'length'
      ? stretchGroup(kind, d.notes, d.group, by[1], steps)
      : moveGroup(kind, d.notes, d.group, ...by, steps, { copy: d.copy });
    if (!commit(result.notes)) return;
    const now = result.picked[d.group.indexOf(d.note)];
    if (by[0] !== d.by[0]) onPreview(now.n);
    if (d.inGroup) setSelection(keysOf(result.picked));
    d.moved = true;
    d.by = by;
    memoryRef.current.length[kind] = now.l;
    setCursor({ n: now.n, s: now.s });
  };

  const onPointerUp = (e) => {
    const d = drag.current;
    if (!d) return;
    if (e.type === 'pointerup' && !d.moved) {
      if (d.mode === 'select') {
        const key = d.at.note && keyOf(d.at.note);
        const next = new Set(key ? selection : []);
        if (key && !next.delete(key)) next.add(key);
        setSelection(next);
      } else if (e.pointerType === 'touch' && d.mode === 'move') remove([d.note]);
    }
    drag.current = null;
    setBox(null);
    setFrozen(null);
  };

  // --- Arrow keys walk over the roll. With Shift they move the selected notes, or the one they are on. ---

  const onKeyDown = (e) => {
    const c = cursor ?? { n: low, s: 0 };
    const note = noteAt(notes, c);
    const group = picked.length ? picked : note ? [note] : [];
    const by = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    const octave = e.ctrlKey || e.metaKey;
    if (by && (e.shiftKey || (octave && by[0]))) {
      if (!group.length) return;
      const result = moveGroup(kind, notes, group, by[0] * (octave ? 12 : 1), by[1], steps);
      if (!commit(result.notes)) return;
      if (picked.length) setSelection(keysOf(result.picked));
      else setCursor({ n: result.picked[0].n, s: result.picked[0].s });
      if (by[0]) onPreview(result.picked[0].n);
    } else if (octave || e.altKey) return;
    else if (by) {
      const next = { n: clamp(c.n + by[0], MIN, MAX), s: clamp(c.s + by[1], 0, steps - 1) };
      setCursor(next);
      const view = viewRef.current;
      const y = (MAX - next.n) * rowH;
      const x = (next.s % lineSteps) * cell;
      view.scrollTop = Math.min(y, Math.max(view.scrollTop, y + rowH - height));
      view.scrollLeft = Math.min(x, Math.max(view.scrollLeft, x + cell - width));
    } else if ((e.key === '+' || e.key === '-') && group.length) {
      const result = stretchGroup(kind, notes, group, e.key === '+' ? 1 : -1, steps);
      memoryRef.current.length[kind] = result.picked[0].l;
      commit(result.notes);
    } else if (e.key === 'Enter') {
      setCursor(c);
      if (note) remove([note]);
      else add(c);
    } else if (e.code === 'KeyM' && kind === 'synth' && pitches.includes(c.n)) {
      e.stopPropagation(); // M is also a bass key
      onMute(c.n);
    } else return;
    e.preventDefault();
  };

  const here = cursor && noteAt(notes, cursor);
  const place16 = cursor && `${steps > BAR_STEPS ? `bar ${Math.floor(cursor.s / BAR_STEPS) + 1}, ` : ''}step ${(cursor.s % BAR_STEPS) + 1}`;
  const spoken = cursor && `${midiToNote(cursor.n)}, ${place16}, ${here ? `note, length ${here.l}` : 'empty'}${muted.includes(cursor.n) ? ', muted' : ''}${picked.length ? `, ${picked.length} selected` : ''}`;

  return (
    <div className="roll">
      <div className="roll-view" ref={viewRef}>
        <div style={{ width: KEYS_PX + Math.max(width, lineSteps * cell), '--keys': `${KEYS_PX}px` }}>
          <Ruler kind={kind} marks={track.bars / lines} bars={track.bars} onBars={onBars} />
          <div className="roll-sheet" style={{ height: ROWS * rowH + area - height, '--row': `${rowH}px` }}>
            <div className="roll-keys" ref={keysRef} style={{ height: area, gap: GAP_PX }} aria-hidden="true" onPointerDown={(e) => {
              const n = Number(e.target.dataset.note);
              if (n) onPreview(n);
            }}>
              {Array.from({ length: lines }, (_, line) => (
                <div key={line} className="roll-keys-line">
                  <div>
                    {Array.from({ length: ROWS }, (_, i) => MAX - i).map((n) => {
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
                </div>
              ))}
            </div>
            <canvas
              ref={canvasRef}
              style={{ width, height: area, cursor: pointer }}
              tabIndex={0}
              role="application"
              aria-label={`Piano roll for the ${kind}. Arrow keys choose a place, Enter sets or removes a note, Shift with arrows moves it, plus and minus change its length${kind === 'synth' ? ', M mutes the pitch' : ''}.`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onPointerLeave={() => { if (!drag.current) setCursor(null); }}
              onContextMenu={(e) => e.preventDefault()}
              onClick={(e) => {
                if (e.nativeEvent.pointerType !== 'touch') return;
                const at = locate(e);
                if (!at.note) add(at);
              }}
              onKeyDown={onKeyDown}
            />
          </div>
        </div>
      </div>
      {full > 0 && <p className="roll-hint" role="status">{MAX_VOICES} different notes is the most</p>}
      <span className="sr-only" aria-live="polite">{spoken}</span>
    </div>
  );
}
