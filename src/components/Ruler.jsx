import { BARS } from '../music/edit';

const name = (n) => `${n} ${n === 1 ? 'bar' : 'bars'}`;

// The bars above the notes. `marks` is how many of them stand side by side, 0 leaves out the numbers. One bar shows its four beats. A click goes to the next loop length.
export function Ruler({ kind, bars, onBars, marks }) {
  const next = BARS[kind][(BARS[kind].indexOf(bars) + 1) % BARS[kind].length];
  const columns = marks === 1 ? 4 : marks;
  return (
    <button className="ruler" onClick={() => onBars(next)} aria-label={`Loop length: ${name(bars)}. Change to ${name(next)}`} title={`Click for ${name(next)}`}>
      <span className="ruler-corner">{name(bars)}</span>
      {Array.from({ length: columns || 1 }, (_, i) => <span key={i} className="ruler-bar">{columns > 0 && i + 1}</span>)}
    </button>
  );
}
