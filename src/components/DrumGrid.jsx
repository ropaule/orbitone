import { useEffect, useRef } from 'react';
import { readOrbits } from '../audio/engine';
import { BAR_STEPS, DRUMS } from '../music/edit';
import { Ruler } from './Ruler';
import './DrumGrid.css';

// One pad per sixteenth. Click or paint over the pads; longer loops put their bars below each other.
export function DrumGrid({ track, onHit, onBars, onPreview }) {
  const steps = track.bars * BAR_STEPS;
  const grid = useRef(null);
  const paint = useRef(null); // { on, from }: on sets, off removes; from is the last pad
  const hits = new Set(track.notes.map((x) => `${x.n}:${x.s}`));

  // The playing step is marked without rendering.
  useEffect(() => {
    let raf;
    let shown = -1;
    const pads = (s) => grid.current.querySelectorAll(`[data-s="${s}"]`);
    const frame = () => {
      const { started, beat } = readOrbits();
      const now = started ? Math.floor(beat % steps) : -1;
      if (now !== shown) {
        pads(shown).forEach((el) => el.removeAttribute('data-now'));
        pads(now).forEach((el) => el.setAttribute('data-now', ''));
        shown = now;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const el = grid.current;
    return () => {
      cancelAnimationFrame(raf);
      el?.querySelectorAll('[data-now]').forEach((x) => x.removeAttribute('data-now'));
    };
  }, [steps]);

  const padAt = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-s]');
    return el && grid.current.contains(el) ? { n: Number(el.dataset.n), s: Number(el.dataset.s) } : null;
  };
  const set = ({ n, s }, on) => {
    if (hits.has(`${n}:${s}`) === on) return;
    onHit(n, s, on);
    if (on) onPreview(n);
  };

  const onPointerDown = (e) => {
    const pad = padAt(e);
    if (!pad || e.button === 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const on = e.button !== 2 && !hits.has(`${pad.n}:${pad.s}`);
    paint.current = { on, from: pad };
    set(pad, on);
  };
  const onPointerMove = (e) => {
    const pad = paint.current && padAt(e);
    if (!pad) return;
    const { on, from } = paint.current;
    if (pad.n === from.n && pad.s === from.s) return;
    paint.current.from = pad;
    // A fast pointer jumps over pads, so fill the gap along the row.
    const start = pad.n === from.n ? from.s : pad.s;
    for (let s = Math.min(start, pad.s); s <= Math.max(start, pad.s); s++) set({ n: pad.n, s }, on);
  };
  const stop = () => { paint.current = null; };

  const onKeyDown = (e) => {
    const { n, s } = e.target.dataset;
    if (s === undefined) return;
    const at = { n: Number(n), s: Number(s) };
    const by = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (by) grid.current.querySelector(`[data-n="${at.n + by[0]}"][data-s="${at.s + by[1]}"]`)?.focus();
    else if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) set(at, !hits.has(`${n}:${s}`)); }
    else return;
    e.preventDefault();
  };

  return (
    <div className="drums">
      <Ruler kind="drums" marks={0} bars={track.bars} onBars={onBars} />
      <div
        className="drums-grid"
        ref={grid}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stop}
        onPointerCancel={stop}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={onKeyDown}
      >
        {Array.from({ length: track.bars }, (_, bar) => (
          <div className="drums-bar" key={bar} role="group" aria-label={`Bar ${bar + 1}`}>
            {DRUMS.map((name, n) => (
              <div className="drums-row" key={name}>
                <span className="drums-name">{name}</span>
                {Array.from({ length: BAR_STEPS }, (_, i) => {
                  const s = bar * BAR_STEPS + i;
                  return (
                    <button
                      key={s}
                      className={i % 8 < 4 ? 'pad' : 'pad pad--off'}
                      data-n={n}
                      data-s={s}
                      tabIndex={n === 0 && s === 0 ? 0 : -1}
                      aria-pressed={hits.has(`${n}:${s}`)}
                      aria-label={`${name}, step ${i + 1}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
