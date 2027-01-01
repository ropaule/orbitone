import * as Tone from 'tone';
import { createBass } from './bass';
import { master } from './output';

// The bass under the computer keyboard, separate from the programmed bassline so both can sound.
let synth = null;

function getSynth() {
  if (!synth) {
    synth = createBass().connect(master);
    synth.volume.value = -13;
  }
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
