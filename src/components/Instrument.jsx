import { useRef } from 'react';
import { SOUNDS } from '../audio/sounds';
import { previewNote } from '../audio/engine';
import * as edit from '../music/edit';
import { HARMONIES, ROOTS, nameChord } from '../music/harmony';
import { DEFAULT_PATCH, KNOBS, SOUND_IDS } from '../state/patch';
import { Field, Glyph, Menu, Segmented } from './Controls';
import { Knob } from './Knob';
import { PianoRoll } from './PianoRoll';

const TABS = { synth: 'Synth', bass: 'Bass' };
const LABELS = { level: 'Level', tone: 'Tone', release: 'Release', echo: 'Echo', space: 'Space' };
const BARS = edit.BARS.map((value) => ({ value, label: String(value) }));

// The synth and the bass have the same panel: how it sounds on top, what it plays below.
export function Instrument({ kind, patch, onTab, onSet, onEdit, onNotes }) {
  const track = patch[kind];
  const rollMemory = useRef({ length: { synth: 4, bass: 2 }, clipboard: [] });
  return (
    <aside className="instrument" aria-label={TABS[kind]}>
      <div className="tabs" role="tablist" aria-label="Instrument">
        {Object.entries(TABS).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={id === kind} onClick={() => onTab(id)}>{label}</button>
        ))}
      </div>

      <section className="group" aria-labelledby="g-sound">
        <div className="group-head">
          <h2 id="g-sound">Sound</h2>
          <Menu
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

      <section className="group" aria-labelledby="g-notes">
        <div className="group-head">
          <h2 id="g-notes">Notes</h2>
          <button className="icon-button" onClick={() => onNotes([])} disabled={!track.notes.length} aria-label="Remove all notes" title="Remove all notes">
            <Glyph d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 8.5h6l.5-8.5" />
          </button>
        </div>
        <div className="note-tools">
          {kind === 'synth' && (
            <Field label="Chord">
              <Menu
                label="Chord"
                value={patch.harmony}
                placeholder={nameChord(edit.pitchesOf(track.notes)) ?? 'Your own notes'}
                options={Object.entries(HARMONIES).map(([value, { label }]) => ({ value, label: `${ROOTS[patch.root]} ${label}` }))}
                onChange={(v) => onEdit(edit.setHarmony, v)}
              />
            </Field>
          )}
          <Field label="Length in bars">
            <Segmented label="Length in bars" value={track.bars} options={BARS} onChange={(v) => onEdit(edit.setBars, kind, v)} />
          </Field>
        </div>
      </section>

      <PianoRoll
        key={kind}
        kind={kind}
        track={track}
        memoryRef={rollMemory}
        muted={kind === 'synth' ? patch.muted : []}
        onChange={onNotes}
        onPreview={(n) => previewNote(kind, n)}
        onMute={(n) => onEdit(edit.toggleMute, n)}
      />
    </aside>
  );
}
