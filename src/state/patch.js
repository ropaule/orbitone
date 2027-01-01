import { CUSTOM, HARMONIES, MAX_VOICES, ROOTS, buildNotes } from '../music/harmony';
import { BASS_RANGE, BASS_STEPS, NOTE_RANGE } from '../music/edit';
import { SHIFT_STEPS } from '../music/shift';

export const SOUND_IDS = ['bell', 'mallet', 'pluck', 'breath'];
export const BPM = { min: 20, max: 400 };
export const OCTAVE = { min: 1, max: 4 };
export const BASS_RATES = [2, 4]; // steps per beat

const _ = null;

// Presets name a chord; the notes are worked out once here and are then free to edit.
const preset = (name, { voices, ...settings }) => {
  const patch = {
    bpm: 120, shift: 256, root: 0, octave: 3, harmony: 'maj9', sound: 'bell', echo: 20, space: 25, muted: [],
    bassOn: true, bassRate: 2, bassLevel: 60, bassTone: 45,
    ...settings,
  };
  return { name, patch: { ...patch, notes: buildNotes(patch, voices) } };
};

export const PRESETS = [
  preset('First orbit', {
    voices: 10, bass: [36, _, _, _, 36, _, 43, _, 33, _, _, _, 33, _, 40, _],
  }),
  preset('Slow tide', {
    voices: 9, bpm: 32, shift: 64, root: 9, octave: 2, harmony: 'min9', sound: 'breath', echo: 35, space: 60,
    bassTone: 25, bassLevel: 70, bass: [33, _, _, _, _, _, _, 40, 29, _, _, _, _, _, 31, _],
  }),
  preset('Glass rain', {
    voices: 12, bpm: 96, shift: 32, root: 2, octave: 4, harmony: 'pentMajor', sound: 'pluck', echo: 40, space: 45,
    bassOn: false, bass: [38, _, _, 45, _, _, 38, _, 35, _, _, 42, _, _, 35, _],
  }),
  preset('Clockwork', {
    voices: 6, bpm: 150, shift: 8, root: 7, harmony: 'sus', sound: 'mallet', echo: 15, space: 15,
    bassRate: 4, bassTone: 55, bass: [31, _, 31, _, _, 31, _, 43, 31, _, _, 38, _, 36, _, 38],
  }),
  preset('Long fuse', {
    voices: 12, bpm: 176, shift: 1024, root: 4, harmony: 'pentMinor', sound: 'mallet', echo: 10, space: 30,
    bass: [28, _, 28, 40, _, 28, _, 35, 28, _, 28, 38, _, 28, 33, 35],
  }),
];

export const DEFAULT_PATCH = PRESETS[0].patch;

const int = (v, min, max, fallback) => {
  const n = v === null || v === undefined || v === '' ? NaN : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const within = ({ min, max }) => (n) => Number.isInteger(n) && n >= min && n <= max;
const noteList = (v) => (Array.isArray(v)
  ? [...new Set(v.map(Number))].filter(within(NOTE_RANGE)).sort((a, b) => a - b) : []);

// Links and saved settings can be old or edited by hand, so nothing from them is trusted.
export function sanitize(raw = {}) {
  const d = DEFAULT_PATCH;
  const notes = noteList(raw.notes).slice(0, MAX_VOICES);
  const usable = notes.length > 0;
  const bass = Array.isArray(raw.bass) ? raw.bass : d.bass;
  return {
    bpm: int(raw.bpm, BPM.min, BPM.max, d.bpm),
    shift: oneOf(Number(raw.shift ?? NaN), SHIFT_STEPS, d.shift),
    root: usable ? int(raw.root, 0, ROOTS.length - 1, d.root) : d.root,
    octave: usable ? int(raw.octave, OCTAVE.min, OCTAVE.max, d.octave) : d.octave,
    harmony: usable ? oneOf(raw.harmony, Object.keys(HARMONIES), CUSTOM) : d.harmony,
    notes: usable ? notes : d.notes,
    muted: noteList(raw.muted).filter((n) => notes.includes(n)),
    sound: oneOf(raw.sound, SOUND_IDS, d.sound),
    echo: int(raw.echo, 0, 100, d.echo),
    space: int(raw.space, 0, 100, d.space),
    bassOn: raw.bassOn === undefined ? d.bassOn : Boolean(Number(raw.bassOn)),
    bass: Array.from({ length: BASS_STEPS }, (_x, i) => {
      const n = bass[i] === null || bass[i] === '' ? NaN : Number(bass[i]);
      return within(BASS_RANGE)(n) ? n : null;
    }),
    bassRate: oneOf(Number(raw.bassRate), BASS_RATES, d.bassRate),
    bassLevel: int(raw.bassLevel, 0, 100, d.bassLevel),
    bassTone: int(raw.bassTone, 0, 100, d.bassTone),
  };
}

const LISTS = ['notes', 'muted', 'bass'];

export function toHash(patch) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sanitize(patch))) {
    if (LISTS.includes(k)) q.set(k, v.join('.')); // an empty bass step is an empty place
    else q.set(k, typeof v === 'boolean' ? Number(v) : v);
  }
  return `#${q}`;
}

export function fromHash(hash) {
  const q = Object.fromEntries(new URLSearchParams(hash.replace(/^#/, '')));
  if (!('bpm' in q) && !('notes' in q)) return null; // some other kind of hash
  for (const k of LISTS) if (k in q) q[k] = q[k] === '' ? [] : q[k].split('.');
  return sanitize(q);
}

export const samePatch = (a, b) => toHash(a) === toHash(b);

const KEY = 'orbitone';

export function load() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* blocked or damaged storage */ }
  return {
    patch: fromHash(window.location.hash) ?? sanitize(saved.patch),
    volume: int(saved.volume, 0, 100, 70),
  };
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: just don't remember */ }
}
