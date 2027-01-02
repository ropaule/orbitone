export const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const MAX_VOICES = 12;
export const CUSTOM = 'custom';

const scale = (...steps) =>
  Array.from({ length: MAX_VOICES }, (_, i) => steps[i % steps.length] + 12 * Math.floor(i / steps.length));

// Semitones above the root, innermost orbit first.
export const HARMONIES = {
  maj9: { label: 'Major 9', offsets: [-1, 0, 7, 11, 12, 16, 19, 23, 26, 28, 31, 35] },
  min9: { label: 'Minor 9', offsets: [0, 7, 10, 14, 15, 19, 22, 26, 27, 31, 34, 38] },
  sus: { label: 'Suspended', offsets: [0, 5, 7, 12, 14, 17, 19, 24, 26, 29, 31, 36] },
  pentMajor: { label: 'Major pent.', offsets: scale(0, 2, 4, 7, 9) },
  pentMinor: { label: 'Minor pent.', offsets: scale(0, 3, 5, 7, 10) },
  lydian: { label: 'Lydian', offsets: scale(0, 2, 4, 6, 7, 9, 11) },
  whole: { label: 'Whole tone', offsets: scale(0, 2, 4, 6, 8, 10) },
};

// Notes are MIDI numbers everywhere except where they are shown or played.
export const midiToNote = (m) => `${ROOTS[m % 12]}${Math.floor(m / 12) - 1}`;
export const isBlackKey = (m) => [1, 3, 6, 8, 10].includes(m % 12);

// `octave` is that of the root, as in C3.
export function buildPitches({ root, octave, harmony }, voices) {
  const base = 12 * (octave + 1) + root;
  return HARMONIES[harmony].offsets.slice(0, voices).map((o) => base + o);
}

const NAMES = {
  '0.4.7': 'Major', '0.3.7': 'Minor', '0.3.6': 'Diminished', '0.4.8': 'Augmented', '0.7': '5',
  '0.5.7': 'Sus 4', '0.2.7': 'Sus 2',
  '0.4.7.11': 'Major 7', '0.3.7.10': 'Minor 7', '0.4.7.10': '7', '0.3.7.11': 'Minor Major 7',
  '0.3.6.9': 'Diminished 7', '0.3.6.10': 'Half-diminished', '0.4.7.9': '6', '0.3.7.9': 'Minor 6', '0.5.7.10': '7 Sus 4',
  '0.2.4.7': 'Add 9', '0.2.3.7': 'Minor Add 9',
  '0.2.4.7.11': 'Major 9', '0.2.3.7.10': 'Minor 9', '0.2.4.7.10': '9', '0.2.4.7.9': '6/9',
};

// What a set of pitches is called, or null. Lower notes are tried as the root first.
export function nameChord(pitches) {
  const classes = [...new Set(pitches.map((n) => n % 12))];
  for (const root of classes) {
    const name = NAMES[classes.map((c) => (c - root + 12) % 12).sort((a, b) => a - b).join('.')];
    if (name) return `${ROOTS[root]} ${name}${root === classes[0] ? '' : ` / ${ROOTS[classes[0]]}`}`;
  }
  return null;
}
