import * as Tone from 'tone';

// Building blocks for the channels and the master. All have `input`, `output` and `set(amount)`, 0 to 1.
// Those that ring on can also `flush()`: what is left in a delay line can't be erased, so it gets replaced.

// Dry and wet side by side, with equal power.
function around(build) {
  const input = new Tone.Gain(1);
  const output = new Tone.Gain(1);
  const dry = new Tone.Gain(1);
  const send = new Tone.Gain(1);
  const wet = new Tone.Gain(0);
  input.fan(dry, send);
  dry.connect(output);
  wet.connect(output);
  let inner = build(send, wet);
  return {
    input,
    output,
    inner: () => inner,
    set(amount, seconds = 0.1) {
      dry.gain.rampTo(Math.cos((amount * Math.PI) / 2), seconds);
      wet.gain.rampTo(Math.sin((amount * Math.PI) / 2), seconds);
    },
    flush() {
      send.disconnect();
      inner.dispose();
      inner = build(send, wet);
    },
  };
}

export function createDelay({ feedback, longest }) {
  let time = 0.25;
  const fx = around((from, to) => {
    const line = new Tone.Delay(time, longest);
    const back = new Tone.Gain(feedback);
    from.connect(line);
    line.fan(to, back);
    back.connect(line);
    return { line, dispose() { line.dispose(); back.dispose(); } };
  });
  return { ...fx, setTime(seconds) { time = Math.min(seconds, longest); fx.inner().line.delayTime.rampTo(time, 0.1); } };
}

// A room out of decaying noise.
export function createReverb({ decay, preDelay }) {
  const { sampleRate } = Tone.getContext();
  const length = Math.ceil((decay + preDelay) * sampleRate);
  const from = Math.floor(preDelay * sampleRate);
  const pace = Math.log(decay + 1) / Math.log(200);
  const room = Tone.getContext().createBuffer(2, length, sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = room.getChannelData(c);
    for (let i = from; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-(i - from) / sampleRate / pace);
  }
  return around((input, output) => {
    const hall = Tone.getContext().createConvolver();
    hall.buffer = room;
    Tone.connect(input, hall);
    Tone.connect(hall, output);
    return { dispose() { hall.disconnect(); } };
  });
}

// Saturation next to the clean signal, so that 0 is untouched.
export function createDrive() {
  const input = new Tone.Gain(1);
  const output = new Tone.Gain(1);
  const clean = new Tone.Gain(1).connect(output);
  const dirty = new Tone.Gain(0).connect(output);
  const push = new Tone.Gain(1).connect(new Tone.WaveShaper((x) => Math.tanh(3 * x), 4096).connect(dirty));
  input.fan(clean, push);
  return {
    input,
    output,
    set(d) {
      clean.gain.rampTo(1 - d, 0.05);
      push.gain.rampTo(1 + 2 * d, 0.05);
      dirty.gain.rampTo(d * (0.5 - 0.15 * d), 0.05); // louder by density, not by level
    },
  };
}

// Fewer and fewer bits: rounds the signal to coarse steps.
export function createCrush() {
  const shaper = new Tone.WaveShaper((x) => x, 8193);
  let now = 0;
  return {
    input: shaper,
    output: shaper,
    set(amount) {
      if (amount === now) return;
      now = amount;
      const steps = 2 ** (8 - 6 * amount);
      shaper.setMap(amount ? (x) => Math.round(x * steps) / steps : (x) => x, 8193);
    },
  };
}

// 0 to 1 as 80 Hz to 18 kHz, and from nothing to 2 kHz, evenly spaced to the ear.
export const highCutHz = (amount) => 80 * 225 ** amount;
export const lowCutHz = (amount) => 20 * 100 ** amount;

export const createFilter = (type) => new Tone.Filter({ type, frequency: type === 'lowpass' ? 18000 : 10, rolloff: -12 });
export const setLowCut = (filter, amount) => filter.frequency.rampTo(amount ? lowCutHz(amount) : 10, 0.05);
export const setHighCut = (filter, amount) => filter.frequency.rampTo(highCutHz(amount), 0.05);

export const createChorus = () => new Tone.Chorus({ frequency: 0.7, delayTime: 5, depth: 0.7, wet: 0 }).start();

// Connects effects and plain nodes one after the other.
export function inRow(...parts) {
  const out = (x) => (x instanceof Tone.ToneAudioNode ? x : x.output);
  const into = (x) => (x instanceof Tone.ToneAudioNode ? x : x.input);
  parts.slice(1).forEach((to, i) => out(parts[i]).connect(into(to)));
}
