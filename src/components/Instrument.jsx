import { SOUNDS } from '../audio/sounds';
import { previewNote } from '../audio/engine';
import { DEFAULT_PATCH, KNOBS, SOUND_IDS } from '../state/patch';
import { Segmented, Switch } from './Controls';
import { Knob } from './Knob';
import { PianoRoll } from './PianoRoll';

const TABS = [{ value: 'synth', label: 'Synth' }, { value: 'bass', label: 'Bass' }];
const LABELS = { level: 'Level', tone: 'Tone', release: 'Release', echo: 'Echo', space: 'Space' };

// The synth and the bass have the same panel: sound and settings on the left, their bar on the right.
export function Instrument({ kind, patch, onTab, onSet, onNotes, onMute }) {
  const track = patch[kind];
  const name = kind === 'synth' ? 'Synth' : 'Bass';
  return (
    <section className="module instrument" aria-label={name}>
      <div className="instrument-side">
        <div className="instrument-head">
          <Segmented label="Instrument" value={kind} options={TABS} onChange={onTab} />
          <button className="button" onClick={() => onNotes([])} disabled={!track.notes.length} title="Remove all notes">Clear</button>
          <Switch label={`${name} on or off`} checked={track.on} onChange={(on) => onSet({ on })} />
        </div>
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
      </div>
      <PianoRoll
        kind={kind}
        track={track}
        muted={kind === 'synth' ? patch.muted : []}
        onChange={onNotes}
        onPreview={(n) => previewNote(kind, n)}
        onMute={onMute}
      />
    </section>
  );
}
