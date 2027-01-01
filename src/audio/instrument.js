import * as Tone from 'tone';
import { bassKeySound } from './sounds';
import { master } from './output';

// The bass under the computer keyboard, separate from the programmed bass so both can sound.
let synth = null;

function getSynth() {
  if (!synth) {
    synth = bassKeySound.create().connect(master);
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
