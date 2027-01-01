import * as Tone from 'tone';
import { createClock } from './clock';
import { SOUNDS } from './sounds';
import { createBass } from './bass';
import { master } from './output';

const SCHEDULE_AHEAD = 0.15; // seconds of notes queued in advance
const START_DELAY = 0.06;

const clock = createClock();
let patch = null;
let graph = null; // { bus, bassBus, bass, delay, reverb, preview }
let graphReady = null;
let synths = [];
let synthSound = null;
let playing = false;
let request = 0; // latest play / pause / stop wins while audio is still starting up

const now = () => Tone.getContext().rawContext.currentTime;
const startTime = () => Math.max(now() + START_DELAY, clock.time + 0.01);

function buildGraph() {
  graphReady ??= (async () => {
    const reverb = new Tone.Reverb({ decay: 3, preDelay: 0.01 }).connect(master);
    const delay = new Tone.FeedbackDelay({ delayTime: 0.25, feedback: 0.35, maxDelay: 2 }).connect(reverb);
    const bus = new Tone.Gain(0).connect(delay);
    await reverb.ready;
    const bassBus = new Tone.Gain(0).connect(master);
    const bass = createBass().connect(bassBus);
    graph = { bus, bassBus, bass, delay, reverb };
    applyPatch();
    Tone.getContext().on('tick', schedule);
  })();
  return graphReady;
}

function applyPatch() {
  clock.configure({ bpm: patch.bpm, shift: patch.shift, voices: patch.notes.length, steps: patch.bassRate });
  if (!graph) return;

  graph.delay.wet.rampTo(patch.echo / 100, 0.1);
  graph.reverb.wet.rampTo(patch.space / 100, 0.1);
  graph.delay.delayTime.rampTo(30 / patch.bpm, 0.1); // echo lands on the half beat

  graph.bass.volume.rampTo(patch.bassLevel ? Tone.gainToDb(patch.bassLevel / 100) - 6 : -Infinity, 0.05);
  graph.bass.filterEnvelope.baseFrequency = 60 * 16 ** (patch.bassTone / 100);

  const sound = SOUNDS[patch.sound];
  if (synthSound !== patch.sound) {
    const old = synths;
    setTimeout(() => old.forEach((s) => s.dispose()), 2500); // let the tails ring out
    synths = [];
    synthSound = patch.sound;
  }
  while (synths.length < patch.notes.length) synths.push(sound.create().connect(graph.bus));
  // More voices, less of each. The square root keeps the perceived loudness level.
  const level = sound.gain + 3 - 10 * Math.log10(patch.notes.length);
  synths.forEach((s) => s.volume.rampTo(level, 0.05));
}

function schedule() {
  if (!playing) return;
  const t = now();
  clock.advance(t + SCHEDULE_AHEAD, (i, at) => {
    if (patch.muted.includes(i)) return;
    synths[i].triggerAttackRelease(patch.notes[i], SOUNDS[synthSound].release, at);
  }, t, (step, at) => {
    const note = patch.bass[step % patch.bass.length];
    if (!patch.bassOn || note === null) return;
    graph.bass.triggerAttackRelease(note, (60 / patch.bpm / patch.bassRate) * 0.85, at);
  });
}

// Open or close both voices' way to the speakers. Echo and reverb keep ringing.
function gate(value, seconds) {
  for (const node of [graph?.bus, graph?.bassBus]) {
    node?.gain.cancelScheduledValues(now());
    node?.gain.rampTo(value, seconds);
  }
}

export function setPatch(next) {
  patch = next;
  applyPatch();
}

export async function play({ fromTop }) {
  const id = ++request;
  await Tone.start();
  await buildGraph();
  if (id !== request) return;
  // Paused before the first note ever sounded: there is no position to continue from.
  if (fromTop || !clock.started) clock.align(startTime());
  else clock.resume(startTime());
  gate(1, 0.02);
  playing = true;
  schedule();
}

// Notes already queued still sound, and the picture coasts to the same spot.
export function pause() {
  request++;
  playing = false;
}

export function stop() {
  request++;
  playing = false;
  gate(0, 0.03);
  clock.reset();
}

// Bring all voices back together without stopping.
export function align() {
  if (playing) clock.align(startTime());
}

// Orbit positions as heard right now, including the delay of Bluetooth headphones.
export function readOrbits() {
  const latency = Tone.getContext().rawContext.outputLatency || 0;
  return clock.read(now() - latency);
}

// Let a note be heard while it is being set. Silent during playback, where it will come round anyway.
let preview = {};
export async function previewNote(note, kind) {
  if (playing) return;
  await Tone.start();
  await buildGraph();
  const id = kind === 'bass' ? 'bass' : patch.sound;
  if (preview.id !== id) {
    preview.synth?.dispose();
    preview = id === 'bass'
      ? { id, synth: createBass().connect(master) }
      : { id, synth: SOUNDS[id].create().connect(graph.delay) };
    preview.synth.volume.value = id === 'bass' ? -8 : SOUNDS[id].gain - 5;
  }
  preview.synth.triggerAttackRelease(note, 0.25, now() + 0.01);
}
