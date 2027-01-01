// Everything a person can do to the notes, as pure functions from patch to patch.
//
// A note is { n, s, l }: MIDI pitch, start and length in sixteenths. Both instruments loop one bar.
// Each pitch of the synth is an orbit, innermost = lowest.
import { CUSTOM, MAX_VOICES, MIN_VOICES, buildPitches } from './harmony';

export const BAR_STEPS = 16;
export const RANGE = { synth: { min: 21, max: 109 }, bass: { min: 24, max: 59 } };
export const REPEATS = [1, 2, 4, 8]; // chord hits per bar

export const pitchesOf = (notes) => [...new Set(notes.map((x) => x.n))].sort((a, b) => a - b);
const inOrder = (notes) => [...notes].sort((a, b) => a.s - b.s || a.n - b.n);

// Bring a pitch back into range by whole octaves, so it keeps its name.
export function fold(n, { min, max }) {
  let m = n;
  while (m > max) m -= 12;
  while (m < min) m += 12;
  return m;
}

// Put a note down. Where one voice can't play two notes at once, the new one wins: it shortens a note
// it cuts into and replaces those it covers. The bass is one voice, the synth has one per pitch.
export function place(kind, notes, note) {
  const end = note.s + note.l;
  const out = [note];
  for (const x of notes) {
    const clash = (kind === 'bass' || x.n === note.n) && x.s < end && x.s + x.l > note.s;
    if (!clash) out.push(x);
    else if (x.s < note.s) out.push({ ...x, l: note.s - x.s });
  }
  return inOrder(out);
}

// Returns the same patch when there would be more pitches than orbits.
export function setNotes(patch, kind, notes) {
  if (kind === 'bass') return { ...patch, bass: { ...patch.bass, notes } };
  const pitches = pitchesOf(notes);
  if (pitches.length > MAX_VOICES) return patch;
  const same = pitches.join() === pitchesOf(patch.synth.notes).join();
  return {
    ...patch,
    harmony: same ? patch.harmony : CUSTOM,
    synth: { ...patch.synth, notes: inOrder(notes) },
    muted: patch.muted.filter((m) => pitches.includes(m)),
  };
}

export const hitsPerBar = (pitches, repeat) => {
  const gap = BAR_STEPS / repeat;
  const l = Math.ceil(gap * 0.75); // a little air between two hits
  return inOrder(pitches.flatMap((n) => Array.from({ length: repeat }, (_, i) => ({ n, s: i * gap, l }))));
};

export const setRepeat = (patch, repeat) => setNotes(patch, 'synth', hitsPerBar(pitchesOf(patch.synth.notes), repeat));

// The repeat the notes currently form, whatever their length, or undefined once they have a rhythm of their own.
export function repeatOf({ synth }) {
  const pitches = pitchesOf(synth.notes);
  const starts = (notes) => inOrder(notes).map(({ n, s }) => `${s}:${n}`).join();
  return pitches.length ? REPEATS.find((r) => starts(hitsPerBar(pitches, r)) === starts(synth.notes)) : undefined;
}

// Swap the pitches and keep every orbit's rhythm. Extra orbits copy the rhythm of the outermost one.
function withPitches(patch, next, extra) {
  const old = pitchesOf(patch.synth.notes);
  const rhythm = (i) => (old.length
    ? patch.synth.notes.filter((x) => x.n === old[Math.min(i, old.length - 1)])
    : hitsPerBar([0], 4));
  const notes = next.flatMap((n, i) => rhythm(i).map((x) => ({ ...x, n })));
  const muted = patch.muted.map((m) => next[old.indexOf(m)]).filter((m) => m !== undefined);
  return { ...patch, ...extra, muted, synth: { ...patch.synth, notes: inOrder(notes) } };
}

function movePitches(patch, by, extra) {
  const move = (n) => fold(n + by, RANGE.synth);
  const notes = patch.synth.notes.reduce((all, x) => place('synth', all, { ...x, n: move(x.n) }), []);
  return { ...patch, ...extra, muted: [...new Set(patch.muted.map(move))], synth: { ...patch.synth, notes } };
}

// The bassline follows the key, but not the octave: it should stay a bass.
export function setRoot(patch, root) {
  const by = root - patch.root;
  const notes = patch.bass.notes.map((x) => ({ ...x, n: fold(x.n + by, RANGE.bass) }));
  return { ...movePitches(patch, by, { root }), bass: { ...patch.bass, notes } };
}

export const setOctave = (patch, octave) => movePitches(patch, 12 * (octave - patch.octave), { octave });

export const setHarmony = (patch, harmony) =>
  withPitches(patch, buildPitches({ ...patch, harmony }, pitchesOf(patch.synth.notes).length || 4), { harmony });

export function setVoices(patch, count) {
  if (count < MIN_VOICES || count > MAX_VOICES) return patch;
  const old = pitchesOf(patch.synth.notes);
  if (patch.harmony !== CUSTOM) return withPitches(patch, buildPitches(patch, count));
  if (count < old.length) return withPitches(patch, old.slice(0, count));
  if (!old.length) return withPitches(patch, [12 * (patch.octave + 1) + patch.root]);
  const { min, max } = RANGE.synth;
  const above = [5, 4, 3, 2, 1].map((d) => old.at(-1) + d).find((n) => n <= max);
  return above === undefined || above < min ? patch : withPitches(patch, [...old, above]);
}

export const toggleMute = (patch, n) => ({
  ...patch, muted: patch.muted.includes(n) ? patch.muted.filter((m) => m !== n) : [...patch.muted, n].sort((a, b) => a - b),
});
