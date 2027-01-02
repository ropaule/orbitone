import { useRef } from 'react';
import { SOUNDS } from '../audio/sounds';
import { previewNote } from '../audio/engine';
import * as edit from '../music/edit';
import { HARMONIES, ROOTS, nameChord } from '../music/harmony';
import { DEFAULT_PATCH, KNOBS, SOUND_IDS } from '../state/patch';
import { Picker } from './Controls';
import { DrumGrid } from './DrumGrid';
import { Knob } from './Knob';
import { PianoRoll } from './PianoRoll';
import { FORMATS, percent } from './units';

const TABS = { synth: 'Synth', bass: 'Bass', drums: 'Drums' };
const ROOT_OPTIONS = ROOTS.map((label, value) => ({ value, label }));
const LABELS = { level: 'Level', tone: 'Cutoff', release: 'Release', echo: 'Delay', space: 'Reverb' };

// All instruments have the same panel: how it sounds on the left, what it plays next to it.
export function Instrument({ kind, patch, theme, onTab, onSet, onEdit, onBars, onChord, onNotes }) {
  const track = patch[kind];
  const rollMemory = useRef({ length: { synth: 4, bass: 2 }, clipboard: [] });
  return (
    <aside className="panel instrument" aria-label={TABS[kind]}>
      <div className="tabs" role="tablist" aria-label="Instrument">
        {Object.entries(TABS).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={id === kind} onClick={() => onTab(id)}>{label}</button>
        ))}
      </div>

      <div className="sound">
      <section className="group" aria-labelledby="g-sound">
        <div className="group-head">
          <h2 id="g-sound">Sound</h2>
          <Picker
            label="Sound"
            value={track.sound}
            options={SOUND_IDS[kind].map((id) => ({ value: id, label: SOUNDS[kind][id].label }))}
            onChange={(sound) => onSet({ sound })}
          />
        </div>
        <div className="knobs">
          {KNOBS.map((k) => (
            <Knob key={k} size="s" label={LABELS[k]} value={track[k]} defaultValue={DEFAULT_PATCH[kind][k]} onChange={(v) => onSet({ [k]: v })} format={FORMATS[k] ?? percent} />
          ))}
        </div>
      </section>

      {kind !== 'drums' && (
        <section className="group group-head" aria-label="Notes">
          <h2>Key</h2>
          <Picker label="Key" className="picker--key" arrows={false} value={patch.root} options={ROOT_OPTIONS} onChange={(v) => onEdit(edit.setRoot, v)} />
          {kind === 'synth' && (
            <>
              <h2>Chord</h2>
              <Picker
                label="Chord"
                className="picker--chord"
                arrows={false}
                value={patch.harmony}
                placeholder={nameChord(edit.pitchesOf(track.notes)) ?? 'Your own notes'}
                options={Object.entries(HARMONIES).map(([value, { label }]) => ({ value, label: `${ROOTS[patch.root]} ${label}` }))}
                onChange={onChord}
              />
            </>
          )}
        </section>
      )}

      </div>

      {kind === 'drums' ? (
        <DrumGrid
          track={track}
          onBars={onBars}
          onHit={(n, s, on) => onEdit(edit.setHit, n, s, on)}
          onPreview={(n) => previewNote('drums', n)}
          onTrack={(key, n) => onEdit(edit.toggleTrack, key, n)}
          onLevel={(n, v) => onEdit(edit.setTrackLevel, n, v)}
          theme={theme}
        />
      ) : (
        <PianoRoll
          key={kind}
          kind={kind}
          track={track}
          memoryRef={rollMemory}
          muted={kind === 'synth' ? patch.muted : []}
          onBars={onBars}
          onChange={onNotes}
          onPreview={(n) => previewNote(kind, n)}
          onMute={(n) => onEdit(edit.toggleMute, n)}
        />
      )}
    </aside>
  );
}
