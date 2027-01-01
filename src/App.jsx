import { useCallback, useEffect, useRef, useState } from 'react';
import * as engine from './audio/engine';
import { setVolume as setOutputVolume } from './audio/output';
import { SOUNDS } from './audio/sounds';
import { useKeyboard } from './hooks/useKeyboard';
import { PresetPicker, Segmented, Select, Stepper, Switch } from './components/Controls';
import { Knob } from './components/Knob';
import { PianoRoll } from './components/PianoRoll';
import { ShareLink } from './components/ShareLink';
import { TransportControls } from './components/TransportControls';
import { Visualiser } from './components/Visualiser';
import { EQVisualiser } from './components/EQVisualiser';
import { orbitColor } from './components/orbitColor';
import * as edit from './music/edit';
import { CUSTOM, HARMONIES, MAX_VOICES, MIN_VOICES, ROOTS, midiToNote } from './music/harmony';
import { SHIFT_STEPS, describeDrift, shiftAmount, shiftLabel } from './music/shift';
import { BPM, DEFAULT_PATCH, OCTAVE, PRESETS, SOUND_IDS, fromHash, load, samePatch, save } from './state/patch';
import './App.css';

const initial = load();
const percent = (v) => `${v}%`;
const names = (list) => list.map((n) => (n === null ? null : midiToNote(n)));

