import { useRef } from 'react';
import { DOCK } from '../state/patch';

const clamp = (v) => Math.round(Math.min(DOCK.max, Math.max(DOCK.min, v)));

// The upper edge of the instruments: drag it to make them higher or lower. `value` is in percent of the window.
export function DockHandle({ value, onChange }) {
  const drag = useRef(null);
  return (
    <div
      className="dock-handle"
      role="separator"
      tabIndex={0}
      aria-orientation="horizontal"
      aria-label="Height of the editor"
      aria-valuemin={DOCK.min}
      aria-valuemax={DOCK.max}
      aria-valuenow={value}
      title="Drag to resize, double-click to reset"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { y: e.clientY, value };
      }}
      onPointerMove={(e) => {
        if (drag.current) onChange(clamp(drag.current.value + ((drag.current.y - e.clientY) / window.innerHeight) * 100));
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      onDoubleClick={() => onChange(DOCK.start)}
      onKeyDown={(e) => {
        const by = { ArrowUp: 2, ArrowDown: -2 }[e.key];
        if (!by) return;
        e.preventDefault();
        onChange(clamp(value + by));
      }}
    />
  );
}
