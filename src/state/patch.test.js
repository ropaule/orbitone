import { describe, expect, it } from 'vitest';
import { DEFAULT_PATCH, PRESETS, fromHash, sanitize, toHash } from './patch';
import { HARMONIES, MAX_VOICES, buildNotes } from '../music/harmony';
import { describeDrift } from '../music/shift';

describe('patch', () => {
  it('every preset is valid and survives a link round trip', () => {
    for (const { patch } of PRESETS) {
      expect(sanitize(patch)).toEqual(patch);
      const muted = { ...patch, muted: [0, 3] };
      expect(fromHash(toHash(muted))).toEqual(muted);
    }
  });

  it('repairs bad links', () => {
    const p = fromHash('#bpm=0&shift=3&harmony=toString&voices=999&sound=x&root=-4&echo=abc&muted=99.1.1.x');
    expect(p).toEqual({ ...DEFAULT_PATCH, bpm: 20, voices: 12, root: 0, muted: [1] });
    expect(fromHash('#about')).toBeNull();
    expect(sanitize(undefined)).toEqual(DEFAULT_PATCH);
  });

  it('forgets mutes of voices that no longer exist', () => {
    expect(sanitize({ ...DEFAULT_PATCH, voices: 3, muted: [1, 8] }).muted).toEqual([1]);
  });
});

describe('harmony', () => {
  it('default is the original Orbitone chord', () => {
    expect(buildNotes(DEFAULT_PATCH)).toEqual(['B2', 'C3', 'G3', 'B3', 'C4', 'E4', 'G4', 'B4', 'D5', 'E5']);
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
