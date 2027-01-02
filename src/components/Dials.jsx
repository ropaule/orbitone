import { SHIFT_STEPS, shiftLabel } from '../music/shift';
import { DEFAULT_PATCH } from '../state/patch';
import { Knob } from './Knob';
import { FORMATS, percent } from './units';

const LABELS = { swing: 'Swing', drive: 'Drive', tone: 'Cutoff', chorus: 'Chorus', echo: 'Delay', reverb: 'Reverb' };
// On both sides of the disc: what shapes the rhythm and the tone, and the space around it.
const SIDES = { left: ['shift', 'swing', 'drive', 'tone'], right: ['chorus', 'echo', 'reverb', 'volume'] };

// Everything that affects the whole piece, as big knobs.
export function Dials({ side, patch, volume, onChange, onVolume }) {
  return (
    <section className={`dials dials--${side}`} aria-label={`Master, ${side}`}>
      {SIDES[side].map((k) => {
        if (k === 'shift') return <Knob key={k} label="Phase" size="l" steps={SHIFT_STEPS} value={patch.shift} defaultValue={DEFAULT_PATCH.shift} onChange={(shift) => onChange({ shift })} format={shiftLabel} />;
        if (k === 'volume') return <Knob key={k} size="l" label="Output" value={volume} defaultValue={70} onChange={onVolume} format={percent} />;
        return <Knob key={k} size="l" label={LABELS[k]} value={patch[k]} defaultValue={DEFAULT_PATCH[k]} onChange={(v) => onChange({ [k]: v })} format={FORMATS[k] ?? percent} />;
      })}
    </section>
  );
}
