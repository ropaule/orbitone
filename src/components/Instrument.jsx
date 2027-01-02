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

const TABS = { synth: 'Synth', bass: 'Bass', drums: 'Drums' };
const ROOT_OPTIONS = ROOTS.map((label, value) => ({ value, label }));
const LABELS = { level: 'Level', tone: 'Tone', release: 'Release', echo: 'Echo', space: 'Reverb' };
// All instruments have the same panel: how it sounds on top, what it plays below.
export function Instrument({ kind, patch, onTab, onSet, onEdit, onBars, onChord, onNotes }) {
  const track = patch[kind];
  const rollMemory = useRef({ length: { synth: 4, bass: 2 }, clipboard: [] });
  return (
    <aside className="panel instrument" aria-label={TABS[kind]}>
      <div className="tabs" role="tablist" aria-label="Instrument">
        {Object.entries(TABS).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={id === kind} onClick={() => onTab(id)}>{label}</button>
        ))}
      </div>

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
            <Knob key={k} size="s" label={LABELS[k]} value={track[k]} defaultValue={DEFAULT_PATCH[kind][k]} onChange={(v) => onSet({ [k]: v })} format={(v) => `${v}%`} />
          ))}
        </div>
      </section>

      {kind !== 'drums' && (
        <section className="group group--tight" aria-label="Notes">
          <div className="group-head">
            <h2>Key</h2>
            <Picker label="Key" value={patch.root} options={ROOT_OPTIONS} onChange={(v) => onEdit(edit.setRoot, v)} />
          </div>
          {kind === 'synth' && (
            <div className="group-head">
              <h2>Chord</h2>
              <Picker
                label="Chord"
                value={patch.harmony}
                placeholder={nameChord(edit.pitchesOf(track.notes)) ?? 'Your own notes'}
                options={Object.entries(HARMONIES).map(([value, { label }]) => ({ value, label: `${ROOTS[patch.root]} ${label}` }))}
                onChange={onChord}
              />
            </div>
          )}
        </section>
      )}

      {kind === 'drums' ? (
        <DrumGrid
          track={track}
          onBars={onBars}
          onHit={(n, s, on) => onEdit(edit.setHit, n, s, on)}
          onPreview={(n) => previewNote('drums', n)}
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
