import * as Tone from 'tone';
import { createChannel } from './channel';
import { createClock } from './clock';
import { master, silence } from './output';
import { BAR_STEPS, DRUMS, drumHeard, pitchesOf } from '../music/edit';
import { midiToNote } from '../music/harmony';
import { lapBeats, shiftAmount } from '../music/shift';

const SCHEDULE_AHEAD = 0.15; // seconds of notes queued in advance
const START_DELAY = 0.06;
const SWING_MAX = 0.5; // of a sixteenth, a third is a triplet feel
const GAP = 0.96; // notes end just before the next one on the same voice begins

// Clock voice 0 is the straight beat and plays the bass and the drums, voice i + 1 is orbit i.
const clock = createClock();
let patch = null;
let orbits = []; // one per pitch: { note, muted, hits: [{ s, l }] }
let channels = null; // { synth, bass, drums }
let quiet = null; // settles once the last pause has emptied the effects
let playing = false;
let request = 0; // latest play / pause / stop wins while audio is still starting up

// Loudness of a drum track: 80 % is the kit as designed, 100 % about 4 dB more.
const trackDb = (percent) => (percent ? 40 * Math.log10(percent / 80) : -Infinity);

const now = () => Tone.getContext().rawContext.currentTime;
const loopOf = (kind) => patch[kind].bars * BAR_STEPS;
const startTime = () => Math.max(now() + START_DELAY, clock.time + 0.01);

function start() {
  if (channels) return;
  channels = Object.fromEntries(['synth', 'bass', 'drums'].map((kind) => [kind, createChannel(kind, master)]));
  applyPatch();
  Tone.getContext().on('tick', schedule);
}

function applyPatch() {
  const shift = shiftAmount(patch.shift);
  clock.configure({ bpm: patch.bpm, laps: [1, ...orbits.map((_, i) => lapBeats(i, shift))] });
  channels?.synth.apply(patch.synth, orbits.length, patch);
  channels?.bass.apply(patch.bass, 1, { bpm: patch.bpm });
  channels?.drums.apply(patch.drums, DRUMS.length, { bpm: patch.bpm, trims: patch.drums.levels.map(trackDb) });
}

function schedule() {
  if (!playing) return;
  const t = now();
  const stepSeconds = 15 / patch.bpm;
  const shift = shiftAmount(patch.shift);
  // Swing plays every second sixteenth late. The note still ends where it did.
  const late = (step) => (step % 2 ? (patch.swing / 100) * SWING_MAX : 0);
  clock.advance(t + SCHEDULE_AHEAD, (voice, step, at) => {
    if (voice === 0) {
      const hit = patch.bass.notes.find((n) => n.s === step % loopOf('bass'));
      if (hit) channels.bass.voice(0).triggerAttackRelease(midiToNote(hit.n), (hit.l * GAP - late(step)) * stepSeconds, at + late(step) * stepSeconds);
      for (const { n, s } of patch.drums.notes) {
        if (s === step % loopOf('drums') && drumHeard(patch.drums, n)) channels.drums.voice(n).triggerAttackRelease(null, 0, at + late(step) * stepSeconds);
      }
      return;
    }
    const i = voice - 1;
    const orbit = orbits[i];
    const pace = stepSeconds * lapBeats(i, shift);
    const hit = !orbit.muted && orbit.hits.find((h) => h.s === step % loopOf('synth'));
    if (hit) channels.synth.voice(i).triggerAttackRelease(orbit.note, (hit.l * GAP - late(step)) * pace, at + late(step) * pace);
  }, t);
}

function gate(value, seconds) {
  for (const c of Object.values(channels ?? {})) {
    c.gate.gain.cancelScheduledValues(now());
    c.gate.gain.rampTo(value, seconds);
  }
}

export function setPatch(next) {
  patch = next;
  orbits = pitchesOf(next.synth.notes).map((n) => ({
    note: midiToNote(n),
    muted: next.muted.includes(n),
    hits: next.synth.notes.filter((h) => h.n === n),
  }));
  applyPatch();
}

export async function play({ fromTop }) {
  const id = ++request;
  await Tone.start();
  await quiet;
  if (id !== request) return;
  start();
  // Paused before the first note ever sounded: there is no position to continue from.
  if (fromTop || !clock.started) clock.align(startTime());
  else clock.resume(startTime());
  gate(1, 0.02);
  playing = true;
  schedule();
}

// Nothing rings on: notes, delay and reverb end at once, the notes already queued too.
function hush() {
  request++;
  playing = false;
  if (!channels) return;
  gate(0, 0.01);
  quiet = silence(() => {
    Object.values(channels).forEach((c) => c.flush());
    applyPatch();
  });
}

export function pause() {
  clock.rewind(now());
  hush();
}

export function stop() {
  hush();
  clock.reset();
}

// Start the loops over with all voices together, without stopping.
export function restart() {
  if (playing) clock.align(startTime());
}

// What is heard right now, including the delay of Bluetooth headphones.
// `beat` is the straight position in steps since the start. Each orbit has its own position `pos` in the loop,
// `phase` within its lap of one beat, `lap`, how many seconds that takes, and `age`, the seconds since it last sounded.
export function readOrbits() {
  const latency = Tone.getContext().rawContext.outputLatency || 0;
  const { started, steps, rates } = clock.read(now() - latency);
  const at = (i) => (started ? Math.max(0, steps[i]) : 0);
  return {
    started,
    beat: at(0),
    orbits: orbits.map(({ hits }, i) => {
      const pos = at(i + 1);
      const loop = loopOf('synth');
      let since = Infinity;
      for (const { s } of hits) {
        const d = (((pos - s) % loop) + loop) % loop;
        if (started && d <= pos) since = Math.min(since, d);
      }
      return { pos: pos % loop, phase: (pos / 4) % 1, lap: 4 / rates[i + 1], age: since / rates[i + 1] };
    }),
  };
}

// Let a note be heard while it is being set. Silent during playback, where it will come round anyway.
export async function previewNote(kind, n) {
  if (playing) return;
  await Tone.start();
  await quiet;
  start();
  if (kind === 'drums') channels.drums.preview(null, now() + 0.01, n);
  else channels[kind].preview(midiToNote(n), now() + 0.01);
}
