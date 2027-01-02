// Everything a person can do to the notes, as pure functions from patch to patch.
//
// A note is { n, s, l }: MIDI pitch, start and length in sixteenths. Each instrument loops its own
// number of bars.
// Each pitch of the synth is an orbit, innermost = lowest.
import { CUSTOM, HARMONIES, MAX_VOICES, buildPitches } from './harmony';

export const BAR_STEPS = 16;
export const BARS = { synth: [1, 2, 4, 8], bass: [1, 2, 4, 8], drums: [1, 2, 4] };
export const DRUMS = ['Kick', 'Snare', 'Clap', 'Hat', 'Open hat']; // the pitch of a drum note is its row

export const RANGE = { min: 21, max: 109 };
const FULL_CHORD = 8; // notes a chord gets when there is none yet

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

const placeAll = (kind, notes, added) => inOrder(added).reduce((all, x) => place(kind, all, x), notes);
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// --- Several notes at once. `picked` are some of `notes`; the result is { notes, picked } after the edit. ---

// The group keeps its shape, so it stops as a whole at the edge.
export function moveGroup(kind, notes, picked, dn, ds, steps, { copy = false } = {}) {
  const low = Math.min(...picked.map((x) => x.n));
  const high = Math.max(...picked.map((x) => x.n));
  const by = { n: clamp(dn, RANGE.min - low, RANGE.max - high), s: clamp(ds, -Math.min(...picked.map((x) => x.s)), steps - Math.max(...picked.map((x) => x.s + x.l))) };
  const moved = picked.map((x) => ({ ...x, n: x.n + by.n, s: x.s + by.s }));
  return { notes: placeAll(kind, copy ? notes : notes.filter((x) => !picked.includes(x)), moved), picked: moved };
}

export function stretchGroup(kind, notes, picked, dl, steps) {
  const next = picked.map((x) => ({ ...x, l: clamp(x.l + dl, 1, steps - x.s) }));
  return { notes: placeAll(kind, notes.filter((x) => !picked.includes(x)), next), picked: next };
}

// Put copies down so that the first one starts at `at`. What lies behind the end of the loop is left out.
export function paste(kind, notes, copied, at, steps) {
  const first = Math.min(...copied.map((x) => x.s));
  const added = fit(copied.map((x) => ({ ...x, s: x.s - first + at })), steps);
  return { notes: placeAll(kind, notes, added), picked: added };
}

const fit = (notes, steps) => notes.filter((x) => x.s < steps).map((x) => (x.s + x.l > steps ? { ...x, l: steps - x.s } : x));

// The loop at the greatest length it has had: { bars, root, notes }. `earlier` is the last result, if any.
// Keeps the bars that a shorter loop hides.
export function longest({ root, ...patch }, kind, earlier) {
  const { bars, notes } = patch[kind];
  if (!earlier || earlier.bars <= bars) return { bars, root, notes };
  const end = bars * BAR_STEPS;
  const before = earlier.notes.map((x) => ({ ...x, n: kind === 'drums' ? x.n : fold(x.n + root - earlier.root, RANGE) }));
  // A note that was cut at the end of the short loop gets its length back.
  const whole = (x) => (x.s + x.l === end && before.find((y) => y.n === x.n && y.s === x.s && y.l > x.l)) || x;
  return { bars: earlier.bars, root, notes: placeAll(kind, before.filter((x) => x.s >= end), notes.map(whole)) };
}

// A shorter loop plays the beginning of what was there. A longer one brings back what `all` (see `longest`)
// still knows, and repeats it from there on.
export function setBars(patch, kind, bars, all = longest(patch, kind)) {
  const build = ({ notes, bars: known }) => {
    const copies = Array.from({ length: Math.ceil(bars / known) }, (_, i) => notes.map((x) => ({ ...x, s: x.s + i * known * BAR_STEPS })));
    const base = { ...patch, [kind]: { ...patch[kind], bars } };
    const next = setNotes(base, kind, inOrder(fit(copies.flat(), bars * BAR_STEPS)));
    return next === base ? null : next;
  };
  return build(all) ?? build(longest(patch, kind)) ?? patch; // too many orbits together with the old bars
}

// Returns the same patch when there would be more pitches than orbits.
export function setNotes(patch, kind, notes) {
  if (kind !== 'synth') return { ...patch, [kind]: { ...patch[kind], notes: inOrder(notes) } };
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

// The bassline follows the key.
export function setRoot(patch, root) {
  const move = (n) => fold(n + root - patch.root, RANGE);
  const moved = (kind) => patch[kind].notes.reduce((all, x) => place(kind, all, { ...x, n: move(x.n) }), []);
  return {
    ...patch, root,
    muted: [...new Set(patch.muted.map(move))].sort((a, b) => a - b),
    synth: { ...patch.synth, notes: moved('synth') },
    bass: { ...patch.bass, notes: moved('bass') },
  };
}

// The new chord has as many notes as the old one and starts in the octave nearest to it.
export function setHarmony(patch, harmony) {
  const old = pitchesOf(patch.synth.notes);
  const count = old.length < 3 ? FULL_CHORD : old.length;
  const offset = patch.root + HARMONIES[harmony].offsets[0];
  const octave = clamp(Math.round(((old[0] ?? 48) - offset) / 12) - 1, 1, 4);
  return withPitches(patch, buildPitches({ root: patch.root, octave, harmony }, count), { harmony });
}

export const setHit = (patch, n, s, on) =>
  setNotes(patch, 'drums', [...patch.drums.notes.filter((x) => x.n !== n || x.s !== s), ...(on ? [{ n, s, l: 1 }] : [])]);

export const toggleMute = (patch, n) => ({
  ...patch, muted: patch.muted.includes(n) ? patch.muted.filter((m) => m !== n) : [...patch.muted, n].sort((a, b) => a - b),
});

// --- Drum tracks. `muted` and `solo` are rows of DRUMS; while anything is solo, only that is heard. ---

export const drumHeard = ({ muted, solo }, row) => (solo.length ? solo.includes(row) : !muted.includes(row));

// key: 'muted' or 'solo'
export const toggleTrack = (patch, key, row) => {
  const list = patch.drums[key];
  return { ...patch, drums: { ...patch.drums, [key]: list.includes(row) ? list.filter((r) => r !== row) : [...list, row].sort((a, b) => a - b) } };
};

export const setTrackLevel = (patch, row, level) =>
  ({ ...patch, drums: { ...patch.drums, levels: patch.drums.levels.map((v, r) => (r === row ? level : v)) } });
