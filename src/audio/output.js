import * as Tone from 'tone';

// The one way out to the speakers. Everything shares it, so the general tone and volume
// cover all of it and the limiter keeps dense chords from clipping.
export const analyser = new Tone.Analyser('fft', 1024);
analyser.smoothing = 0.88;

const limiter = new Tone.Limiter(-1).toDestination();
limiter.connect(analyser);

const filter = new Tone.Filter({ type: 'lowpass', frequency: 18000, rolloff: -12 }).connect(limiter);
export const master = new Tone.Volume(-3).connect(filter);

// 0 to 100 % as 80 Hz to 18 kHz, evenly spaced to the ear.
export const toneToHz = (percent) => 80 * 225 ** (percent / 100);

export function setTone(percent) {
  filter.frequency.rampTo(toneToHz(percent), 0.05);
}

export function setVolume(percent) {
  master.volume.rampTo(percent <= 0 ? -Infinity : Tone.gainToDb(percent / 100), 0.05);
}
