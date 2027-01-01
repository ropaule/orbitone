// Everything a person can do to the notes, as pure functions from patch to patch.
import { CUSTOM, MAX_VOICES, MIN_VOICES, buildNotes } from './harmony';

export const NOTE_RANGE = { min: 21, max: 109 };
export const BASS_RANGE = { min: 24, max: 59 };
export const BASS_STEPS = 16;

// Bring a note back into range by whole octaves, so it keeps its name.
export function fold(n, { min, max }) {
  let m = n;
  while (m > max) m -= 12;
  while (m < min) m += 12;
  return m;
}

const tidy = (notes) => [...new Set(notes)].sort((a, b) => a - b);

function withNotes(patch, notes, extra) {
  const next = tidy(notes);
  return { ...patch, ...extra, notes: next, muted: patch.muted.filter((m) => next.includes(m)) };
}

function transpose(patch, by, extra) {
  const move = (n) => fold(n + by, NOTE_RANGE);
  return { ...patch, ...extra, notes: tidy(patch.notes.map(move)), muted: tidy(patch.muted.map(move)) };
}

// The bassline follows the key, but not the octave: it should stay a bass.
export function setRoot(patch, root) {
  const by = root - patch.root;
  return {
    ...transpose(patch, by, { root }),
    bass: patch.bass.map((n) => (n === null ? null : fold(n + by, BASS_RANGE))),
  };
}

export const setOctave = (patch, octave) => transpose(patch, 12 * (octave - patch.octave), { octave });

export const setHarmony = (patch, harmony) =>
  withNotes(patch, buildNotes({ ...patch, harmony }, patch.notes.length), { harmony });

export function setVoices(patch, count) {
  if (count < MIN_VOICES || count > MAX_VOICES) return patch;
  if (patch.harmony !== CUSTOM) return withNotes(patch, buildNotes(patch, count));
  if (count < patch.notes.length) return withNotes(patch, patch.notes.slice(0, count));
  const top = patch.notes.at(-1);
  const bottom = patch.notes[0];
  const free = [5, 4, 3, 2, 1].map((d) => top + d).concat([5, 4, 3, 2, 1].map((d) => bottom - d))
    .find((n) => n <= NOTE_RANGE.max && n >= NOTE_RANGE.min);
  return free === undefined ? patch : withNotes(patch, [...patch.notes, free]);
}

// Returns the same patch when the change isn't possible: the last note stays, the thirteenth doesn't fit.
export function toggleNote(patch, note) {
  const has = patch.notes.includes(note);
  if (has ? patch.notes.length <= MIN_VOICES : patch.notes.length >= MAX_VOICES) return patch;
  return withNotes(patch, has ? patch.notes.filter((n) => n !== note) : [...patch.notes, note], { harmony: CUSTOM });
}

export function moveNote(patch, from, to) {
  if (!patch.notes.includes(from) || patch.notes.includes(to) || to < NOTE_RANGE.min || to > NOTE_RANGE.max) return patch;
  return {
    ...patch,
    harmony: CUSTOM,
    notes: tidy(patch.notes.map((n) => (n === from ? to : n))),
    muted: tidy(patch.muted.map((n) => (n === from ? to : n))),
  };
}

export const toggleMute = (patch, note) => ({
  ...patch, muted: patch.muted.includes(note) ? patch.muted.filter((n) => n !== note) : tidy([...patch.muted, note]),
});

export const setStep = (patch, step, note) => ({ ...patch, bass: patch.bass.map((n, i) => (i === step ? note : n)) });

export function moveStep(patch, from, to) {
  if (to.note < BASS_RANGE.min || to.note > BASS_RANGE.max) return patch;
  if (to.step !== from.step && patch.bass[to.step] !== null) return patch;
  return setStep(setStep(patch, from.step, null), to.step, to.note);
}
