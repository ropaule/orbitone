import { describe, expect, it } from 'vitest';
import * as edit from './edit';
import { DEFAULT_PATCH as P, sanitize } from '../state/patch';
import { HARMONIES } from './harmony';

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
    const more = (p, n) => edit.setNotes(p, 'synth', edit.place('synth', p.synth.notes, note(n, 0, 1)));
    const full = more(more(P, 50), 53);
    expect(pitches(full)).toHaveLength(12);
    expect(more(full, 54)).toBe(full);
    const muted = edit.toggleMute(P, 47);
    expect(edit.setNotes(muted, 'synth', P.synth.notes.filter((x) => x.n !== 47)).muted).toEqual([]);
  });
});

describe('groups', () => {
  const a = note(40, 0, 2);
  const b = note(43, 4, 4);
  const c = note(50, 12, 2);

  it('move as one, stop at the edge and keep their shape', () => {
    const { notes, picked } = edit.moveGroup('bass', [a, b, c], [a, b], 2, 99, 16);
    expect(picked).toEqual([note(42, 8, 2), note(45, 12, 4)]);
    expect(notes).toEqual([note(42, 8, 2), note(45, 12, 4)]); // c was covered
    expect(edit.moveGroup('bass', [a, b, c], [a, b], -99, -99, 16).picked).toEqual([note(21, 0, 2), note(24, 4, 4)]);
  });

  it('copy leaves the original, paste leaves out what does not fit', () => {
    expect(edit.moveGroup('bass', [a, b], [a], 0, 2, 16, { copy: true }).notes).toEqual([a, note(40, 2, 2), b]);
    expect(edit.paste('bass', [a], [a, b], 11, 16).notes).toEqual([a, note(40, 11, 2), note(43, 15, 1)]);
    expect(edit.paste('bass', [a], [a, b], 13, 16).picked).toEqual([note(40, 13, 2)]);
  });

  it('stretch together, never below one step or past the end', () => {
    expect(edit.stretchGroup('synth', [a, b, c], [a, c], 3, 16).picked).toEqual([note(40, 0, 5), note(50, 12, 4)]);
    expect(edit.stretchGroup('synth', [a, b, c], [a, b], -3, 16).picked).toEqual([note(40, 0, 1), note(43, 4, 1)]);
  });
});

describe('loop length', () => {
  it('repeats when it grows and cuts when it shrinks', () => {
    const two = edit.setBars(P, 'bass', 2);
    expect(two.bass.bars).toBe(2);
    expect(two.bass.notes).toEqual([...P.bass.notes, ...P.bass.notes.map((x) => ({ ...x, s: x.s + 16 }))]);
    expect(edit.setBars(two, 'bass', 1)).toEqual(P);
    const long = edit.setNotes(two, 'bass', [note(36, 12, 8), note(40, 20, 2)]);
    expect(edit.setBars(long, 'bass', 1).bass.notes).toEqual([note(36, 12, 4)]);
    expect(edit.setBars(P, 'synth', 4)).toMatchObject({ harmony: 'maj9', bass: P.bass });
  });

  it('goes up to 8 bars for synth and bass', () => {
    const eight = edit.setBars(P, 'bass', 8);
    expect(eight.bass.notes).toHaveLength(8 * P.bass.notes.length);
    expect(Math.max(...eight.bass.notes.map((x) => x.s))).toBeGreaterThanOrEqual(7 * 16);
    expect(edit.setBars(eight, 'bass', 1)).toEqual(P);
  });

  it('clicking through the lengths loses nothing, and keeps edits made in the short loop', () => {
    const line = [note(36, 0, 4), note(38, 12, 8), note(40, 24, 2), note(41, 50, 4)];
    const four = edit.setNotes(edit.setBars(P, 'bass', 4), 'bass', line);
    let all = edit.longest(four, 'bass');
    const one = edit.setBars(four, 'bass', 1, all);
    expect(one.bass.notes).toEqual([note(36, 0, 4), note(38, 12, 4)]);
    all = edit.longest(one, 'bass', all);
    expect(edit.setBars(one, 'bass', 4, all)).toEqual(four);
    const changed = edit.setRoot(edit.setNotes(one, 'bass', [note(43, 0, 4)]), 2);
    all = edit.longest(changed, 'bass', all);
    expect(edit.setBars(changed, 'bass', 2, all).bass.notes).toEqual([note(45, 0, 4), note(42, 24, 2)]);
  });
});

