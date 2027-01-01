import { useState } from 'react';
import { Knob } from './Knob';
import { orbitColor } from './orbitColor';
import { SOUNDS } from '../audio/sounds';
import { HARMONIES, MAX_VOICES, MIN_VOICES, ROOTS } from '../music/harmony';
import { DEFAULT_PATCH, OCTAVE, PRESETS, SOUND_IDS, samePatch, toHash } from '../state/patch';
import './Panel.css';

const percent = (v) => `${v}%`;

function Stepper({ label, value, min, max, onChange }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span className="field-label">{label}</span>
      <div className="stepper-row">
        <button onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`Fewer: ${label}`}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10" /></svg>
        </button>
        <output>{value}</output>
        <button onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`More: ${label}`}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M8 3v10" /></svg>
        </button>
      </div>
    </div>
  );
}

function ShareLink({ patch }) {
  const [state, setState] = useState('idle');
  const url = `${window.location.href.split('#')[0]}${toHash(patch)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
      setTimeout(() => setState('idle'), 2000);
    } catch {
      setState('manual');
    }
  };
  return (
    <div className="share">
      <button className="button" onClick={copy}>{state === 'copied' ? 'Link copied' : 'Copy link to this sound'}</button>
      <span className="sr-only" role="status">{state === 'copied' ? 'Link copied' : ''}</span>
      {state === 'manual' && (
        <label className="field">
          <span className="field-label">Your browser blocked copying. Copy it from here:</span>
          <input readOnly value={url} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </div>
  );
}

export function Panel({ patch, notes, onChange, onPreset, onToggle }) {
  const set = (key) => (value) => onChange({ [key]: value });

  return (
    <aside className="panel" aria-label="Sound settings">
      <section>
        <h2>Presets</h2>
        <div className="choices">
          {PRESETS.map((p) => (
            <button key={p.name} className="button" aria-pressed={samePatch(p.patch, patch)} onClick={() => onPreset(p.patch)}>{p.name}</button>
          ))}
        </div>
      </section>

      <section>
        <h2>Notes</h2>
        <div className="field-row">
          <label className="field field--root">
            <span className="field-label">Root</span>
            <select value={patch.root} onChange={(e) => onChange({ root: Number(e.target.value) })}>
              {ROOTS.map((r, i) => <option key={r} value={i}>{r}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Chord or scale</span>
            <select value={patch.harmony} onChange={(e) => onChange({ harmony: e.target.value })}>
              {Object.entries(HARMONIES).map(([id, h]) => <option key={id} value={id}>{h.label}</option>)}
            </select>
          </label>
        </div>
        <div className="field-row">
          <Stepper label="Voices" value={patch.voices} min={MIN_VOICES} max={MAX_VOICES} onChange={set('voices')} />
          <Stepper label="Octave" value={patch.octave} min={OCTAVE.min} max={OCTAVE.max} onChange={set('octave')} />
        </div>
        <div className="voices" role="group" aria-label="Notes, press to mute">
          {notes.map((note, i) => (
            <button
              key={i}
              className="voice"
              aria-pressed={!patch.muted.includes(i)}
              style={{ '--voice': orbitColor(i, notes.length) }}
              onClick={() => onToggle(i)}
            >
              {note}
            </button>
          ))}
        </div>
        <p className="hint">Press a note, or click its orbit, to mute it.</p>
      </section>

      <section>
        <h2>Sound</h2>
        <div className="choices">
          {SOUND_IDS.map((id) => (
            <button key={id} className="button" aria-pressed={patch.sound === id} onClick={() => onChange({ sound: id })}>{SOUNDS[id].label}</button>
          ))}
        </div>
        <div className="panel-knobs">
          <Knob label="Echo" size="s" value={patch.echo} defaultValue={DEFAULT_PATCH.echo} onChange={set('echo')} format={percent} />
          <Knob label="Space" size="s" value={patch.space} defaultValue={DEFAULT_PATCH.space} onChange={set('space')} format={percent} />
        </div>
      </section>

      <section className="keys-hint">
        <h2>Play along</h2>
        <p className="hint">The bottom and top letter rows of your keyboard play a bass, laid out like piano keys.</p>
      </section>

      <ShareLink patch={patch} />
    </aside>
  );
}
