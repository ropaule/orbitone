import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as engine from './audio/engine';
import { setVolume as setOutputVolume } from './audio/output';
import { useKeyboard } from './hooks/useKeyboard';
import { Field, Menu, PresetPicker, Segmented, Stepper } from './components/Controls';
import { EQVisualiser } from './components/EQVisualiser';
import { Instrument } from './components/Instrument';
import { Knob } from './components/Knob';
import { ShareLink } from './components/ShareLink';
import { TempoBox } from './components/TempoBox';
import { TransportControls } from './components/TransportControls';
import { Visualiser } from './components/Visualiser';
import * as edit from './music/edit';
import { HARMONIES, MAX_VOICES, MIN_VOICES, ROOTS, midiToNote } from './music/harmony';
import { SHIFT_STEPS, shiftLabel } from './music/shift';
import { BPM, DEFAULT_PATCH, OCTAVE, PRESETS, fromHash, load, samePatch, save } from './state/patch';
import './App.css';

const initial = load();
const ROOT_OPTIONS = ROOTS.map((label, value) => ({ value, label }));
const CHORD_OPTIONS = Object.entries(HARMONIES).map(([value, { label }]) => ({ value, label }));
const REPEAT_OPTIONS = edit.REPEATS.map((value) => ({ value, label: `${value}×` }));

export default function App() {
  const [patch, setPatch] = useState(initial.patch);
  const [volume, setVolume] = useState(initial.volume);
  const [status, setStatus] = useState('stopped');
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('synth');

  // Pointer events can arrive faster than renders, so edits always start from the newest patch.
  // Returns false when the edit wasn't possible.
  const latest = useRef(initial.patch);
  const apply = (next) => {
    const changed = next !== latest.current;
    latest.current = next;
    setPatch(next);
    return changed;
  };
  const run = (fn, ...args) => apply(fn(latest.current, ...args));
  const change = (part) => apply({ ...latest.current, ...part });

  const pitches = useMemo(() => edit.pitchesOf(patch.synth.notes), [patch.synth.notes]);

  useKeyboard();
  useEffect(() => { engine.setPatch(patch); }, [patch]);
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
      if (e.code !== 'Space' || e.target.closest?.('button, input, a')) return;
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
  // Lists need it, to close when something else is clicked.
  const keepFocus = (e) => { if (e.target.closest('button:not(.menu-button)')) e.preventDefault(); };

  return (
    <div className="app" onMouseDown={keepFocus}>
      <header className="bar">
        <div className="bar-start">
          <h1>orbitone<span> studio</span></h1>
          <PresetPicker
            presets={PRESETS}
            current={PRESETS.findIndex((p) => samePatch(p.patch, patch))}
            onPick={(i) => { apply(PRESETS[i].patch); engine.restart(); }}
          />
        </div>
        <div className="bar-centre">
          <TempoBox value={patch.bpm} range={BPM} onChange={(bpm) => change({ bpm })} />
          <TransportControls status={status} onPlayPause={playPause} onStop={stop} />
          <Knob label="Volume" size="s" inline value={volume} defaultValue={70} onChange={setVolume} format={(v) => `${v}%`} />
        </div>
        <div className="bar-end"><ShareLink patch={patch} /></div>
      </header>
      {error && <p className="error" role="alert">{error}</p>}

      <main className="stage">
        <EQVisualiser />
        <section className="module chord" aria-labelledby="m-chord">
          <h2 id="m-chord">Chord</h2>
          <div className="pair pair--root">
            <Field label="Root"><Menu label="Root" value={patch.root} options={ROOT_OPTIONS} onChange={(v) => run(edit.setRoot, v)} /></Field>
            <Field label="Type"><Menu label="Chord or scale" value={patch.harmony} placeholder="Your own" options={CHORD_OPTIONS} onChange={(v) => run(edit.setHarmony, v)} /></Field>
          </div>
          <div className="pair">
            <Stepper label="Notes" value={pitches.length} canLess={pitches.length > MIN_VOICES} canMore={pitches.length < MAX_VOICES} onChange={(v) => run(edit.setVoices, v)} />
            <Stepper label="Octave" value={patch.octave} canLess={patch.octave > OCTAVE.min} canMore={patch.octave < OCTAVE.max} onChange={(v) => run(edit.setOctave, v)} />
          </div>
          <Field label="Repeats per bar">
            <Segmented label="Repeats per bar" value={edit.repeatOf(patch)} options={REPEAT_OPTIONS} onChange={(v) => run(edit.setRepeat, v)} />
          </Field>
        </section>

        <Visualiser
          notes={pitches.map(midiToNote)}
          muted={patch.muted.map((n) => pitches.indexOf(n))}
          onToggle={(i) => run(edit.toggleMute, pitches[i])}
        />

        <section className="shift" aria-label="Shift">
          <Knob label="Shift" size="l" steps={SHIFT_STEPS} value={patch.shift} defaultValue={DEFAULT_PATCH.shift} onChange={(shift) => change({ shift })} format={shiftLabel} />
        </section>
      </main>

      <Instrument
        kind={tab}
        patch={patch}
        onTab={setTab}
        onSet={(part) => change({ [tab]: { ...latest.current[tab], ...part } })}
        onNotes={(notes) => run(edit.setNotes, tab, notes)}
        onMute={(n) => run(edit.toggleMute, n)}
      />
    </div>
  );
}
