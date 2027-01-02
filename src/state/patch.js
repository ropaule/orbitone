import { CUSTOM, HARMONIES, MAX_VOICES, ROOTS, buildPitches } from '../music/harmony';
import { BARS, BAR_STEPS, DRUMS, RANGE, hitsPerBar, pitchesOf, place } from '../music/edit';
import { THEMES, VISUALS } from '../themes';
import { SHIFT_STEPS } from '../music/shift';

export const SOUND_IDS = {
  synth: ['bell', 'mallet', 'pluck', 'breath'],
  bass: ['saw', 'sub', 'square', 'finger'],
  drums: ['analog', 'noise', 'tight'],
};
export const KNOBS = ['level', 'tone', 'release', 'echo', 'space'];
// Effects that can be added to an instrument. `fx` lists those in use, in the order they were added.
export const FX = ['drive', 'crush', 'chorus', 'lowcut'];
const NO_FX = { fx: [], ...Object.fromEntries(FX.map((k) => [k, 0])) };
const MASTER_KNOBS = ['width', 'lowcut', 'drive', 'tone', 'chorus', 'echo', 'reverb'];
export const TRACK_LEVEL = 80; // the kit as designed
export const BPM = { min: 20, max: 400 };

// One string per drum, one character per sixteenth.
const beatNotes = (rows) => rows
  .flatMap((row, n) => [...row].flatMap((c, s) => (c === 'x' ? [{ n, s, l: 1 }] : [])))
  .sort((a, b) => a.s - b.s || a.n - b.n);

const TRACKS = { levels: DRUMS.map(() => TRACK_LEVEL), muted: [], solo: [] };

// Presets name a chord and how often it repeats; the notes are worked out once here and are then free to edit.
const preset = (name, { voices, octave = 3, repeat = 4, synth, bass, line, drums, beat = [], ...settings }) => {
  const patch = { bpm: 120, shift: 256, swing: 0, width: 0, lowcut: 0, drive: 0, tone: 100, chorus: 0, echo: 0, reverb: 0, root: 0, harmony: 'maj9', ...settings };
  return {
    name,
    patch: {
      ...patch,
      muted: [],
      synth: {
        bars: 1, sound: 'bell', level: 70, tone: 100, release: 70, echo: 20, space: 25, ...NO_FX, ...synth,
        notes: hitsPerBar(buildPitches({ ...patch, octave }, voices), repeat),
      },
      bass: {
        bars: 1, sound: 'saw', level: 70, tone: 80, release: 35, echo: 0, space: 5, ...NO_FX, ...bass,
        notes: line.map(([n, s, l]) => ({ n, s, l })),
      },
      drums: {
        bars: 1, sound: 'analog', level: 70, tone: 100, release: 50, echo: 0, space: 10, ...NO_FX, ...drums, ...TRACKS,
        notes: beatNotes(beat),
      },
    },
  };
};

export const PRESETS = [
  preset('First orbit', { voices: 10, line: [[36, 0, 6], [36, 6, 2], [43, 10, 2], [33, 12, 4]] }),
  preset('Slow tide', {
    voices: 9, repeat: 2, bpm: 54, shift: 64, root: 9, octave: 2, harmony: 'min9',
    synth: { sound: 'breath', release: 85, echo: 35, space: 60 },
    bass: { sound: 'sub', release: 60, space: 20 },
    line: [[33, 0, 7], [40, 7, 1], [29, 8, 6], [31, 14, 2]],
  }),
  preset('Glass rain', {
    voices: 12, bpm: 96, shift: 32, root: 2, octave: 4, harmony: 'pentMajor',
    synth: { sound: 'pluck', release: 60, echo: 40, space: 45 },
    bass: { sound: 'finger', space: 15 },
    line: [[38, 0, 3], [45, 3, 3], [38, 6, 2], [35, 8, 3], [42, 11, 3], [35, 14, 2]],
  }),
  preset('Clockwork', {
    voices: 6, bpm: 128, shift: 8, root: 7, harmony: 'sus',
    synth: { sound: 'mallet', release: 50, echo: 15, space: 15 },
    bass: { sound: 'square', release: 15 },
    line: [[31, 0, 1], [31, 2, 1], [31, 5, 1], [43, 7, 1], [31, 8, 2], [38, 11, 1], [36, 13, 1], [38, 15, 1]],
    drums: { sound: 'tight' },
    beat: ['x.....x...x.....', '....x.......x...', '', 'x.xxx.x.x.xxx.x.'],
  }),
  preset('Long fuse', {
    voices: 12, bpm: 140, shift: 1024, root: 4, harmony: 'pentMinor',
    synth: { sound: 'mallet', echo: 10, space: 30 },
    line: [[28, 0, 2], [28, 3, 1], [40, 4, 2], [28, 7, 1], [35, 8, 3], [33, 12, 2], [35, 14, 2]],
    beat: ['x...x...x...x...', '', '....x.......x...', '..x...x...x...x.'],
  }),
];

export const DEFAULT_PATCH = PRESETS[0].patch;

const int = (v, min, max, fallback) => {
  const n = v === null || v === undefined || v === '' ? NaN : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);

function cleanNotes(kind, raw, bars) {
  const { min, max } = kind === 'drums' ? { min: 0, max: DRUMS.length - 1 } : RANGE;
  const notes = raw
    .map((x) => ({ n: Number(x?.n), s: Number(x?.s), l: Number(x?.l) }))
    .filter(({ n, s, l }) => [n, s, l].every(Number.isInteger) && n >= min && n <= max && s >= 0 && l >= 1 && s + l <= bars * BAR_STEPS)
    .reduce((all, x) => place(kind, all, x), []);
  const allowed = pitchesOf(notes).slice(0, MAX_VOICES);
  return kind === 'synth' ? notes.filter((x) => allowed.includes(x.n)) : notes;
}

