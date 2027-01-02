import * as Tone from 'tone';
import { createChorus, createDelay, createDrive, createFilter, createReverb, inRow, setHighCut, setLowCut } from './effects';

// The one way out to the speakers: drive → low cut → high cut → chorus → delay → reverb → volume → cut → limiter → ceiling.
// Everything shares it, and the limiter keeps dense chords from clipping.

// A limiter lets the first milliseconds of a drum through. This rounds off what is left above 0.8, so nothing
// ever reaches 1. Shapers take -1 to 1, hence the halving.
const ceiling = (x) => {
  const y = Math.abs(2 * x);
  return Math.sign(x) * (y < 0.8 ? y : 0.8 + 0.19 * Math.tanh((y - 0.8) / 0.19));
};
export const output = new Tone.WaveShaper(ceiling, 8193).toDestination(); // the finished signal

export const master = new Tone.Gain(1);
const drive = createDrive();
const lowCut = createFilter('highpass');
const highCut = createFilter('lowpass');
const chorus = createChorus();
const delay = createDelay({ feedback: 0.4, longest: 3 });
const reverb = createReverb({ decay: 5, preDelay: 0.02 });
const volume = new Tone.Volume(-3);
const cut = new Tone.Gain(1); // closes for a moment to silence everything at once
inRow(master, drive, lowCut, highCut, chorus, delay, reverb, volume, cut, new Tone.Limiter(-3), new Tone.Gain(0.5), output);

export function setMaster(patch) {
  drive.set(patch.drive / 100);
  setLowCut(lowCut, patch.lowcut / 100);
  setHighCut(highCut, patch.tone / 100);
  chorus.wet.rampTo(patch.chorus / 100, 0.1);
  delay.set((patch.echo / 100) * 0.6);
  delay.setTime(45 / patch.bpm); // dotted eighth
  reverb.set((patch.reverb / 100) * 0.8);
}

export function setVolume(percent) {
  volume.volume.rampTo(percent <= 0 ? -Infinity : Tone.gainToDb(percent / 100), 0.05);
}

// Everything falls silent at once. While nothing is heard, `clear` and this empty what would ring on.
export async function silence(clear) {
  cut.gain.cancelScheduledValues(Tone.immediate());
  cut.gain.rampTo(0, 0.012, Tone.immediate());
  await new Promise((done) => { setTimeout(done, 40); });
  clear();
  delay.flush();
  reverb.flush();
  cut.gain.rampTo(1, 0.01, Tone.immediate());
}
