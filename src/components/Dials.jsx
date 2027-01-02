import { SHIFT_STEPS, shiftLabel } from '../music/shift';
import { DEFAULT_PATCH, MASTER_KNOBS } from '../state/patch';
import { Knob } from './Knob';

const LABELS = { drive: 'Drive', tone: 'Tone', chorus: 'Chorus', echo: 'Echo', reverb: 'Reverb' };
const percent = (v) => `${v}%`;

// Everything that affects the whole piece, as big knobs beside the orbits.
export function Dials({ patch, volume, onChange, onVolume }) {
  const dial = (k, label) => (
    <Knob key={k} size="l" label={label} value={patch[k]} defaultValue={DEFAULT_PATCH[k]} onChange={(v) => onChange({ [k]: v })} format={percent} />
  );
  return (
    <section className="dials" aria-label="General">
      <Knob label="Shift" size="l" steps={SHIFT_STEPS} value={patch.shift} defaultValue={DEFAULT_PATCH.shift} onChange={(shift) => onChange({ shift })} format={shiftLabel} />
      {dial('swing', 'Swing')}
      {MASTER_KNOBS.map((k) => dial(k, LABELS[k]))}
      <Knob size="l" label="Volume" value={volume} defaultValue={70} onChange={onVolume} format={percent} />
    </section>
  );
}
