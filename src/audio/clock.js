// Phase clock for the orbits. Pure maths, no Web Audio, so it can be unit tested.
//
// Every voice is a phase that runs from 0 to 1 and sounds when it wraps. Voice i takes
// (1 + i * shift) beats per lap. Because phases are accumulated rather than derived from
// "time since start", turning Tempo or Shift changes the speed of an orbit, never its position.

const HISTORY = 40;

export const lapBeats = (i, shift) => 1 + i * shift;
export const lapSeconds = (i, bpm, shift) => (60 / bpm) * lapBeats(i, shift);

export function createClock({ bpm = 120, shift = 0, voices = 1, steps = 4 } = {}) {
  let time = 0; // everything before this has been scheduled
  let phases = new Array(voices).fill(0);
  let history = []; // { time, phases, rates }, lets the display look up a moment already scheduled
  let started = false;
  let beats = 0; // since the voices were last aligned
  // The bassline runs on a straight grid of `steps` per beat next to the orbits.
  let step = -1;
  let stepPhase = 0;

  const rate = (i) => 1 / lapSeconds(i, bpm, shift);
  const snapshot = () => {
    history.push({ time, phases: [...phases], rates: phases.map((_, i) => rate(i)), beats, beatRate: bpm / 60 });
    if (history.length > HISTORY) history.shift();
  };

  return {
    get time() { return time; },
    get started() { return started; },

    configure(next) {
      bpm = next.bpm ?? bpm;
      shift = next.shift ?? shift;
      if (next.steps && next.steps !== steps) {
        steps = next.steps;
        if (beats > 0) {
          step = Math.floor(beats * steps);
          stepPhase = beats * steps - step;
        }
      }
      const count = next.voices ?? phases.length;
      // A new outer voice joins next to its neighbour instead of at a random spot.
      while (phases.length < count) phases.push(phases[phases.length - 1] ?? 0);
      phases.length = count;
    },

    // Line every voice up so that they all sound together at `at`.
    align(at) {
      time = at;
      phases = phases.map(() => 1);
      beats = 0;
      step = -1;
      stepPhase = 1;
      history = [];
      started = true;
    },

    // Continue after a pause from the same positions.
    resume(at) {
      time = at;
      history = [];
    },

    reset() {
      phases = phases.map(() => 0);
      beats = 0;
      history = [];
      started = false;
    },

    // Emit every note in [time, until). Notes earlier than `notBefore` (the tab was asleep)
    // are skipped rather than played in one burst.
    advance(until, emit, notBefore = -Infinity, emitStep = () => {}) {
      if (until <= time) return;
      snapshot();
      for (let i = 0; i < phases.length; i++) {
        const r = rate(i);
        let t = time;
        let p = phases[i];
        while (t + (1 - p) / r < until) {
          t += (1 - p) / r;
          p = 0;
          if (t >= notBefore) emit(i, t);
        }
        phases[i] = p + (until - t) * r;
      }
      const stepRate = (bpm / 60) * steps;
      let t = time;
      while (t + (1 - stepPhase) / stepRate < until) {
        t += (1 - stepPhase) / stepRate;
        stepPhase = 0;
        step++;
        if (t >= notBefore) emitStep(step, t);
      }
      stepPhase += (until - t) * stepRate;
      beats += ((until - time) * bpm) / 60;
      time = until;
    },

    // What the ear hears at `t`: position of each voice and seconds since it last sounded.
    read(t) {
      if (!started) return { started, beats: 0, phases: phases.map(() => 0), ages: phases.map(() => Infinity) };
      let s = history[0];
      for (const h of history) if (h.time <= t) s = h;
      if (!s) return { started, beats, phases: phases.map((p) => p % 1), ages: phases.map(() => Infinity) };
      const dt = Math.min(t, time) - s.time;
      const out = { started, beats: s.beats + Math.max(dt, 0) * s.beatRate, phases: [], ages: [] };
      for (let i = 0; i < phases.length; i++) {
        const r = s.rates[i] ?? rate(i);
        const raw = (s.phases[i] ?? phases[i]) + Math.max(dt, 0) * r;
        const p = raw % 1;
        out.phases.push(p);
        out.ages.push(dt < 0 ? Infinity : p / r);
      }
      return out;
    },
  };
}
