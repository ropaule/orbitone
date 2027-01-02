import * as Tone from 'tone';
import { KIT_SOUNDS } from './drums';

// `gain` levels the sounds against each other, in dB.
const SYNTH = {
  bell: {
    label: 'Bell',
    gain: 0,
    create: () => new Tone.FMSynth({
      harmonicity: 5.1,
      modulationIndex: 32,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 1.5, sustain: 0.05, release: 1 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.001, decay: 0.5, sustain: 0.1, release: 0.5 },
    }),
  },
  mallet: {
    label: 'Mallet',
    gain: 2,
    create: () => new Tone.FMSynth({
      harmonicity: 4,
      modulationIndex: 3,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.55, sustain: 0.04, release: 0.4 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.1 },
    }),
  },
  pluck: {
    label: 'Pluck',
    gain: 2,
    create: () => new Tone.Synth({
      oscillator: { type: 'fattriangle', count: 2, spread: 14 },
      envelope: { attack: 0.003, decay: 0.45, sustain: 0.12, release: 0.3 },
    }),
  },
  breath: {
    label: 'Breath',
    gain: 4,
    create: () => new Tone.AMSynth({
      harmonicity: 1.005,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.12, decay: 0.9, sustain: 0.45, release: 0.5 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.2, decay: 0.4, sustain: 1, release: 0.5 },
    }),
  },
};

const mono = (type, envelope, filterEnvelope, Q = 3) => () => new Tone.MonoSynth({
  oscillator: { type },
  envelope: { attack: 0.005, decay: 0.1, sustain: 0.9, release: 0.25, ...envelope },
  filter: { Q, type: 'lowpass', rolloff: -24 },
  filterEnvelope: {
    attack: 0.01, decay: 0.15, sustain: 0.5, release: 0.3, baseFrequency: 250, octaves: 2.5, ...filterEnvelope,
  },
});

const BASS = {
  saw: { label: 'Saw', gain: -12, create: mono('sawtooth') },
  sub: {
    label: 'Sub',
    gain: -13,
    create: () => new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.008, decay: 0.2, sustain: 0.85, release: 0.2 },
    }),
  },
  square: { label: 'Square', gain: -17, create: mono('square', {}, { baseFrequency: 160, octaves: 2 }, 1) },
  finger: {
    label: 'Finger',
    gain: -10,
    create: mono('sawtooth', { decay: 0.5, sustain: 0.25 }, { attack: 0.002, decay: 0.22, sustain: 0.1, baseFrequency: 120, octaves: 3.4 }, 1),
  },
};

export const SOUNDS = { synth: SYNTH, bass: BASS, drums: KIT_SOUNDS };
export const bassKeySound = BASS.saw;
