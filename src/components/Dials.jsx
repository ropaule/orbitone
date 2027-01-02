import { SHIFT_STEPS, shiftLabel } from '../music/shift';
import { DEFAULT_PATCH } from '../state/patch';
import { Knob } from './Knob';
import { FORMATS, percent } from './units';

const LABELS = { swing: 'Swing', width: 'Width', lowcut: 'Low Cut', tone: 'High Cut', drive: 'Drive', chorus: 'Chorus', echo: 'Delay', reverb: 'Reverb' };
const SIDES = { left: ['swing', 'width', 'lowcut', 'tone'], right: ['drive', 'chorus', 'echo', 'reverb'] };

// Everything that affects the whole piece, on both sides of the disc. The two that matter most are bigger:
// Phase above the general controls, Output above the effects.
export function Dials({ side, patch, volume, onChange, onVolume }) {
  return (
    <section className={`dials dials--${side}`} aria-label={side === 'left' ? 'Master' : 'Master effects'}>
      {side === 'left'
        ? <Knob label="Phase" size="xl" steps={SHIFT_STEPS} value={patch.shift} defaultValue={DEFAULT_PATCH.shift} onChange={(shift) => onChange({ shift })} format={shiftLabel} />
        : <Knob label="Output" size="xl" value={volume} defaultValue={70} onChange={onVolume} format={percent} />}
      {SIDES[side].map((k) => (
        <Knob key={k} size="l" label={LABELS[k]} value={patch[k]} defaultValue={DEFAULT_PATCH[k]} onChange={(v) => onChange({ [k]: v })} format={FORMATS[k] ?? percent} />
      ))}
    </section>
  );
}
