import * as Tone from 'tone';

// `gain` levels the sounds against each other, in dB.
export const SOUNDS = {
  bell: {
    label: 'Bell',
    gain: 0,
    release: 1,
    create: () => new Tone.FMSynth({
      harmonicity: 5.1,
      modulationIndex: 32,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 1.5, sustain: 0, release: 1 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.001, decay: 0.5, sustain: 0.1, release: 0.5 },
    }),
  },
  mallet: {
    label: 'Mallet',
    gain: 2,
    release: 0.5,
    create: () => new Tone.FMSynth({
      harmonicity: 4,
      modulationIndex: 3,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.55, sustain: 0, release: 0.4 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.1 },
    }),
  },
  pluck: {
    label: 'Pluck',
    gain: 2,
    release: 0.4,
    create: () => new Tone.Synth({
      oscillator: { type: 'fattriangle', count: 2, spread: 14 },
      envelope: { attack: 0.003, decay: 0.45, sustain: 0, release: 0.3 },
    }),
  },
  breath: {
    label: 'Breath',
    gain: 7,
    release: 0.3,
    create: () => new Tone.AMSynth({
      harmonicity: 1.005,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.12, decay: 0.9, sustain: 0, release: 0.5 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.2, decay: 0.4, sustain: 1, release: 0.5 },
    }),
  },
};
