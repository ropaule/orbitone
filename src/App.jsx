import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as engine from './audio/engine';
import { setMaster, setVolume as setOutputVolume } from './audio/output';
import { finishRecording, saveFile, startRecording } from './audio/recorder';
import { useKeyboard } from './hooks/useKeyboard';
import { useUndo } from './hooks/useUndo';
import { DockHandle } from './components/DockHandle';
import { Dials } from './components/Dials';
import { Instrument } from './components/Instrument';
import { Settings } from './components/Settings';
import { ShareLink } from './components/ShareLink';
import { TransportControls } from './components/TransportControls';
import { Visualiser } from './components/Visualiser';
import * as edit from './music/edit';
import { midiToNote } from './music/harmony';
import { DOCK, PRESETS, fromHash, load, samePatch, save } from './state/patch';
import { applyTheme } from './themes';

const initial = load();
applyTheme(initial.settings.theme);

export default function App() {
  const [patch, setPatch] = useState(initial.patch);
  const [volume, setVolume] = useState(initial.volume);
  const [settings, setSettings] = useState(initial.settings);
  const [status, setStatus] = useState('stopped');
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [recording, setRecording] = useState(false);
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

  const set = (part) => {
    if (part.theme) applyTheme(part.theme);
    setSettings((old) => ({ ...old, ...part }));
  };

  useKeyboard(settings.keys);
  useEffect(() => { engine.setPatch(patch); }, [patch]);
  useEffect(() => { setMaster(patch); }, [patch]);
  useEffect(() => { setOutputVolume(volume); }, [volume]);

  useEffect(() => {
    const id = setTimeout(() => save({ patch, volume, settings }), 300);
    return () => clearTimeout(id);
  }, [patch, volume, settings]);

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

  const finish = async () => {
    setRecording(false);
    try {
      saveFile(await finishRecording(), `orbitone-${patch.bpm}bpm.wav`);
    } catch {
      setError('The recording could not be saved.');
    }
  };

  const stop = () => {
    if (recording) finish();
    engine.stop();
    setStatus('stopped');
  };

  // Recording starts the music if need be, and a second press saves the file.
  const record = async () => {
    if (recording) {
      finish();
      return;
    }
    setError(null);
    try {
      await startRecording();
    } catch {
      setError('Your browser cannot record sound.');
      return;
    }
    setRecording(true);
    if (status !== 'playing') playPause();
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

  // A message about the picture goes away by itself.
  useEffect(() => {
    if (!notice) return undefined;
    const id = setTimeout(() => setNotice(null), 9000);
    return () => clearTimeout(id);
  }, [notice]);

  return (
    <div className="app" style={{ '--dock-size': settings.dock }} onMouseDown={keepFocus}>
      <div className="ambient" aria-hidden="true" />
      <header className="top">
        <h1>orbitone<span> studio</span></h1>
        <TransportControls
          status={status}
          recording={recording}
          bpm={patch.bpm}
          onBpm={(bpm) => change({ bpm })}
          onRecord={record}
          presets={PRESETS}
          current={PRESETS.findIndex((p) => samePatch(p.patch, patch))}
          onPick={(i) => { replace(PRESETS[i].patch); engine.restart(); }}
          onPlayPause={playPause}
          onStop={stop}
        />
        <div className="end">
          <Settings settings={settings} onChange={set} />
          <ShareLink patch={patch} />
        </div>
      </header>
      {(error ?? notice) && <p className="error" role="alert">{error ?? notice}</p>}

      <Dials side="left" patch={patch} volume={volume} onChange={change} onVolume={setVolume} />

      <main className="centre">
        <Visualiser
          notes={pitches.map(midiToNote)}
          muted={patch.muted.map((n) => pitches.indexOf(n))}
          theme={settings.theme}
          visual={settings.visual}
          graphics={settings.graphics}
          status={status}
          onSlow={() => { set({ visual: 'rings' }); setNotice('That visual was too much for this computer, so Lines is on. You can switch back in the settings.'); }}
          onToggle={(i) => run(edit.toggleMute, pitches[i])}
        />
      </main>

      <Dials side="right" patch={patch} volume={volume} onChange={change} onVolume={setVolume} />

      <DockHandle value={settings.dock} onChange={(dock) => set({ dock })} />
      <Instrument
        tall={settings.dock >= (DOCK.start + DOCK.tall) / 2}
        onTall={() => set({ dock: settings.dock >= (DOCK.start + DOCK.tall) / 2 ? DOCK.start : DOCK.tall })}
        kind={tab}
        patch={patch}
        theme={settings.theme}
        onTab={setTab}
        onSet={(part) => change({ [tab]: { ...latest.current[tab], ...part } })}
        onEdit={run}
        onBars={(bars) => setBars(tab, bars)}
        onChord={(v) => { delete loops.current.synth; run(edit.setHarmony, v); }}
        onNotes={(notes) => run(edit.setNotes, tab, notes)}
      />
    </div>
  );
}
