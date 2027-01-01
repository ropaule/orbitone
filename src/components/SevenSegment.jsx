// Digits of a seven-segment display. Unlit segments stay faintly visible, as on the real thing.
const SEGMENTS = {
  a: 'M4 2h10l-2 2.4H6z',
  b: 'M15.2 3.2v10.6l-1.2 1-1.4-1.3V5.4z',
  c: 'M15.2 28.8V18.2l-1.2-1-1.4 1.3v8.1z',
  d: 'M4 30h10l-2-2.4H6z',
  e: 'M2.8 28.8V18.2l1.2-1 1.4 1.3v8.1z',
  f: 'M2.8 3.2v10.6l1.2 1 1.4-1.3V5.4z',
  g: 'M4.8 16l1.5-1.3h5.4l1.5 1.3-1.5 1.3H6.3z',
};
const LIT = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', ' ': '',
};

export function SevenSegment({ value, digits = 3 }) {
  return (
    <svg className="segments" viewBox={`0 0 ${digits * 18} 32`} aria-hidden="true">
      {[...String(value).padStart(digits)].map((char, i) => (
        <g key={i} transform={`translate(${i * 18} 0)`}>
          {Object.entries(SEGMENTS).map(([id, d]) => <path key={id} d={d} className={LIT[char].includes(id) ? 'lit' : undefined} />)}
        </g>
      ))}
    </svg>
  );
}
