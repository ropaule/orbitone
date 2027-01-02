import * as edit from '../music/edit';
import { ROOTS } from '../music/harmony';
import { SHIFT_STEPS, shiftLabel } from '../music/shift';
import { BPM, DEFAULT_PATCH, MASTER_KNOBS } from '../state/patch';
import { Menu } from './Controls';
import { Knob } from './Knob';
import { TapButton } from './TapButton';
import { TempoBox } from './TempoBox';

const ROOT_OPTIONS = ROOTS.map((label, value) => ({ value, label }));
const LABELS = { drive: 'Drive', tone: 'Tone', chorus: 'Chorus', echo: 'Echo', reverb: 'Reverb' };
const percent = (v) => `${v}%`;

// Everything that affects the whole piece: time first, then key, then the sound on its way out.
export function General({ patch, volume, onChange, onEdit, onVolume }) {
  return (
    <aside className="panel general" aria-label="General">
      <section className="group" aria-labelledby="g-time">
        <div className="group-head">
          <h2 id="g-time">Tempo</h2>
          <TempoBox value={patch.bpm} range={BPM} onChange={(bpm) => onChange({ bpm })} />
          <TapButton range={BPM} onChange={(bpm) => onChange({ bpm })} />
        </div>
        <div className="motion">
          <Knob label="Shift" size="l" steps={SHIFT_STEPS} value={patch.shift} defaultValue={DEFAULT_PATCH.shift} onChange={(shift) => onChange({ shift })} format={shiftLabel} />
          <Knob label="Swing" value={patch.swing} defaultValue={DEFAULT_PATCH.swing} onChange={(swing) => onChange({ swing })} format={percent} />
        </div>
      </section>

      <section className="group" aria-labelledby="g-key">
        <div className="group-head">
          <h2 id="g-key">Key</h2>
          <Menu label="Key" value={patch.root} options={ROOT_OPTIONS} onChange={(v) => onEdit(edit.setRoot, v)} />
        </div>
      </section>

      <section className="group group--last" aria-labelledby="g-master">
        <h2 id="g-master">Master</h2>
        <div className="knob-grid">
          {MASTER_KNOBS.map((k) => (
            <Knob key={k} size="s" label={LABELS[k]} value={patch[k]} defaultValue={DEFAULT_PATCH[k]} onChange={(v) => onChange({ [k]: v })} format={percent} />
          ))}
          <Knob size="s" label="Volume" value={volume} defaultValue={70} onChange={onVolume} format={percent} />
        </div>
      </section>
    </aside>
  );
}
