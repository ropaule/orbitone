import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as engine from './audio/engine';
import { setMaster, setVolume as setOutputVolume } from './audio/output';
import { useKeyboard } from './hooks/useKeyboard';
import { useUndo } from './hooks/useUndo';
import { EQVisualiser } from './components/EQVisualiser';
import { General } from './components/General';
import { Instrument } from './components/Instrument';
import { ShareLink } from './components/ShareLink';
import { TransportControls } from './components/TransportControls';
import { Visualiser } from './components/Visualiser';
import * as edit from './music/edit';
import { midiToNote } from './music/harmony';
import { PRESETS, fromHash, load, samePatch, save } from './state/patch';
import './App.css';

const initial = load();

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

  // Bars hidden by a shorter loop, so clicking through the lengths loses nothing.
  const loops = useRef({});
  const setBars = (kind, bars) => {
    loops.current[kind] = edit.longest(latest.current, kind, loops.current[kind]);
    run(edit.setBars, kind, bars, loops.current[kind]);
  };
  const replace = (next) => {
    loops.current = {};
    apply(next);
  };

  const pitches = useMemo(() => edit.pitchesOf(patch.synth.notes), [patch.synth.notes]);

  useKeyboard();
  useEffect(() => { engine.setPatch(patch); }, [patch]);
  useEffect(() => { setMaster(patch); }, [patch]);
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
      loops.current = {};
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
        <h1>orbitone<span> studio</span></h1>
        <TransportControls
          status={status}
          presets={PRESETS}
          current={PRESETS.findIndex((p) => samePatch(p.patch, patch))}
          onPick={(i) => { replace(PRESETS[i].patch); engine.restart(); }}
          onPlayPause={playPause}
          onStop={stop}
        />
        <ShareLink patch={patch} />
      </header>
      {error && <p className="error" role="alert">{error}</p>}

      <EQVisualiser />

      <General patch={patch} volume={volume} onChange={change} onEdit={run} onVolume={setVolume} />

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
        onBars={(bars) => setBars(tab, bars)}
        onChord={(v) => { delete loops.current.synth; run(edit.setHarmony, v); }}
        onClear={() => { delete loops.current[tab]; run(edit.setNotes, tab, []); }}
        onNotes={(notes) => run(edit.setNotes, tab, notes)}
      />
    </div>
  );
}
