import { useEffect, useId, useRef, useState } from 'react';
import './Controls.css';

export const Glyph = ({ d }) => <svg viewBox="0 0 16 16" className="glyph" aria-hidden="true"><path d={d} /></svg>;

// Drop-down list. options: [{ value, label }]. `placeholder` shows when the value is none of them.
export function Menu({ label, value, options, placeholder, onChange, className = '' }) {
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
    <div className={`menu ${className}`} ref={root}>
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
        <Glyph d="M4.5 6.5L8 10l3.5-3.5" />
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

export const Field = ({ label, children }) => (
  <div className="field"><span className="field-label" aria-hidden="true">{label}</span>{children}</div>
);

// A recessed track with one raised option.
export function Segmented({ label, options, value, onChange }) {
  return (
    <div className="segmented" role="group" aria-label={label} style={{ '--columns': options.length }}>
      {options.map((o) => (
        <button key={o.value} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Stepper({ label, value, canLess, canMore, onChange }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span className="field-label">{label}</span>
      <div className="stepper">
        <button onClick={() => onChange(value - 1)} disabled={!canLess} aria-label={`${label}: one less`}><Glyph d="M4 8h8" /></button>
        <output>{value}</output>
        <button onClick={() => onChange(value + 1)} disabled={!canMore} aria-label={`${label}: one more`}><Glyph d="M4 8h8M8 4v8" /></button>
      </div>
    </div>
  );
}

export function Switch({ label, checked, onChange }) {
  return (
    <button className="switch" role="switch" aria-checked={checked} aria-label={label} title={label} onClick={() => onChange(!checked)}><span /></button>
  );
}

// One raised bar: step through the presets or open the list in the middle.
export function PresetPicker({ presets, current, onPick }) {
  const go = (by) => onPick(current === -1 ? (by > 0 ? 0 : presets.length - 1) : (current + by + presets.length) % presets.length);
  return (
    <div className="presets" role="group" aria-label="Presets">
      <button onClick={() => go(-1)} aria-label="Previous preset"><Glyph d="M10 4L6 8l4 4" /></button>
      <Menu label="Preset" value={current} placeholder="Your own" options={presets.map((p, value) => ({ value, label: p.name }))} onChange={onPick} />
      <button onClick={() => go(1)} aria-label="Next preset"><Glyph d="M6 4l4 4-4 4" /></button>
    </div>
  );
}