export default function App() {
  const [patch, setPatch] = useState(initial.patch);
  const [volume, setVolume] = useState(initial.volume);
  const [status, setStatus] = useState('stopped');
  const [error, setError] = useState(null);
  const [view, setView] = useState('orbits');
  const shift = shiftAmount(patch.shift);

  // Pointer events can arrive faster than renders, so edits always start from the newest patch.
  const latest = useRef(initial.patch);
  const apply = (next) => {
    const changed = next !== latest.current;
    latest.current = next;
    setPatch(next);
    return changed;
  };
  const change = (part) => apply({ ...latest.current, ...part });
  const run = (fn, ...args) => apply(fn(latest.current, ...args));

  useKeyboard();

  useEffect(() => {
    engine.setPatch({
      ...patch,
      shift,
      notes: names(patch.notes),
      muted: patch.muted.map((n) => patch.notes.indexOf(n)),
      bass: names(patch.bass),
    });
  }, [patch, shift]);

  useEffect(() => { setOutputVolume(volume); }, [volume]);

  useEffect(() => {
    const id = setTimeout(() => save({ patch, volume }), 300);
    return () => clearTimeout(id);
  }, [patch, volume]);

  const playPause = useCallback(async () => {
    if (status === 'playing') {
      engine.pause();
      setStatus('paused');
      return;
    }
    setStatus('playing');
    setError(null);
    try {
      await engine.play({ fromTop: status === 'stopped' });
    } catch {
      engine.stop();
      setStatus('stopped');
      setError('Your browser could not start the sound. Reload the page and press play again.');
    }
  }, [status]);

  const stop = () => {
    engine.stop();
    setStatus('stopped');
  };

  useEffect(() => {
    function onKeyDown(e) {
      // A focused button, field or list keeps its own Space behaviour.
      if (e.code !== 'Space' || e.target.closest?.('button, input, select, textarea, a')) return;
      e.preventDefault();
      if (!e.repeat) playPause();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playPause]);

  // A shared link pasted into an open tab only changes the hash.
  useEffect(() => {
    const onHash = () => {
      const next = fromHash(window.location.hash);
      if (!next) return;
      latest.current = next;
      setPatch(next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Clicking a button shouldn't steal focus, otherwise Space repeats that button instead of playing.
  const keepFocus = (e) => { if (e.target.closest('button')) e.preventDefault(); };

  const tracks = {
    orbits: {
      kind: 'orbits',
      label: 'Piano roll for the orbits',
      notes: patch.notes,
      limits: edit.NOTE_RANGE,
      columns: 1,
      has: ({ note }) => latest.current.notes.includes(note),
      set: ({ note }) => run(edit.toggleNote, note),
      clear: ({ note }) => run(edit.toggleNote, note),
      move: (from, to) => run(edit.moveNote, from.note, to.note),
      preview: (n) => engine.previewNote(midiToNote(n), 'orbits'),
    },
    bass: {
      kind: 'bass',
      label: 'Piano roll for the bassline',
      notes: patch.bass.filter((n) => n !== null),
      limits: edit.BASS_RANGE,
      columns: edit.BASS_STEPS,
      has: ({ note, step }) => latest.current.bass[step] === note,
      set: ({ note, step }) => run(edit.setStep, step, note),
      clear: ({ step }) => run(edit.setStep, step, null),
      move: (from, to) => run(edit.moveStep, from, to),
      preview: (n) => engine.previewNote(midiToNote(n), 'bass'),
    },
  };

  const voices = patch.notes.length;

  return (
    <div className="app" onMouseDown={keepFocus}>
      <header className="bar">
        <div className="bar-start">
          <h1>orbitone<span> studio</span></h1>
          <PresetPicker
            presets={PRESETS}
            current={PRESETS.findIndex((p) => samePatch(p.patch, patch))}
            onPick={(i) => { apply(PRESETS[i].patch); engine.align(); }}
          />
        </div>
        <TransportControls status={status} onPlayPause={playPause} onStop={stop} onAlign={engine.align} />
        <div className="bar-end">
          <ShareLink patch={patch} />
          <Knob label="Volume" size="s" inline value={volume} defaultValue={70} onChange={setVolume} format={percent} />
        </div>
      </header>

      <main className="rack">
        <section className="module orbit-module" aria-label="Orbits">
          <Visualiser notes={names(patch.notes)} muted={patch.muted.map((n) => patch.notes.indexOf(n))} onToggle={(i) => run(edit.toggleMute, patch.notes[i])} />
          <p className="drift">
            {error ? <strong role="alert">{error}</strong> : describeDrift(patch.shift, patch.bpm, voices)}
          </p>
        </section>

        <section className="module roll-module" aria-label="Piano roll">
          <div className="roll-head">
            <Segmented
              label="Track"
              value={view}
              onChange={setView}
              options={[{ value: 'orbits', label: 'Orbits' }, { value: 'bass', label: 'Bassline' }]}
            />
            {view === 'orbits' ? (
              <div className="chips" role="group" aria-label="Notes, press to mute">
                {patch.notes.map((n, i) => (
                  <button
                    key={n}
                    className="chip"
                    title="Mute or unmute"
                    aria-pressed={!patch.muted.includes(n)}
                    style={{ '--voice': orbitColor(i, voices) }}
                    onClick={() => run(edit.toggleMute, n)}
                  >
                    {midiToNote(n)}
                  </button>
                ))}
              </div>
            ) : (
              <div className="bass-tools">
                <Segmented
                  label="Step length"
                  value={patch.bassRate}
                  onChange={(bassRate) => change({ bassRate })}
                  options={[{ value: 2, label: '1/8' }, { value: 4, label: '1/16' }]}
                />
                {patch.bass.every((n) => n === null) && <span className="field-label">Click the grid to set notes.</span>}
                <button className="button" onClick={() => change({ bass: patch.bass.map(() => null) })}>Clear</button>
              </div>
            )}
          </div>
          <PianoRoll track={tracks[view]} patch={patch} shift={shift} />
        </section>

        <section className="module" aria-labelledby="m-rhythm">
          <h2 id="m-rhythm">Rhythm</h2>
          <div className="knobs">
            <Knob label="Tempo" min={BPM.min} max={BPM.max} value={patch.bpm} defaultValue={DEFAULT_PATCH.bpm} onChange={(bpm) => change({ bpm })} format={(v) => `${v} bpm`} />
            <Knob label="Shift" steps={SHIFT_STEPS} value={patch.shift} defaultValue={DEFAULT_PATCH.shift} onChange={(s) => change({ shift: s })} format={shiftLabel} />
          </div>
        </section>

        <section className="module chord-module" aria-labelledby="m-notes">
          <h2 id="m-notes">Chord</h2>
          <div className="pair pair--root">
            <Select label="Root" value={patch.root} onChange={(v) => run(edit.setRoot, Number(v))}>
              {ROOTS.map((r, i) => <option key={r} value={i}>{r}</option>)}
            </Select>
            <Select label="Chord or scale" value={patch.harmony} onChange={(v) => run(edit.setHarmony, v)}>
              {patch.harmony === CUSTOM && <option value={CUSTOM} disabled>Your own</option>}
              {Object.entries(HARMONIES).map(([id, h]) => <option key={id} value={id}>{h.label}</option>)}
            </Select>
          </div>
          <div className="pair">
            <Stepper label="Notes" value={voices} canLess={voices > MIN_VOICES} canMore={voices < MAX_VOICES} onChange={(v) => run(edit.setVoices, v)} />
            <Stepper label="Octave" value={patch.octave} canLess={patch.octave > OCTAVE.min} canMore={patch.octave < OCTAVE.max} onChange={(v) => run(edit.setOctave, v)} />
          </div>
        </section>

        <section className="module" aria-labelledby="m-sound">
          <h2 id="m-sound">Sound</h2>
          <Segmented
            label="Sound"
            columns={2}
            value={patch.sound}
            onChange={(sound) => change({ sound })}
            options={SOUND_IDS.map((id) => ({ value: id, label: SOUNDS[id].label }))}
          />
          <div className="screen"><EQVisualiser /></div>
        </section>

        <section className="module fx-module" aria-labelledby="m-fx">
          <h2 id="m-fx">Effects</h2>
          <div className="knobs">
            <Knob label="Echo" size="m" value={patch.echo} defaultValue={DEFAULT_PATCH.echo} onChange={(echo) => change({ echo })} format={percent} />
            <Knob label="Space" size="m" value={patch.space} defaultValue={DEFAULT_PATCH.space} onChange={(space) => change({ space })} format={percent} />
          </div>
        </section>

        <section className="module" aria-labelledby="m-bass">
          <div className="module-head">
            <h2 id="m-bass">Bass</h2>
            <Switch label="Bassline" checked={patch.bassOn} onChange={(bassOn) => change({ bassOn })} />
          </div>
          <div className="knobs">
            <Knob label="Level" value={patch.bassLevel} defaultValue={DEFAULT_PATCH.bassLevel} onChange={(bassLevel) => change({ bassLevel })} format={percent} />
            <Knob label="Tone" value={patch.bassTone} defaultValue={DEFAULT_PATCH.bassTone} onChange={(bassTone) => change({ bassTone })} format={percent} />
          </div>
        </section>
      </main>
    </div>
  );
}
