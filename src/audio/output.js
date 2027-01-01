import * as Tone from 'tone';

// The one way out to the speakers. The orbits and the play-along bass share it, so the
// volume knob covers both and the limiter keeps dense chords from clipping.
export const analyser = new Tone.Analyser('fft', 1024);
analyser.smoothing = 0.88;

const limiter = new Tone.Limiter(-1).toDestination();
limiter.connect(analyser);

export const master = new Tone.Volume(-3).connect(limiter);

export function setVolume(percent) {
  master.volume.rampTo(percent <= 0 ? -Infinity : Tone.gainToDb(percent / 100), 0.05);
}
