import { useRef } from 'react';
import './Knob.css';

const SCALE = { s: 0.54, l: 1.16 };
const DRAG_PX = 200; // pointer travel for the full range
const RADIUS = 41;
const ARC = `M${50 + RADIUS} 50A${RADIUS} ${RADIUS} 0 1 1 50 ${50 - RADIUS}`; // three quarters of a circle

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Rotary control for mouse, touch and keyboard.
// Around it is a bar of light as long as the value. With `steps` it snaps to that list of values and has one light
// per step instead, of which only the one it points at is on.
export function Knob({ label, min = 0, max = 100, steps, value, defaultValue, onChange, format = String, size = 's' }) {
  const lo = steps ? 0 : min;
  const hi = steps ? steps.length - 1 : max;
  const position = steps ? steps.indexOf(value) : value;
  const ratio = (position - lo) / (hi - lo);
  const drag = useRef(null);

  const moveTo = (p) => {
    const next = clamp(Math.round(p), lo, hi);
    if (next !== position) onChange(steps ? steps[next] : next);
  };

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, exact: position };
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const travel = (e.clientX - d.x + d.y - e.clientY) / DRAG_PX;
    d.exact = clamp(d.exact + travel * (hi - lo) * (e.shiftKey ? 0.1 : 1), lo, hi);
    d.x = e.clientX;
    d.y = e.clientY;
    moveTo(d.exact);
  };

  const endDrag = () => { drag.current = null; };

  const onKeyDown = (e) => {
    const big = steps ? 2 : 10;
    const target = {
      ArrowUp: position + 1, ArrowRight: position + 1,
      ArrowDown: position - 1, ArrowLeft: position - 1,
      PageUp: position + big, PageDown: position - big,
      Home: lo, End: hi,
    }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    moveTo(target);
  };

  return (
    <div className="knob" style={{ '--knob-scale': SCALE[size] }}>
      <div
        className="knob-wrapper"
        style={{ '--turn': `${ratio * 270 - 135}deg` }}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={lo}
        aria-valuemax={hi}
        aria-valuenow={position}
        aria-valuetext={format(value)}
        title="Drag to turn, Shift for fine steps, double-click to reset"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => defaultValue !== undefined && onChange(defaultValue)}
        onKeyDown={onKeyDown}
      >
        <svg viewBox="0 0 100 100" className="knob-svg" aria-hidden="true">
          {!steps && <path className="knob-track" d={ARC} />}
          {!steps && ratio > 0 && <path className="knob-arc" d={ARC} pathLength="100" strokeDasharray={`${ratio * 100} 200`} />}
          {steps?.map((step, i) => {
            const angle = (i / hi) * 1.5 * Math.PI;
            const on = i === position;
            return (
              <circle
                key={step}
                cx={50 + RADIUS * Math.cos(angle)}
                cy={50 + RADIUS * Math.sin(angle)}
                r={on ? 3.6 : 2.1}
                className={on ? 'step-dot step-dot--active' : 'step-dot'}
              />
            );
          })}
        </svg>
        <div className="knob-grip" />
        <div className="knob-cap" />
        <div className="knob-disk">
          <div className="knob-pointer" />
        </div>
      </div>
      <div className="knob-text" aria-hidden="true">
        <span className="knob-label">{label}</span>
        <span className="knob-value">{format(value)}</span>
      </div>
    </div>
  );
}