describe('drums', () => {
  it('sets and removes single hits, and the key leaves them alone', () => {
    const p = edit.setHit(edit.setHit(P, 3, 2, true), 0, 2, true);
    expect(p.drums.notes).toEqual([note(0, 2, 1), note(3, 2, 1)]);
    expect(edit.setHit(p, 3, 2, false).drums.notes).toEqual([note(0, 2, 1)]);
    const two = edit.setBars(p, 'drums', 2);
    expect(two.drums.notes).toHaveLength(4);
    const one = edit.setRoot(edit.setBars(two, 'drums', 1), 7);
    expect(edit.setBars(one, 'drums', 2, edit.longest(one, 'drums', edit.longest(two, 'drums'))).drums.notes).toEqual(two.drums.notes);
  });
});

describe('drum tracks', () => {
  const heard = (p) => [0, 1, 2, 3, 4].filter((row) => edit.drumHeard(p.drums, row));

  it('solo wins over mute, and without solo everything that is not muted sounds', () => {
    const muted = edit.toggleTrack(P, 'muted', 1);
    expect(heard(muted)).toEqual([0, 2, 3, 4]);
    const solo = edit.toggleTrack(edit.toggleTrack(muted, 'solo', 3), 'solo', 1);
    expect(heard(solo)).toEqual([1, 3]);
    expect(heard(edit.toggleTrack(edit.toggleTrack(solo, 'solo', 1), 'solo', 3))).toEqual([0, 2, 3, 4]);
  });

  it('a level changes one track only', () => {
    expect(edit.setTrackLevel(P, 2, 30).drums.levels).toEqual([80, 80, 30, 80, 80]);
  });
});

describe('chord and key', () => {
  it('keeps each orbit its rhythm when the chord changes', () => {
    const own = edit.setNotes(P, 'synth', P.synth.notes.filter((x) => x.n !== 47 || x.s === 0));
    const p = edit.setHarmony(own, 'sus');
    expect(pitches(p)).toHaveLength(10);
    expect(p.synth.notes.filter((x) => x.n === pitches(p)[0])).toEqual([note(48, 0, 3)]);
  });

  it('stays in the octave the notes are in', () => {
    const up = edit.setNotes(P, 'synth', P.synth.notes.map((x) => ({ ...x, n: x.n + 12 })));
    expect(pitches(edit.setHarmony(up, 'maj9'))).toEqual(pitches(up));
    expect(edit.setHarmony(P, 'maj9')).toEqual(P);
  });

  it('transposes chord, mutes and bass with the root, and gets back', () => {
    const start = edit.toggleMute(P, 47);
    const p = edit.setRoot(start, 5);
    expect(pitches(p)).toEqual(pitches(P).map((n) => n + 5));
    expect(p.muted).toEqual([52]);
    expect(p.bass.notes[0].n).toBe(41);
    expect(edit.setRoot(p, 0)).toEqual(start);
  });

  it('every combination stays valid', () => {
    for (let root = 0; root < 12; root++) for (const base of [21, 48, 98]) for (const h of Object.keys(HARMONIES)) {
      const start = edit.setNotes(P, 'synth', Array.from({ length: 12 }, (_, i) => note(base + i, 0, 1)));
      const p = edit.setHarmony(edit.setRoot(start, root), h);
      expect(pitches(p)).toHaveLength(12);
      expect(sanitize(p)).toEqual(p);
    }
  });

  it('builds a whole chord from an empty roll', () => {
    expect(pitches(edit.setHarmony(edit.setNotes(P, 'synth', []), 'sus'))).toHaveLength(8);
  });
});
