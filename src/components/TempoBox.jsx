import { useEffect, useRef, useState } from 'react';
import { SevenSegment } from './SevenSegment';
import { TapButton } from './TapButton';

const clamp = (v, { min, max }) => Math.min(max, Math.max(min, Math.round(v)));

// The display. The tempo is a number field as in a DAW: drag left and right, scroll, use the arrow keys, or double-click and type.
export function TempoBox({ value, range, onChange }) {
  return (
    <div className="lcd">
      <Tempo value={value} range={range} onChange={onChange} />
      <TapButton range={range} onChange={onChange} />
    </div>
  );
}

function Tempo({ value, range, onChange }) {
  const [typing, setTyping] = useState(false);
  const box = useRef(null);
  const drag = useRef(null);
  const latest = useRef({ value, onChange });
  useEffect(() => { latest.current = { value, onChange }; });

  // React's own wheel handler can't stop the page from scrolling.
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const by = Math.sign(-e.deltaY || e.deltaX);
      latest.current.onChange(clamp(latest.current.value + by, range));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [typing, range]);

  const finish = (e) => {
    const n = Number(e.target.value.replace(',', '.'));
    if (e.target.value.trim() && Number.isFinite(n)) onChange(clamp(n, range));
    setTyping(false);
  };

  if (typing) {
    return (
      <label className="tempo-value">
        <input
          autoFocus
          inputMode="decimal"
          aria-label="Tempo in BPM"
          defaultValue={value}
          onFocus={(e) => e.target.select()}
          onBlur={finish}
          onKeyDown={(e) => {
            if (e.key === 'Enter') finish(e);
            if (e.key === 'Escape') setTyping(false);
          }}
        />
        <span>BPM</span>
      </label>
    );
  }

  return (
    <div
      ref={box}
      className="tempo-value"
      role="spinbutton"
      tabIndex={0}
      aria-label="Tempo"
      aria-valuemin={range.min}
      aria-valuemax={range.max}
      aria-valuenow={value}
      aria-valuetext={`${value} BPM`}
      title="Drag left or right, Shift for fine steps, double-click to type"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, exact: value };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.exact = Math.min(range.max, Math.max(range.min, d.exact + (e.clientX - d.x) * (e.shiftKey ? 0.1 : 0.5)));
        d.x = e.clientX;
        const next = clamp(d.exact, range);
        if (next !== value) onChange(next);
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      onDoubleClick={() => setTyping(true)}
      onKeyDown={(e) => {
        const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
        if (by) { e.preventDefault(); onChange(clamp(value + by, range)); }
        if (e.key === 'Enter') { e.preventDefault(); setTyping(true); }
      }}
    >
      <output aria-hidden="true">{value}</output>
      <SevenSegment value={value} />
      <span>BPM</span>
    </div>
  );
}