const rows = (v) => (Array.isArray(v) ? DRUMS.map((_, row) => row).filter((row) => v.some((x) => x !== '' && Number(x) === row)) : []);

const instrument = (kind, raw = {}) => {
  const d = DEFAULT_PATCH[kind];
  const own = Array.isArray(raw?.notes); // the loop length belongs to the notes
  const fx = Array.isArray(raw?.fx) ? FX.filter((k) => raw.fx.includes(k)).sort((a, b) => raw.fx.indexOf(a) - raw.fx.indexOf(b)) : [];
  const bars = own ? oneOf(Math.min(Number(raw.bars), BARS[kind].at(-1)), BARS[kind], 1) : d.bars;
  return {
    bars,
    sound: oneOf(raw?.sound, SOUND_IDS[kind], d.sound),
    ...Object.fromEntries(KNOBS.map((k) => [k, int(raw?.[k], 0, 100, d[k])])),
    fx,
    ...Object.fromEntries(FX.map((k) => [k, fx.includes(k) ? int(raw[k], 0, 100, 0) : 0])),
    ...(kind === 'drums' && {
      levels: d.levels.map((v, row) => int(raw?.levels?.[row], 0, 100, v)),
      muted: rows(raw?.muted),
      solo: rows(raw?.solo),
    }),
    notes: own ? cleanNotes(kind, raw.notes, bars) : d.notes,
  };
};

// Links and saved settings can be old or edited by hand, so nothing from them is trusted.
export function sanitize(raw = {}) {
  const d = DEFAULT_PATCH;
  const own = Array.isArray(raw.synth?.notes); // without notes of its own, the default chord and its name go together
  const synth = instrument('synth', raw.synth);
  const pitches = pitchesOf(synth.notes);
  const muted = Array.isArray(raw.muted) ? [...new Set(raw.muted.map(Number))] : [];
  return {
    bpm: int(raw.bpm, BPM.min, BPM.max, d.bpm),
    shift: oneOf(Number(raw.shift ?? NaN), SHIFT_STEPS, d.shift),
    ...Object.fromEntries(['swing', ...MASTER_KNOBS].map((k) => [k, int(raw[k], 0, 100, d[k])])),
    root: own ? int(raw.root, 0, ROOTS.length - 1, d.root) : d.root,
    harmony: own ? oneOf(raw.harmony, Object.keys(HARMONIES), CUSTOM) : d.harmony,
    muted: muted.filter((n) => pitches.includes(n)).sort((a, b) => a - b),
    synth,
    bass: instrument('bass', raw.bass),
    drums: instrument('drums', raw.drums),
  };
}

const LISTS = ['fx', 'levels', 'muted', 'solo'];
const KINDS = ['synth', 'bass', 'drums'];

export function toHash(patch) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sanitize(patch))) {
    if (k === 'muted') q.set(k, v.join('.'));
    else if (!KINDS.includes(k)) q.set(k, v);
    else {
      for (const [key, value] of Object.entries(v)) {
        q.set(`${k}.${key}`, key === 'notes' ? value.map(({ n, s, l }) => `${n}.${s}.${l}`).join('_') : Array.isArray(value) ? value.join('.') : value);
      }
    }
  }
  return `#${q}`;
}

export function fromHash(hash) {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  if (!q.has('bpm')) return null; // some other kind of hash
  const raw = { synth: {}, bass: {}, drums: {} };
  for (const [key, value] of q) {
    const [kind, field] = key.split('.');
    if (field && KINDS.includes(kind)) {
      raw[kind][field] = LISTS.includes(field) ? value.split('.').filter(Boolean) : field !== 'notes' ? value
        : value.split('_').filter(Boolean).map((x) => { const [n, s, l] = x.split('.'); return { n, s, l }; });
    } else if (!KINDS.includes(key)) {
      raw[key] = key === 'muted' ? value.split('.').filter(Boolean) : value;
    }
  }
  return sanitize(raw);
}

export const samePatch = (a, b) => toHash(a) === toHash(b);

const KEY = 'orbitone';

export const GRAPHICS = { auto: 'Automatic', full: 'Full', light: 'Light' };

// Height of the instruments along the bottom, in percent of the window.
export const DOCK = { min: 18, max: 65, start: 25, tall: 50 };

// How it looks and behaves for this person. Not part of a sound, so not in links.
function cleanSettings({ theme, visual, graphics, keys, dock } = {}) {
  return {
    theme: oneOf(theme === 'nova' || theme === 'night' ? 'dark' : theme, Object.keys(THEMES), 'soft'),
    visual: oneOf(visual, Object.keys(VISUALS), 'rings'),
    graphics: oneOf(graphics, Object.keys(GRAPHICS), 'auto'),
    dock: int(dock, DOCK.min, DOCK.max, DOCK.start),
    keys: keys !== false, // play the bass on the computer keyboard
  };
}

export function load() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* blocked or damaged storage */ }
  return {
    patch: fromHash(window.location.hash) ?? sanitize(saved.patch ?? {}),
    volume: int(saved.volume, 0, 100, 70),
    settings: cleanSettings(saved.settings ?? { theme: saved.theme }),
  };
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: just don't remember */ }
}
