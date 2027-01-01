import { SOUNDS } from '../audio/sounds';
import { previewNote } from '../audio/engine';
import * as edit from '../music/edit';
import { HARMONIES, MAX_VOICES, MIN_VOICES, ROOTS } from '../music/harmony';
import { DEFAULT_PATCH, KNOBS, OCTAVE, SOUND_IDS } from '../state/patch';
import { Field, Menu, Segmented, Stepper, Switch } from './Controls';
import { Knob } from './Knob';
import { PianoRoll } from './PianoRoll';

const TABS = [{ value: 'synth', label: 'Synth' }, { value: 'bass', label: 'Bass' }];
const LABELS = { level: 'Level', tone: 'Tone', release: 'Release', echo: 'Echo', space: 'Space' };
const REPEATS = edit.REPEATS.map((value) => ({ value, label: String(value) }));

// Fills the synth's roll with a chord, as a starting point for setting notes by hand.
function ChordTools({ patch, onEdit }) {
  const count = edit.pitchesOf(patch.synth.notes).length;
  return (
    <div className="chord-tools">
      <Field label="Chord">
        <Menu
          label="Chord"
          value={patch.harmony}
          placeholder="Your own notes"
          options={Object.entries(HARMONIES).map(([value, { label }]) => ({ value, label: `${ROOTS[patch.root]} ${label}` }))}
          onChange={(v) => onEdit(edit.setHarmony, v)}
        />
      </Field>
      <Field label="Times per bar">
        <Segmented label="Times per bar" value={edit.repeatOf(patch)} options={REPEATS} onChange={(v) => onEdit(edit.setRepeat, v)} />
      </Field>
      <Stepper label="Number of notes" value={count} canLess={count > MIN_VOICES} canMore={count < MAX_VOICES} onChange={(v) => onEdit(edit.setVoices, v)} />
      <Stepper label="Octave" value={patch.octave} canLess={patch.octave > OCTAVE.min} canMore={patch.octave < OCTAVE.max} onChange={(v) => onEdit(edit.setOctave, v)} />
    </div>
  );
}

// The synth and the bass have the same panel: how it sounds on top, what it plays below.
export function Instrument({ kind, patch, onTab, onSet, onEdit, onNotes }) {
  const track = patch[kind];
  const name = kind === 'synth' ? 'Synth' : 'Bass';
  return (
    <aside className="module instrument" aria-label={name}>
      <div className="instrument-head">
        <Segmented label="Instrument" value={kind} options={TABS} onChange={onTab} />
        <Switch label={`${name} on or off`} checked={track.on} onChange={(on) => onSet({ on })} />
      </div>

      <section className="group" aria-labelledby="g-sound">
        <h2 id="g-sound">Sound</h2>
        <Segmented
          label="Sound"
          value={track.sound}
          options={SOUND_IDS[kind].map((id) => ({ value: id, label: SOUNDS[kind][id].label }))}
          onChange={(sound) => onSet({ sound })}
        />
        <div className="knobs">
          {KNOBS.map((k) => (
            <Knob key={k} size="s" label={LABELS[k]} value={track[k]} defaultValue={DEFAULT_PATCH[kind][k]} onChange={(v) => onSet({ [k]: v })} format={(v) => `${v}%`} />
          ))}
        </div>
      </section>

      <section className="group group--notes" aria-labelledby="g-notes">
        <div className="group-head">
          <h2 id="g-notes">Notes</h2>
          <button className="button" onClick={() => onNotes([])} disabled={!track.notes.length} title="Remove all notes">Clear</button>
        </div>
        {kind === 'synth' && <ChordTools patch={patch} onEdit={onEdit} />}
        <PianoRoll
          kind={kind}
          track={track}
          muted={kind === 'synth' ? patch.muted : []}
          onChange={onNotes}
          onPreview={(n) => previewNote(kind, n)}
          onMute={(n) => onEdit(edit.toggleMute, n)}
        />
      </section>
    </aside>
  );
}
