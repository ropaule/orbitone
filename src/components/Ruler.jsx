import { BARS } from '../music/edit';
import './Ruler.css';

const name = (n) => `${n} ${n === 1 ? 'bar' : 'bars'}`;

// The bars above the notes, without `marks` where they are not side by side. A click goes to the next loop length.
export function Ruler({ bars, onBars, marks = true }) {
  const next = BARS[(BARS.indexOf(bars) + 1) % BARS.length];
  return (
    <button className="ruler" onClick={() => onBars(next)} aria-label={`Loop length: ${name(bars)}. Change to ${name(next)}`} title={`Click for ${name(next)}`}>
      <span className="ruler-corner">{name(bars)}</span>
      {Array.from({ length: marks ? bars : 1 }, (_, i) => <span key={i} className="ruler-bar">{marks && i + 1}</span>)}
    </button>
  );
}
