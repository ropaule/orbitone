export const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const MIN_VOICES = 1;
export const MAX_VOICES = 12;
export const CUSTOM = 'custom';

const scale = (...steps) =>
  Array.from({ length: MAX_VOICES }, (_, i) => steps[i % steps.length] + 12 * Math.floor(i / steps.length));

// Semitones above the root, innermost orbit first.
export const HARMONIES = {
  maj9: { label: 'Major 9, spread', offsets: [-1, 0, 7, 11, 12, 16, 19, 23, 26, 28, 31, 35] },
  min9: { label: 'Minor 9, spread', offsets: [0, 7, 10, 14, 15, 19, 22, 26, 27, 31, 34, 38] },
  sus: { label: 'Suspended', offsets: [0, 5, 7, 12, 14, 17, 19, 24, 26, 29, 31, 36] },
  pentMajor: { label: 'Pentatonic major', offsets: scale(0, 2, 4, 7, 9) },
  pentMinor: { label: 'Pentatonic minor', offsets: scale(0, 3, 5, 7, 10) },
  lydian: { label: 'Lydian', offsets: scale(0, 2, 4, 6, 7, 9, 11) },
  whole: { label: 'Whole tone', offsets: scale(0, 2, 4, 6, 8, 10) },
};

// Notes are MIDI numbers everywhere except where they are shown or played.
export const midiToNote = (m) => `${ROOTS[m % 12]}${Math.floor(m / 12) - 1}`;
export const isBlackKey = (m) => [1, 3, 6, 8, 10].includes(m % 12);

export function buildNotes({ root, octave, harmony }, voices) {
  const base = 12 * (octave + 1) + root;
  return HARMONIES[harmony].offsets.slice(0, voices).map((o) => base + o);
}
