import * as Tone from 'tone';

// The one way out to the speakers: drive → tone → chorus → echo → reverb → volume → limiter → ceiling.
// Everything shares it, and the limiter keeps dense chords from clipping.
export const analyser = new Tone.Analyser('fft', 1024);
analyser.smoothing = 0.88;

// A limiter lets the first milliseconds of a drum through. This rounds off what is left above 0.8, so nothing
// ever reaches 1. Shapers take -1 to 1, hence the halving.
const ceiling = (x) => {
  const y = Math.abs(2 * x);
  return Math.sign(x) * (y < 0.8 ? y : 0.8 + 0.19 * Math.tanh((y - 0.8) / 0.19));
};
export const output = new Tone.WaveShaper(ceiling, 8193).toDestination(); // the finished signal
output.connect(analyser);
const limiter = new Tone.Limiter(-3).connect(new Tone.Gain(0.5).connect(output));

const volume = new Tone.Volume(-3).connect(limiter);
const reverb = new Tone.Reverb({ decay: 5, preDelay: 0.02, wet: 0 }).connect(volume);
const echo = new Tone.FeedbackDelay({ delayTime: 0.375, feedback: 0.4, maxDelay: 3, wet: 0 }).connect(reverb);
const chorus = new Tone.Chorus({ frequency: 0.7, delayTime: 5, depth: 0.7, wet: 0 }).connect(echo).start();
const filter = new Tone.Filter({ type: 'lowpass', frequency: 18000, rolloff: -12 }).connect(chorus);

// Saturation next to the clean signal, so that 0 % is untouched.
const clean = new Tone.Gain(1).connect(filter);
const dirty = new Tone.Gain(0).connect(filter);
const shaper = new Tone.WaveShaper((x) => Math.tanh(3 * x), 4096).connect(dirty);
const push = new Tone.Gain(1).connect(shaper);

export const master = new Tone.Gain(1);
master.fan(clean, push);

// 0 to 100 % as 80 Hz to 18 kHz, evenly spaced to the ear.
export const toneToHz = (percent) => 80 * 225 ** (percent / 100);

export function setMaster({ drive, tone, chorus: width, echo: repeats, reverb: space, bpm }) {
  const d = drive / 100;
  clean.gain.rampTo(1 - d, 0.05);
  push.gain.rampTo(1 + 2 * d, 0.05);
  dirty.gain.rampTo(d * (0.5 - 0.15 * d), 0.05); // louder by density, not by level
  filter.frequency.rampTo(toneToHz(tone), 0.05);
  chorus.wet.rampTo(width / 100, 0.1);
  echo.wet.rampTo((repeats / 100) * 0.6, 0.1);
  echo.delayTime.rampTo(Math.min(3, 45 / bpm), 0.1); // dotted eighth
  reverb.wet.rampTo((space / 100) * 0.8, 0.1);
}

export function setVolume(percent) {
  volume.volume.rampTo(percent <= 0 ? -Infinity : Tone.gainToDb(percent / 100), 0.05);
}
