import * as Tone from 'tone';

export const createBass = () => new Tone.MonoSynth({
  oscillator: { type: 'sawtooth' },
  envelope: { attack: 0.005, decay: 0.1, sustain: 0.9, release: 0.25 },
  filter: { Q: 3, type: 'lowpass', rolloff: -24 },
  filterEnvelope: {
    attack: 0.01, decay: 0.15, sustain: 0.5, release: 0.3, baseFrequency: 250, octaves: 2.5,
  },
});
