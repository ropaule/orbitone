import * as Tone from 'tone';
import { master } from './output';

// Monophonic bass to play over the orbits.
let synth = null;

function getSynth() {
  synth ??= new Tone.MonoSynth({
    volume: -13,
    oscillator: { type: 'sawtooth' },
    envelope: { attack: 0.005, decay: 0.1, sustain: 0.9, release: 0.4 },
    filter: { Q: 3, type: 'lowpass', rolloff: -24 },
    filterEnvelope: {
      attack: 0.01, decay: 0.15, sustain: 0.5, release: 0.3, baseFrequency: 250, octaves: 2.5,
    },
  }).connect(master);
  return synth;
}

// Tone's default look-ahead would add 0.1 s between key and sound.
export function noteOn(note) {
  Tone.start();
  getSynth().triggerAttack(note, Tone.immediate());
}

export function noteOff() {
  synth?.triggerRelease(Tone.immediate());
}
