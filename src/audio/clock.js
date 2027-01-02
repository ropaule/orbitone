// Step clock. Pure maths, no Web Audio, so it can be unit tested.
//
// Every voice counts sixteenths on its own: voice i takes laps[i] beats where a straight voice takes one.
// Positions are accumulated rather than derived from "time since start", so turning Tempo or Shift
// changes the speed of a voice, never its position.

export const STEPS_PER_BEAT = 4;
const HISTORY = 40;

export function createClock({ bpm = 120, laps = [1] } = {}) {
  let time = 0; // everything before this has been scheduled
  let voices = laps.map(() => ({ step: -1, frac: 1 })); // frac runs 0..1, then the next step sounds
  let history = []; // lets the display look up a moment that is already scheduled
  let started = false;

  const rate = (i) => ((bpm / 60) * STEPS_PER_BEAT) / laps[i]; // steps per second

  return {
    get time() { return time; },
    get started() { return started; },

    configure(next) {
      bpm = next.bpm ?? bpm;
      laps = next.laps ?? laps;
      // A new outer voice joins next to its neighbour instead of at a random spot.
      while (voices.length < laps.length) voices.push({ ...voices.at(-1) });
      voices.length = laps.length;
    },

    // Line every voice up so that they all begin step 0 together at `at`.
    align(at) {
      time = at;
      voices = laps.map(() => ({ step: -1, frac: 1 }));
      history = [];
      started = true;
    },

    // Take back what was scheduled from `t` on, to pause right there.
    rewind(t) {
      if (!started || t >= time) return;
      const { steps } = this.read(t);
      // A step that is due exactly now is still to come.
      voices = steps.map((s) => ({ step: Math.ceil(s) - 1, frac: s - Math.ceil(s) + 1 }));
      time = t;
      history = [];
    },

    // Continue after a pause from the same positions.
    resume(at) {
      time = at;
      history = [];
    },

    reset() {
      voices = laps.map(() => ({ step: -1, frac: 1 }));
      history = [];
      started = false;
    },

    // Emit (voice, step, time) for every step in [time, until). Steps earlier than `notBefore`
    // (the tab was asleep) are skipped rather than played in one burst.
    advance(until, emit, notBefore = -Infinity) {
      if (until <= time) return;
      history.push({ time, steps: voices.map((v) => v.step + v.frac), rates: voices.map((_, i) => rate(i)) });
      if (history.length > HISTORY) history.shift();
      voices.forEach((v, i) => {
        const r = rate(i);
        let t = time;
        while (t + (1 - v.frac) / r < until) {
          t += (1 - v.frac) / r;
          v.frac = 0;
          v.step++;
          if (t >= notBefore) emit(i, v.step, t);
        }
        v.frac += (until - t) * r;
      });
      time = until;
    },

    // What the ear hears at `t`: how many steps each voice has run, and how fast it runs.
    read(t) {
      let h = history[0];
      for (const entry of history) if (entry.time <= t) h = entry;
      const dt = h ? Math.max(0, Math.min(t, time) - h.time) : 0;
      return {
        started,
        steps: voices.map((v, i) => (h?.steps[i] ?? v.step + v.frac) + dt * (h?.rates[i] ?? rate(i))),
        rates: voices.map((_, i) => rate(i)),
      };
    },
  };
}
