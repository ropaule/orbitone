import { useEffect, useRef } from 'react';
import { readOrbits } from '../audio/engine';
import { BAR_STEPS, DRUMS, drumHeard } from '../music/edit';
import { TRACK_LEVEL } from '../state/patch';
import { voiceColor } from '../themes';
import { Fader } from './Controls';
import { Ruler } from './Ruler';

const barOf = (s) => Math.floor(s / BAR_STEPS);

// One lane per drum: mute, solo and loudness on top, below one pad per sixteenth. Click or paint over the pads.
// Longer loops put the bars of a drum below each other.
export function DrumGrid({ track, theme, onHit, onBars, onPreview, onTrack, onLevel }) {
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
    const start = pad.n === from.n && barOf(pad.s) === barOf(from.s) ? from.s : pad.s;
    for (let s = Math.min(start, pad.s); s <= Math.max(start, pad.s); s++) set({ n: pad.n, s }, on);
  };
  const stop = () => { paint.current = null; };

  const focusPad = (n, s) => grid.current.querySelector(`.pad[data-n="${n}"][data-s="${s}"]`)?.focus();
  const onKeyDown = (e) => {
    const { n, s } = e.target.dataset;
    if (s === undefined) return;
    const at = { n: Number(n), s: Number(s) };
    const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const line = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (side) focusPad(at.n, at.s + side);
    else if (line) {
      // All lines of pads from top to bottom, the bars of one drum after the other.
      const to = at.n * track.bars + barOf(at.s) + line;
      focusPad(Math.floor(to / track.bars), (to % track.bars) * BAR_STEPS + (at.s % BAR_STEPS));
    }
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
        {DRUMS.map((name, n) => {
          const muted = track.muted.includes(n);
          const solo = track.solo.includes(n);
          return (
            <div className={drumHeard(track, n) ? 'lane' : 'lane lane--silent'} key={name} role="group" aria-label={name} style={{ '--c': voiceColor(theme, n * 2 + 1, 10) }}>
              <div className="lane-head">
                <button className="lane-name" onClick={() => onPreview(n)} title="Listen">{name}</button>
                <button className="toggle" aria-pressed={muted} aria-label={`Mute ${name}`} title="Mute" onClick={() => onTrack('muted', n)}>M</button>
                <button className="toggle toggle--solo" aria-pressed={solo} aria-label={`Solo ${name}`} title="Solo" onClick={() => onTrack('solo', n)}>S</button>
                <Fader label={`${name} level`} value={track.levels[n]} defaultValue={TRACK_LEVEL} onChange={(v) => onLevel(n, v)} />
              </div>
              {Array.from({ length: track.bars }, (_, bar) => (
                <div className="lane-bar" key={bar}>
                  {Array.from({ length: BAR_STEPS }, (_, i) => {
                    const s = bar * BAR_STEPS + i;
                    return (
                      <button
                        key={s}
                        className="pad"
                        data-n={n}
                        data-s={s}
                        tabIndex={n === 0 && s === 0 ? 0 : -1}
                        aria-pressed={hits.has(`${n}:${s}`)}
                        aria-label={`${name}, ${track.bars > 1 ? `bar ${bar + 1}, ` : ''}step ${i + 1}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
