import { useRef } from 'react';

const DRAG_PX = 200; // pointer travel for the full range
const DOT_RADIUS = 1.2; // in units of half the knob's size

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Rotary control for mouse, touch and keyboard. The knob is a picture, its light a second one that shows up to the
// value (see knob.css). With `steps` it snaps to that list of values and has one dot per step instead.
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
    <div
      className={`knob${{ s: ' knob--mini', xl: ' knob--hero' }[size] ?? ''}${steps ? ' knob--dots' : ''}`}
      style={{ '--v': ratio, '--a': `${ratio * 270 - 135}deg` }}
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
      <div className="dial">
        <i className="body" />
        <i className="slot" />
        {!steps && <i className="thru" />}
        {steps && (
          <svg viewBox="-2 -2 4 4" aria-hidden="true">
            {steps.map((step, i) => {
              const angle = ((i / hi) * 270 - 135) * (Math.PI / 180);
              return <circle key={step} className={i === position ? 'dot dot--on' : 'dot'} cx={Math.sin(angle) * DOT_RADIUS} cy={-Math.cos(angle) * DOT_RADIUS} r={i === position ? 0.066 : 0.045} />;
            })}
          </svg>
        )}
        <i className="ptr"><b /></i>
      </div>
      <span className="knob-label">{label}</span>
      <span className="knob-value">{format(value)}</span>
    </div>
  );
}
