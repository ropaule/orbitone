import { describe, expect, it } from 'vitest';
import { DEFAULT_PATCH, PRESETS, fromHash, sanitize, toHash } from './patch';
import { HARMONIES, MAX_VOICES, midiToNote } from '../music/harmony';
import { describeDrift } from '../music/shift';

describe('patch', () => {
  it('every preset is valid and survives a link round trip', () => {
    for (const { patch } of PRESETS) {
      expect(sanitize(patch)).toEqual(patch);
      const muted = { ...patch, muted: patch.notes.slice(0, 2), bassOn: false };
      expect(fromHash(toHash(muted))).toEqual(muted);
      const empty = { ...patch, bass: patch.bass.map(() => null) };
      expect(fromHash(toHash(empty))).toEqual(empty);
    }
  });

  it('repairs bad links', () => {
    const p = fromHash('#bpm=0&shift=3&harmony=toString&notes=60.999.48.x.60&sound=x&root=-4&echo=abc&muted=99.48.1&bass=36..7.x&bassRate=3');
    expect(p).toMatchObject({ bpm: 20, shift: 256, harmony: 'custom', notes: [48, 60], muted: [48], sound: 'bell', root: 0, echo: 20, bassRate: 2 });
    expect(p.bass).toEqual([36, ...Array(15).fill(null)]);
    expect(fromHash('#about')).toBeNull();
    expect(sanitize(undefined)).toEqual(DEFAULT_PATCH);
  });
});

describe('harmony', () => {
  it('default is the original Orbitone chord', () => {
    expect(DEFAULT_PATCH.notes.map(midiToNote)).toEqual(['B2', 'C3', 'G3', 'B3', 'C4', 'E4', 'G4', 'B4', 'D5', 'E5']);
  });

  it('every harmony rises through all voices', () => {
    for (const { offsets } of Object.values(HARMONIES)) {
      expect(offsets).toHaveLength(MAX_VOICES);
      offsets.slice(1).forEach((o, i) => expect(o).toBeGreaterThan(offsets[i]));
    }
  });
});

it('describes the drift in beats and time', () => {
  expect(describeDrift(256, 120)).toContain('257 beats (2:09 min)');
  expect(describeDrift(32768, 120)).toContain('4:33:05 h');
});
