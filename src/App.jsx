import { useCallback, useEffect, useMemo, useState } from 'react';
import * as engine from './audio/engine';
import { setVolume as setOutputVolume } from './audio/output';
import { useKeyboard } from './hooks/useKeyboard';
import { Knob } from './components/Knob';
import { Panel } from './components/Panel';
import { TransportControls } from './components/TransportControls';
import { Visualiser } from './components/Visualiser';
import { EQVisualiser } from './components/EQVisualiser';
import { buildNotes } from './music/harmony';
import { SHIFT_STEPS, describeDrift, shiftAmount, shiftLabel } from './music/shift';
import { BPM, DEFAULT_PATCH, fromHash, load, sanitize, save } from './state/patch';
import './App.css';

const initial = load();

export default function App() {
  const [patch, setPatch] = useState(initial.patch);
  const [volume, setVolume] = useState(initial.volume);
  const [status, setStatus] = useState('stopped');
  const [error, setError] = useState(null);
  const notes = useMemo(() => buildNotes(patch), [patch]);

  useKeyboard();

  useEffect(() => {
    engine.setPatch({ ...patch, shift: shiftAmount(patch.shift), notes });
  }, [patch, notes]);

  useEffect(() => { setOutputVolume(volume); }, [volume]);

  useEffect(() => {
    const id = setTimeout(() => save({ patch, volume }), 300);
    return () => clearTimeout(id);
  }, [patch, volume]);

  const change = (part) => setPatch((p) => sanitize({ ...p, ...part }));

  const toggleVoice = (i) => setPatch((p) => sanitize({
    ...p, muted: p.muted.includes(i) ? p.muted.filter((m) => m !== i) : [...p.muted, i],
  }));

  const choosePreset = (next) => {
    setPatch(next);
    engine.align();
  };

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
      if (next) setPatch(next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Clicking a button shouldn't steal focus, otherwise Space repeats that button instead of playing.
  const keepFocus = (e) => { if (e.target.closest('button')) e.preventDefault(); };

  return (
    <div className="app" onMouseDown={keepFocus}>
      <main className="stage">
        <h1>orbitone<span> studio</span></h1>

        <div className="stage-body">
          <Visualiser notes={notes} muted={patch.muted} onToggle={toggleVoice} />
          <p className="drift">
            {error
              ? <strong role="alert">{error}</strong>
              : describeDrift(patch.shift, patch.bpm)}
          </p>
          <div className="controls">
            <Knob label="Tempo" min={BPM.min} max={BPM.max} value={patch.bpm} defaultValue={DEFAULT_PATCH.bpm} onChange={(bpm) => change({ bpm })} format={(v) => `${v} bpm`} />
            <Knob label="Shift" steps={SHIFT_STEPS} value={patch.shift} defaultValue={DEFAULT_PATCH.shift} onChange={(shift) => change({ shift })} format={shiftLabel} />
            <Knob label="Volume" value={volume} defaultValue={70} onChange={setVolume} format={(v) => `${v}%`} />
            <TransportControls status={status} onPlayPause={playPause} onStop={stop} onAlign={engine.align} />
          </div>
        </div>

        <EQVisualiser />
      </main>

      <Panel patch={patch} notes={notes} onChange={change} onPreset={choosePreset} onToggle={toggleVoice} />
    </div>
  );
}
