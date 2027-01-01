import { describe, expect, it } from 'vitest';
import * as edit from './edit';
import { DEFAULT_PATCH as P, sanitize } from '../state/patch';

const pitches = (p) => edit.pitchesOf(p.synth.notes);
const note = (n, s, l) => ({ n, s, l });

describe('placing notes', () => {
  it('shortens what it cuts into and replaces what it covers', () => {
    const line = [note(36, 0, 8), note(40, 8, 2), note(43, 12, 4)];
    expect(edit.place('bass', line, note(50, 4, 7))).toEqual([note(36, 0, 4), note(50, 4, 7), note(43, 12, 4)]);
  });

  it('lets different pitches of the synth overlap', () => {
    expect(edit.place('synth', [note(60, 0, 8)], note(64, 2, 2))).toHaveLength(2);
    expect(edit.place('synth', [note(60, 0, 8)], note(60, 2, 2))).toEqual([note(60, 0, 2), note(60, 2, 2)]);
  });

  it('a new pitch makes the chord custom, a new length does not', () => {
    const longer = P.synth.notes.map((x) => ({ ...x, l: 2 }));
    expect(edit.setNotes(P, 'synth', longer).harmony).toBe('maj9');
    expect(edit.setNotes(P, 'synth', edit.place('synth', P.synth.notes, note(50, 3, 1))).harmony).toBe('custom');
  });

  it('refuses a thirteenth orbit and forgets mutes of removed ones', () => {
    const full = edit.setVoices(P, 12);
    expect(edit.setNotes(full, 'synth', edit.place('synth', full.synth.notes, note(50, 0, 1)))).toBe(full);
    const muted = edit.toggleMute(P, 47);
    expect(edit.setNotes(muted, 'synth', P.synth.notes.filter((x) => x.n !== 47)).muted).toEqual([]);
  });
});

describe('chord tools', () => {
  it('sets and recognises the repeat', () => {
    expect(edit.repeatOf(P)).toBe(4);
    const p = edit.setRepeat(P, 8);
    expect(p.synth.notes).toHaveLength(80);
    expect(edit.repeatOf(p)).toBe(8);
    expect(edit.repeatOf(edit.setNotes(p, 'synth', p.synth.notes.slice(1)))).toBeUndefined();
  });

  it('keeps each orbit its rhythm when the chord changes', () => {
    const own = edit.setNotes(P, 'synth', P.synth.notes.filter((x) => x.n !== 47 || x.s === 0));
    const p = edit.setHarmony(own, 'sus');
    expect(p.synth.notes.filter((x) => x.n === pitches(p)[0])).toEqual([note(48, 0, 3)]);
    expect(edit.setVoices(p, 11).synth.notes).toHaveLength(p.synth.notes.length + 4);
  });

  it('transposes chord, mutes and bass with the root, and gets back', () => {
    const start = edit.toggleMute(P, 47);
    const p = edit.setRoot(start, 5);
    expect(pitches(p)).toEqual(pitches(P).map((n) => n + 5));
    expect(p.muted).toEqual([52]);
    expect(p.bass.notes[0].n).toBe(41);
    expect(edit.setRoot(p, 0)).toEqual(start);
  });

  it('every combination of controls stays valid', () => {
    for (let root = 0; root < 12; root++) for (let octave = 1; octave <= 4; octave++) for (const h of ['maj9', 'min9', 'lydian']) {
      const p = edit.setVoices(edit.setHarmony(edit.setOctave(edit.setRoot(P, root), octave), h), 12);
      expect(pitches(p)).toHaveLength(12);
      expect(sanitize(p)).toEqual(p);
    }
  });

  it('works from an empty roll', () => {
    const empty = edit.setNotes(P, 'synth', []);
    expect(pitches(edit.setVoices(empty, 1))).toEqual([48]);
    expect(pitches(edit.setHarmony(empty, 'sus'))).toHaveLength(4);
    expect(edit.repeatOf(empty)).toBeUndefined();
  });
});
