import { BARS } from '../music/edit';
import './Ruler.css';

const name = (n) => `${n} ${n === 1 ? 'bar' : 'bars'}`;

// The bars above the notes. `marks` is how many of them stand side by side, 0 leaves out the numbers. A click goes to the next loop length.
export function Ruler({ kind, bars, onBars, marks }) {
  const next = BARS[kind][(BARS[kind].indexOf(bars) + 1) % BARS[kind].length];
  return (
    <button className="ruler" onClick={() => onBars(next)} aria-label={`Loop length: ${name(bars)}. Change to ${name(next)}`} title={`Click for ${name(next)}`}>
      <span className="ruler-corner">{name(bars)}</span>
      {Array.from({ length: marks || 1 }, (_, i) => <span key={i} className="ruler-bar">{marks > 0 && i + 1}</span>)}
    </button>
  );
}
