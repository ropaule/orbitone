import { describe, expect, it } from 'vitest';
import * as edit from './edit';
import { DEFAULT_PATCH as P, sanitize } from '../state/patch';

describe('editing notes', () => {
  it('sets, moves and removes a note, keeping them in order', () => {
    let p = edit.toggleNote(P, 50);
    expect(p.notes.slice(0, 3)).toEqual([47, 48, 50]);
    expect(p.harmony).toBe('custom');
    p = edit.toggleMute(p, 50);
    p = edit.moveNote(p, 50, 90);
    expect(p.notes.at(-1)).toBe(90);
    expect(p.muted).toEqual([90]);
    p = edit.toggleNote(p, 90);
    expect(p.notes).toEqual(P.notes);
    expect(p.muted).toEqual([]);
  });

  it('refuses what does not fit', () => {
    expect(edit.moveNote(P, 47, 48)).toBe(P);
    const one = { ...P, notes: [60] };
    expect(edit.toggleNote(one, 60)).toBe(one);
    const full = edit.setVoices(P, 12);
    expect(edit.toggleNote(full, 50)).toBe(full);
  });

  it('transposes chord, mutes and bass with the root, and gets back', () => {
    const p = edit.setRoot({ ...P, muted: [47] }, 5);
    expect(p.notes).toEqual(P.notes.map((n) => n + 5));
    expect(p.muted).toEqual([52]);
    expect(p.bass[0]).toBe(41);
    expect(edit.setRoot(p, 0)).toEqual({ ...P, muted: [47] });
  });

  it('every combination of controls stays valid', () => {
    for (let root = 0; root < 12; root++) for (let octave = 1; octave <= 4; octave++) for (const h of ['maj9', 'min9', 'lydian']) {
      const p = edit.setVoices(edit.setHarmony(edit.setOctave(edit.setRoot(P, root), octave), h), 12);
      expect(p.notes).toHaveLength(12);
      expect(sanitize(p)).toEqual(p);
    }
  });

  it('adds and removes notes of a custom chord', () => {
    const c = { ...P, harmony: 'custom', notes: [60, 64] };
    expect(edit.setVoices(c, 3).notes).toEqual([60, 64, 69]);
    expect(edit.setVoices(c, 1).notes).toEqual([60]);
  });
});

it('moves bass steps without overwriting others', () => {
  expect(edit.moveStep(P, { step: 0, note: 36 }, { step: 4, note: 36 })).toBe(P);
  const p = edit.moveStep(P, { step: 0, note: 36 }, { step: 1, note: 40 });
  expect(p.bass.slice(0, 2)).toEqual([null, 40]);
});
