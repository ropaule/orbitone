import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as engine from './audio/engine';
import { setTone, setVolume as setOutputVolume } from './audio/output';
import { useKeyboard } from './hooks/useKeyboard';
import { useUndo } from './hooks/useUndo';
import { Field, Menu, PresetPicker } from './components/Controls';
import { EQVisualiser } from './components/EQVisualiser';
import { Instrument } from './components/Instrument';
import { Knob } from './components/Knob';
import { ShareLink } from './components/ShareLink';
import { TempoBox } from './components/TempoBox';
import { TransportControls } from './components/TransportControls';
import { Visualiser } from './components/Visualiser';
import * as edit from './music/edit';
import { ROOTS, midiToNote } from './music/harmony';
import { SHIFT_STEPS, shiftLabel } from './music/shift';
import { BPM, DEFAULT_PATCH, PRESETS, fromHash, load, samePatch, save } from './state/patch';
import './App.css';

const initial = load();
const ROOT_OPTIONS = ROOTS.map((label, value) => ({ value, label }));
const percent = (v) => `${v}%`;

export default function App() {
  const [patch, setPatch] = useState(initial.patch);
  const [volume, setVolume] = useState(initial.volume);
  const [status, setStatus] = useState('stopped');
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('synth');

  // Pointer events can arrive faster than renders, so edits always start from the newest patch.
  // Returns false when the edit wasn't possible.
  const latest = useRef(initial.patch);
  const history = useUndo(latest, setPatch);
  const apply = (next) => {
    if (next === latest.current) return false;
    history.record();
    latest.current = next;
    setPatch(next);
    return true;
  };
  const run = (fn, ...args) => apply(fn(latest.current, ...args));
  const change = (part) => apply({ ...latest.current, ...part });

  const pitches = useMemo(() => edit.pitchesOf(patch.synth.notes), [patch.synth.notes]);

  useKeyboard();
  useEffect(() => { engine.setPatch(patch); }, [patch]);
  useEffect(() => { setTone(patch.tone); }, [patch.tone]);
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
        <TransportControls status={status} onPlayPause={playPause} onStop={stop} />
        <div className="bar-end">
          <TempoBox value={patch.bpm} range={BPM} onChange={(bpm) => change({ bpm })} />
          <ShareLink patch={patch} />
        </div>
      </header>
      {error && <p className="error" role="alert">{error}</p>}

      <EQVisualiser />

      <section className="module general" aria-labelledby="m-general">
        <h2 id="m-general">General</h2>
        <Knob label="Shift" size="l" steps={SHIFT_STEPS} value={patch.shift} defaultValue={DEFAULT_PATCH.shift} onChange={(shift) => change({ shift })} format={shiftLabel} />
        <div className="knobs">
          <Knob label="Volume" value={volume} defaultValue={70} onChange={setVolume} format={percent} />
          <Knob label="Tone" value={patch.tone} defaultValue={DEFAULT_PATCH.tone} onChange={(tone) => change({ tone })} format={percent} />
        </div>
        <Field label="Key">
          <Menu label="Key" value={patch.root} options={ROOT_OPTIONS} onChange={(v) => run(edit.setRoot, v)} />
        </Field>
      </section>

      <main className="centre">
        <Visualiser
          notes={pitches.map(midiToNote)}
          muted={patch.muted.map((n) => pitches.indexOf(n))}
          onToggle={(i) => run(edit.toggleMute, pitches[i])}
        />
      </main>

      <Instrument
        kind={tab}
        patch={patch}
        onTab={setTab}
        onSet={(part) => change({ [tab]: { ...latest.current[tab], ...part } })}
        onEdit={run}
        onNotes={(notes) => run(edit.setNotes, tab, notes)}
      />
    </div>
  );
}
