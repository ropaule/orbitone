import { useEffect, useId, useRef, useState } from 'react';

export const Glyph = ({ d }) => <svg viewBox="0 0 16 16" className="glyph" aria-hidden="true"><path d={d} /></svg>;

// A list behind a button: the name in the middle of a Picker. options: [{ value, label }]. `placeholder` shows when the value is none of them.
export function Menu({ label, value, options, placeholder, onChange }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const id = useId();
  const selected = options.findIndex((o) => o.value === value);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!root.current.contains(e.target)) setOpen(false); };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);

  const show = () => {
    const box = root.current.getBoundingClientRect();
    setUp(box.bottom + options.length * 36 + 24 > window.innerHeight && box.top > window.innerHeight / 2);
    setActive(Math.max(selected, 0));
    setOpen(true);
  };
  const pick = (i) => {
    setOpen(false);
    if (options[i].value !== value) onChange(options[i].value);
  };

  const onKeyDown = (e) => {
    const n = options.length;
    if (!open) {
      if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); show(); }
      return;
    }
    const to = { ArrowDown: (active + 1) % n, ArrowUp: (active - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); setActive(to); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape' || e.key === 'Tab') setOpen(false);
  };

  return (
    <div className="menu" ref={root}>
      <button
        className="menu-button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      >
        <span>{options[selected]?.label ?? placeholder}</span>
      </button>
      {open && (
        <ul className={up ? 'menu-list menu-list--up' : 'menu-list'} role="listbox" id={`${id}-list`} aria-label={label}>
          {options.map((o, i) => (
            <li
              key={o.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === selected}
              className={i === active ? 'is-active' : undefined}
              onPointerEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(i)}
            >
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// One bar: step through the options, or click the name for the whole list. Without `arrows` there is only the list.
export function Picker({ label, value, options, placeholder, arrows = true, className = '', onChange }) {
  const current = options.findIndex((o) => o.value === value);
  const n = options.length;
  const go = (by) => onChange(options[current === -1 ? (by > 0 ? 0 : n - 1) : (current + by + n) % n].value);
  return (
    <div className={`picker ${arrows ? '' : 'picker--plain'} ${className}`}>
      {arrows && <button className="picker-step" onClick={() => go(-1)} aria-label={`${label}: previous`}><Glyph d="M10 4L6 8l4 4" /></button>}
      <Menu label={label} value={value} placeholder={placeholder} options={options} onChange={onChange} />
      {arrows && <button className="picker-step" onClick={() => go(1)} aria-label={`${label}: next`}><Glyph d="M6 4l4 4-4 4" /></button>}
    </div>
  );
}

// A short fader for the loudness of one track. Drag, arrow keys, double-click for `defaultValue`.
export function Fader({ label, value, defaultValue, onChange }) {
  const drag = useRef(null);
  const clamp = (v) => Math.min(100, Math.max(0, Math.round(v)));
  const set = (v) => { if (clamp(v) !== value) onChange(clamp(v)); };
  return (
    <div
      className="fader"
      style={{ '--v': value / 100 }}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-valuetext={`${value}%`}
      title={`${label}: ${value}%. Double-click to reset`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, exact: value, width: e.currentTarget.getBoundingClientRect().width };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.exact = Math.min(100, Math.max(0, d.exact + ((e.clientX - d.x) / d.width) * 100 * (e.shiftKey ? 0.2 : 1)));
        d.x = e.clientX;
        set(d.exact);
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      onDoubleClick={() => onChange(defaultValue)}
      onKeyDown={(e) => {
        const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
        if (!by) return;
        e.preventDefault();
        e.stopPropagation();
        set(value + by);
      }}
    >
      <i />
      <span>{value}</span>
    </div>
  );
}
