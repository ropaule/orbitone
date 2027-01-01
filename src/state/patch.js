import { HARMONIES, MAX_VOICES, MIN_VOICES, ROOTS } from '../music/harmony';
import { SHIFT_STEPS } from '../music/shift';

export const SOUND_IDS = ['bell', 'mallet', 'pluck', 'breath'];
export const BPM = { min: 20, max: 400 };
export const OCTAVE = { min: 1, max: 5 };

const first = { bpm: 120, shift: 256, root: 0, octave: 3, harmony: 'maj9', voices: 10, sound: 'bell', echo: 20, space: 25, muted: [] };

export const PRESETS = [
  { name: 'First orbit', patch: first },
  { name: 'Slow tide', patch: { ...first, bpm: 32, shift: 64, root: 9, octave: 2, harmony: 'min9', voices: 9, sound: 'breath', echo: 35, space: 60 } },
  { name: 'Glass rain', patch: { ...first, bpm: 96, shift: 32, root: 2, octave: 4, harmony: 'pentMajor', voices: 12, sound: 'pluck', echo: 40, space: 45 } },
  { name: 'Clockwork', patch: { ...first, bpm: 150, shift: 8, root: 7, octave: 3, harmony: 'sus', voices: 6, sound: 'mallet', echo: 15, space: 15 } },
  { name: 'Long fuse', patch: { ...first, bpm: 176, shift: 1024, root: 4, octave: 3, harmony: 'pentMinor', voices: 12, sound: 'mallet', echo: 10, space: 30 } },
];

export const DEFAULT_PATCH = first;

const int = (v, min, max, fallback) => {
  const n = v === null || v === undefined || v === '' ? NaN : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

// Links and saved settings can be old or edited by hand, so nothing from them is trusted.
export function sanitize(raw = {}) {
  const d = DEFAULT_PATCH;
  const voices = int(raw.voices, MIN_VOICES, MAX_VOICES, d.voices);
  const muted = Array.isArray(raw.muted) ? raw.muted.map(Number) : [];
  return {
    bpm: int(raw.bpm, BPM.min, BPM.max, d.bpm),
    shift: SHIFT_STEPS.includes(Number(raw.shift ?? NaN)) ? Number(raw.shift) : d.shift,
    root: int(raw.root, 0, ROOTS.length - 1, d.root),
    octave: int(raw.octave, OCTAVE.min, OCTAVE.max, d.octave),
    harmony: Object.hasOwn(HARMONIES, raw.harmony ?? '') ? raw.harmony : d.harmony,
    voices,
    sound: SOUND_IDS.includes(raw.sound) ? raw.sound : d.sound,
    echo: int(raw.echo, 0, 100, d.echo),
    space: int(raw.space, 0, 100, d.space),
    muted: [...new Set(muted)].filter((i) => Number.isInteger(i) && i >= 0 && i < voices).sort((a, b) => a - b),
  };
}

export function toHash(patch) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(patch)) {
    if (k !== 'muted') q.set(k, v);
    else if (v.length) q.set(k, v.join('.'));
  }
  return `#${q}`;
}

export function fromHash(hash) {
  const q = Object.fromEntries(new URLSearchParams(hash.replace(/^#/, '')));
  if (!('bpm' in q) && !('shift' in q)) return null; // some other kind of hash
  return sanitize({ ...q, muted: q.muted ? q.muted.split('.') : [] });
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
