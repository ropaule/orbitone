import { describe, expect, it } from 'vitest';
import { createClock } from './clock';

function run(clock, until, step = 0.05) {
  const hits = [];
  for (let t = clock.time + step; t <= until + 1e-9; t += step) clock.advance(t, (i, at) => hits.push([i, at]));
  return hits;
}
const timesOf = (hits, voice) => hits.filter(([i]) => i === voice).map(([, t]) => t);

describe('clock', () => {
  it('starts all voices together and gives each its own lap time', () => {
    const c = createClock({ bpm: 120, shift: 1 / 4, voices: 3 });
    c.align(1);
    const hits = run(c, 6);
    for (const v of [0, 1, 2]) {
      const t = timesOf(hits, v);
      expect(t[0]).toBeCloseTo(1, 9);
      t.slice(1).forEach((x, k) => expect(x - t[k]).toBeCloseTo(0.5 * (1 + v / 4), 9));
    }
  });

  it('stays exact over an hour at the finest shift', () => {
    const c = createClock({ bpm: 120, shift: 1 / 32768, voices: 12 });
    c.align(0);
    const t = timesOf(run(c, 3600), 11);
    expect(t.at(-1)).toBeCloseTo((t.length - 1) * 0.5 * (1 + 11 / 32768), 6);
  });

  it('inner neighbours meet again after denominator + 1 beats', () => {
    const c = createClock({ bpm: 120, shift: 1 / 8, voices: 2 });
    c.align(0);
    const hits = run(c, 5);
    expect(timesOf(hits, 0)[9]).toBeCloseTo(4.5, 9);
    expect(timesOf(hits, 1)[8]).toBeCloseTo(4.5, 9);
  });

  it('keeps positions when tempo and shift change', () => {
    const c = createClock({ bpm: 120, shift: 1 / 7, voices: 5 });
    c.align(0);
    run(c, 30.1);
    const before = c.read(c.time).phases;
    c.configure({ bpm: 121, shift: 1 / 3 });
    c.advance(c.time + 1e-6, () => {});
    c.read(c.time).phases.forEach((p, i) => expect(p).toBeCloseTo(before[i], 4));
  });

  it('neither repeats nor drops notes across a pause', () => {
    const c = createClock({ bpm: 60, shift: 0, voices: 1 });
    c.align(0);
    expect(run(c, 2.5)).toHaveLength(3);
    c.resume(100);
    expect(timesOf(run(c, 101), 0)[0]).toBeCloseTo(100.5, 6);
  });

  it('skips notes missed while asleep', () => {
    const c = createClock({ bpm: 120, voices: 1 });
    c.align(0);
    const hits = [];
    c.advance(60.1, (i, t) => hits.push(t), 59.9);
    expect(hits).toHaveLength(1);
  });

  it('adds and removes voices while running', () => {
    const c = createClock({ bpm: 120, shift: 0.5, voices: 2 });
    c.align(0);
    run(c, 1.2);
    c.configure({ voices: 4 });
    expect(c.read(c.time).phases).toHaveLength(4);
    c.configure({ voices: 2 });
    expect(c.read(c.time).phases).toHaveLength(2);
  });
});

describe('bass grid', () => {
  it('runs straight from the first beat, unaffected by shift', () => {
    const c = createClock({ bpm: 120, shift: 1 / 3, voices: 3, steps: 2 });
    c.align(1);
    const hits = [];
    for (let t = 1.05; t < 4; t += 0.05) c.advance(t, () => {}, -Infinity, (s, at) => hits.push([s, at]));
    hits.forEach(([s, at], k) => { expect(s).toBe(k); expect(at).toBeCloseTo(1 + k * 0.25, 9); });
    expect(c.read(3).beats).toBeCloseTo(4, 6);
  });

  it('keeps its place in time when the step length changes', () => {
    const c = createClock({ bpm: 60, steps: 2 });
    c.align(0);
    c.advance(1.25, () => {});
    c.configure({ steps: 4 });
    const hits = [];
    c.advance(1.6, () => {}, 0, (s, at) => hits.push([s, at]));
    expect(hits[0][0]).toBe(6);
    expect(hits[0][1]).toBeCloseTo(1.5, 9);
  });
});
