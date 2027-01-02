import { describe, expect, it } from 'vitest';
import { createClock } from './clock';

function run(clock, until, chunk = 0.05) {
  const hits = [];
  for (let t = clock.time + chunk; t <= until + 1e-9; t += chunk) clock.advance(t, (i, step, at) => hits.push({ i, step, at }));
  return hits;
}
const of = (hits, voice) => hits.filter((h) => h.i === voice);

describe('clock', () => {
  it('starts all voices together and gives each its own pace', () => {
    const laps = [1, 1.25, 1.5];
    const c = createClock({ bpm: 120, laps });
    c.align(1);
    const hits = run(c, 6);
    laps.forEach((lap, v) => of(hits, v).forEach(({ step, at }, k) => {
      expect(step).toBe(k);
      expect(at).toBeCloseTo(1 + k * 0.125 * lap, 9);
    }));
  });

  it('stays exact over an hour at the finest shift', () => {
    const lap = 1 + 11 / 32768;
    const c = createClock({ bpm: 120, laps: [1, lap] });
    c.align(0);
    const last = of(run(c, 3600), 1).at(-1);
    expect(last.at).toBeCloseTo(last.step * 0.125 * lap, 6);
  });

  it('keeps positions when tempo and shift change', () => {
    const c = createClock({ bpm: 120, laps: [1, 1.1, 1.2] });
    c.align(0);
    run(c, 30.1);
    const before = c.read(c.time).steps;
    c.configure({ bpm: 121, laps: [1, 1.5, 2] });
    c.advance(c.time + 1e-6, () => {});
    c.read(c.time).steps.forEach((s, i) => expect(s).toBeCloseTo(before[i], 3));
  });

  it('neither repeats nor drops steps across a pause', () => {
    const c = createClock({ bpm: 60 });
    c.align(0);
    expect(run(c, 2.6)).toHaveLength(11);
    c.resume(100);
    expect(run(c, 101)[0]).toMatchObject({ step: 11, at: expect.closeTo(100.15, 6) });
  });

  it('a rewind plays what was scheduled but not heard after the pause, and nothing twice', () => {
    const c = createClock({ bpm: 60, laps: [1, 1.1] });
    c.align(0);
    const before = run(c, 2.6);
    c.rewind(2.1);
    c.resume(50);
    const after = run(c, 51);
    for (const v of [0, 1]) {
      const heard = of(before, v).filter((h) => h.at < 2.1).map((h) => h.step);
      expect(of(after, v)[0].step).toBe(heard.at(-1) + 1);
    }
    const fresh = createClock({ bpm: 60 });
    fresh.align(1);
    fresh.advance(1.1, () => {});
    fresh.rewind(0.95);
    fresh.resume(3);
    expect(run(fresh, 3.1)[0]).toMatchObject({ step: 0, at: 3 });
  });

  it('skips steps missed while asleep', () => {
    const c = createClock({ bpm: 120 });
    c.align(0);
    const hits = [];
    c.advance(60.1, (i, step) => hits.push(step), 59.9);
    expect(hits).toEqual([480]);
  });

  it('adds and removes voices while running', () => {
    const c = createClock({ bpm: 120, laps: [1, 1.5] });
    c.align(0);
    run(c, 1.2);
    c.configure({ laps: [1, 1.5, 2, 2.5] });
    expect(c.read(c.time).steps).toHaveLength(4);
    c.configure({ laps: [1] });
    expect(c.read(c.time).steps).toHaveLength(1);
  });
});
