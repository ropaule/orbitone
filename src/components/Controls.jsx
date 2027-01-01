import './Controls.css';

const Glyph = ({ d }) => <svg viewBox="0 0 16 16" className="glyph" aria-hidden="true"><path d={d} /></svg>;

export function Select({ label, hideLabel, value, onChange, children }) {
  return (
    <label className="field">
      <span className={hideLabel ? 'sr-only' : 'field-label'}>{label}</span>
      <span className="select-well">
        <select value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
        <Glyph d="M4 6.5l4 4 4-4" />
      </span>
    </label>
  );
}

// A recessed track with one raised option.
export function Segmented({ label, options, value, onChange, columns = options.length }) {
  return (
    <div className="segmented" role="group" aria-label={label} style={{ '--columns': columns }}>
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
    <button className="switch" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}><span /></button>
  );
}

export function PresetPicker({ presets, current, onPick }) {
  const go = (by) => {
    const from = current === -1 && by < 0 ? 0 : current;
    onPick((from + by + presets.length) % presets.length);
  };
  return (
    <div className="presets" role="group" aria-label="Presets">
      <button className="round" onClick={() => go(-1)} aria-label="Previous preset"><Glyph d="M10 4L6 8l4 4" /></button>
      <Select label="Preset" hideLabel value={current} onChange={(v) => onPick(Number(v))}>
        {current === -1 && <option value={-1} disabled>Your own</option>}
        {presets.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
      </Select>
      <button className="round" onClick={() => go(1)} aria-label="Next preset"><Glyph d="M6 4l4 4-4 4" /></button>
    </div>
  );
}
