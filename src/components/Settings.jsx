import { useEffect, useRef, useState } from 'react';
import { GRAPHICS } from '../state/patch';
import { THEMES, VISUALS } from '../themes';

const ICONS = {
  rings: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="18.4" cy="5.6" r="1.6" fill="currentColor" /></>,
  arcs: <><path d="M12 3a9 9 0 0 1 6.4 15.4" strokeWidth="2.6" /><path d="M12 8a4 4 0 0 1 2 7.5" strokeWidth="2.6" /></>,
  well: <><ellipse cx="12" cy="9" rx="9.5" ry="4.5" /><ellipse cx="12" cy="12.5" rx="5.5" ry="2.6" /><circle cx="12" cy="16" r="1.5" fill="currentColor" /></>,
  liquid: <path d="M12 3.5c3.4 4.3 5.6 7 5.6 10.3a5.6 5.6 0 0 1-11.2 0c0-3.3 2.2-6 5.6-10.3z" />,
};

// A row of options of which exactly one is on. Arrow keys move through them.
function Choice({ label, value, options, onChange, className = '' }) {
  const move = (e) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const at = options.findIndex((o) => o.value === value);
    const next = (at + by + options.length) % options.length;
    onChange(options[next].value);
    e.currentTarget.children[next].focus();
  };
  return (
    <div className="setting">
      <h2>{label}</h2>
      <div className={`choice ${className}`} role="radiogroup" aria-label={label} onKeyDown={move}>
        {options.map((o) => (
          <button key={o.value} role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onChange(o.value)}>
            {o.icon}
            <span>{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// How it looks and behaves, for this person and not for the sound.
export function Settings({ settings, onChange }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => { if (!root.current.contains(e.target)) setOpen(false); };
    const escape = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current.focus();
    };
    window.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('pointerdown', outside);
      window.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div className="settings" ref={root}>
      <button ref={button} className="key" aria-label="Settings" title="Settings" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" className="line" aria-hidden="true"><path d="M4 7.5h8M17 7.5h3M4 16.5h3M12 16.5h8" /><circle cx="14.5" cy="7.5" r="2.5" /><circle cx="9.5" cy="16.5" r="2.5" /></svg>
      </button>
      {open && (
        <div className="popover settings-panel" role="dialog" aria-label="Settings">
          <Choice
            label="Style" className="choice--styles" value={settings.theme} onChange={(theme) => onChange({ theme })}
            options={Object.entries(THEMES).map(([value, { label }]) => ({ value, label, icon: <i className={`sample sample--${value}`} /> }))}
          />
          <Choice
            label="Visual" value={settings.visual} onChange={(visual) => onChange({ visual })}
            options={Object.entries(VISUALS).map(([value, label]) => ({ value, label, icon: <svg viewBox="0 0 24 24" className="line" aria-hidden="true">{ICONS[value]}</svg> }))}
          />
          <Choice
            label="Graphics" className="choice--plain" value={settings.graphics} onChange={(graphics) => onChange({ graphics })}
            options={Object.entries(GRAPHICS).map(([value, label]) => ({ value, label }))}
          />
          <div className="setting setting--row">
            <h2 id="set-keys">Play bass on the computer keyboard</h2>
            <button className="switch" role="switch" aria-checked={settings.keys} aria-labelledby="set-keys" onClick={() => onChange({ keys: !settings.keys })}><i /></button>
          </div>
        </div>
      )}
    </div>
  );
}
