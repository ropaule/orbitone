import { describe, expect, it } from 'vitest';
import { DEFAULT_PATCH, PRESETS, fromHash, sanitize, toHash } from './patch';
import { HARMONIES, MAX_VOICES, midiToNote, nameChord } from '../music/harmony';
import { pitchesOf } from '../music/edit';

describe('patch', () => {
  it('every preset is valid and survives a link round trip', () => {
    for (const { patch } of PRESETS) {
      expect(sanitize(patch)).toEqual(patch);
      const edited = {
        ...patch,
        muted: pitchesOf(patch.synth.notes).slice(0, 2),
        synth: { ...patch.synth, bars: 4, notes: [...patch.synth.notes, { n: 47, s: 60, l: 4 }].filter((x) => x.n !== 47 || pitchesOf(patch.synth.notes).includes(47)) },
        width: 40,
        lowcut: 12,
        bass: { ...patch.bass, notes: [], fx: ['crush', 'drive'], crush: 30, drive: 0 },
        drums: { ...patch.drums, levels: [100, 0, 80, 55, 7], muted: [1], solo: [0, 3], bars: 2, notes: [{ n: 0, s: 0, l: 1 }, { n: 4, s: 31, l: 1 }] },
      };
      expect(fromHash(toHash(edited))).toEqual(edited);
    }
  });

  it('repairs bad links', () => {
    const p = fromHash('#bpm=0&shift=3&harmony=toString&root=-4&muted=99.48.1&synth.sound=x&synth.echo=abc&synth.level=900&synth.notes=60.0.4_60.2.4_999.0.1_48.15.4_48.0.2_x&bass.notes=36.0.8_40.4.2&bass=1&nope.a=1');
    expect(p).toMatchObject({ bpm: 20, shift: 256, harmony: 'custom', root: 0, muted: [48] });
    expect(p.synth).toMatchObject({ sound: 'bell', echo: 20, level: 100 });
    expect(p.synth.notes).toEqual([{ n: 48, s: 0, l: 2 }, { n: 60, s: 0, l: 2 }, { n: 60, s: 2, l: 4 }]);
    expect(p.bass.notes).toEqual([{ n: 36, s: 0, l: 4 }, { n: 40, s: 4, l: 2 }]);
    expect(fromHash('#bpm=120&drums.levels=500.x.-3&drums.muted=9.2.2.a&drums.solo=').drums).toMatchObject({ levels: [100, 80, 0, 80, 80], muted: [2], solo: [] });
    expect(fromHash('#bpm=120&bass.fx=crush.x.drive.crush&bass.crush=70&bass.chorus=50').bass).toMatchObject({ fx: ['crush', 'drive'], crush: 70, drive: 0, chorus: 0 });
    expect(fromHash('#about')).toBeNull();
  });

  it('opens settings saved by an older version', () => {
    expect(sanitize({})).toEqual(DEFAULT_PATCH);
    expect(sanitize({ bpm: 90, notes: [60], bass: [36, null], sound: 'bell', muted: [3] })).toEqual({ ...DEFAULT_PATCH, bpm: 90 });
  });
});

describe('harmony', () => {
  it('default is the original Orbitone chord', () => {
    expect(pitchesOf(DEFAULT_PATCH.synth.notes).map(midiToNote)).toEqual(['B2', 'C3', 'G3', 'B3', 'C4', 'E4', 'G4', 'B4', 'D5', 'E5']);
  });

  it('names chords people build themselves', () => {
    expect(nameChord([48, 52, 55])).toBe('C Major');
    expect(nameChord([45, 60, 64, 67])).toBe('A Minor 7');
    expect(nameChord([40, 48, 55])).toBe('C Major / E');
    expect(nameChord([48, 49, 50])).toBeNull();
    expect(nameChord([])).toBeNull();
  });

  it('every harmony rises through all voices', () => {
    for (const { offsets } of Object.values(HARMONIES)) {
      expect(offsets).toHaveLength(MAX_VOICES);
      offsets.slice(1).forEach((o, i) => expect(o).toBeGreaterThan(offsets[i]));
    }
  });
});
