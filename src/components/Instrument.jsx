import { useRef } from 'react';
import { SOUNDS } from '../audio/sounds';
import { previewNote } from '../audio/engine';
import * as edit from '../music/edit';
import { HARMONIES, ROOTS, nameChord } from '../music/harmony';
import { DEFAULT_PATCH, FX, KNOBS, SOUND_IDS } from '../state/patch';
import { Glyph, Picker } from './Controls';
import { DrumGrid } from './DrumGrid';
import { Knob } from './Knob';
import { PianoRoll } from './PianoRoll';
import { FORMATS, percent } from './units';

const TABS = { synth: 'Synth', bass: 'Bass', drums: 'Drums' };
const ROOT_OPTIONS = ROOTS.map((label, value) => ({ value, label }));
const LABELS = { level: 'Level', tone: 'Cutoff', release: 'Release', echo: 'Delay', space: 'Reverb', drive: 'Drive', crush: 'Bitcrush', chorus: 'Chorus', lowcut: 'Low Cut' };

const FX_START = 40; // an effect that was just added should be heard

// All instruments have the same panel: the tabs and how it sounds in one row, what it plays below.
export function Instrument({ kind, patch, theme, tall, onTall, onTab, onSet, onEdit, onBars, onChord, onNotes }) {
  const track = patch[kind];
  const rollMemory = useRef({ length: { synth: 4, bass: 2 }, clipboard: [] });
  const knob = (k) => (
    <Knob key={k} size="s" label={LABELS[k]} value={track[k]} defaultValue={FX.includes(k) ? FX_START : DEFAULT_PATCH[kind][k]} onChange={(v) => onSet({ [k]: v })} format={FORMATS[k] ?? percent} />
  );
  const unused = FX.filter((k) => !track.fx.includes(k));
  return (
    <aside className="instrument" aria-label={TABS[kind]}>
      <div className="tabs" role="tablist" aria-label="Instrument">
        {Object.entries(TABS).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={id === kind} onClick={() => onTab(id)}>{label}</button>
        ))}
      </div>

      <section className="strip" aria-label="Sound">
        <Picker
          label="Sound"
          className="picker--sound"
          value={track.sound}
          options={SOUND_IDS[kind].map((id) => ({ value: id, label: SOUNDS[kind][id].label }))}
          onChange={(sound) => onSet({ sound })}
        />
        <div className="knobs">
          {KNOBS.map(knob)}
          {track.fx.map((k) => (
            <div className="effect" key={k}>
              {knob(k)}
              <button aria-label={`Remove ${LABELS[k]}`} title={`Remove ${LABELS[k]}`} onClick={() => onSet({ fx: track.fx.filter((x) => x !== k), [k]: 0 })}><Glyph d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></button>
            </div>
          ))}
        </div>
        {unused.length > 0 && (
          <Picker
            label="Add an effect" className="picker--fx" arrows={false} value={null} placeholder="Add FX"
            options={unused.map((value) => ({ value, label: LABELS[value] }))}
            onChange={(k) => onSet({ fx: [...track.fx, k], [k]: FX_START })}
          />
        )}
        {kind !== 'drums' && (
          <div className="harmony" role="group" aria-label="Notes">
            <span>Key</span>
            <Picker label="Key" className="picker--key" arrows={false} value={patch.root} options={ROOT_OPTIONS} onChange={(v) => onEdit(edit.setRoot, v)} />
            {kind === 'synth' && (
              <>
                <span>Chord</span>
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
          </div>
        )}
        <button className="tall" aria-pressed={tall} aria-label="Large editor" title={tall ? 'Make the editor smaller' : 'Make the editor bigger'} onClick={onTall}>
          <Glyph d={tall ? 'M4 6l4 4 4-4' : 'M4 10l4-4 4 4'} />
        </button>
      </section>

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
