import * as Tone from 'tone';
import { createChorus, createCrush, createDelay, createDrive, createFilter, createReverb, inRow, setHighCut, setLowCut } from './effects';
import { SOUNDS } from './sounds';

const TAIL_MS = 4000;

// One instrument: voices → gate → low cut → drive → crush → high cut → chorus → delay → reverb → level.
// The synth, the bass and the drums are all this.
export function createChannel(kind, output) {
  const gate = new Tone.Gain(0); // closed unless playing; previews go around it
  const input = new Tone.Gain(1);
  const lowCut = createFilter('highpass');
  const drive = createDrive();
  const crush = createCrush();
  const highCut = createFilter('lowpass');
  const chorus = createChorus();
  const delay = createDelay({ feedback: 0.35, longest: 2 });
  const reverb = createReverb({ decay: 3, preDelay: 0.01 });
  const level = new Tone.Volume(-Infinity).connect(output);
  inRow(gate, input, lowCut, drive, crush, highCut, chorus, delay, reverb, level);

  let voices = []; // { voice, pan }
  let sound = null;
  let previews = []; // drums need one per row, the others play any pitch on one
  let lastPreview = 0;

  const add = (create) => {
    const voice = create(voices.length);
    if (kind !== 'synth') {
      voices.push({ voice: voice.connect(gate) });
      return;
    }
    // A panner makes what is in the middle 3 dB softer.
    const pan = new Tone.Panner(0).connect(gate);
    voices.push({ voice: voice.connect(pan), pan });
  };
  const release = () => {
    const old = [...voices.flatMap(({ voice, pan }) => [voice, pan]), ...previews].filter(Boolean);
    voices = [];
    previews = [];
    sound = null;
    return () => old.forEach((v) => v.dispose());
  };

  return {
    voice: (i) => voices[i].voice,
    gate,
    // `trims` are decibels per voice, for the tracks of the drums. `width` spreads the voices to both sides, the outer orbits the furthest.
    apply(settings, count, { bpm, width = 0, trims = [] }) {
      setLowCut(lowCut, settings.lowcut / 100);
      drive.set(settings.drive / 100);
      crush.set(settings.crush / 100);
      setHighCut(highCut, settings.tone / 100);
      chorus.wet.rampTo(settings.chorus / 100, 0.1);
      delay.set(settings.echo / 100);
      delay.setTime(30 / bpm); // lands on the half beat
      reverb.set(settings.space / 100);
      level.volume.rampTo(settings.level ? Tone.gainToDb(settings.level / 100) + 3 : -Infinity, 0.05);

      const { create, gain } = SOUNDS[kind][settings.sound];
      if (sound !== settings.sound) {
        setTimeout(release(), TAIL_MS); // let the tails ring out
        previews = Array.from({ length: kind === 'drums' ? count : 1 }, (_, i) => create(i).connect(input));
        sound = settings.sound;
      }
      while (voices.length < count) add(create);
      const seconds = 0.03 * 100 ** (settings.release / 100); // 0.03 to 3 s
      // More voices, less of each. The square root keeps the perceived loudness level.
      const volume = gain + 3 - (kind === 'drums' ? 0 : 10 * Math.log10(Math.max(count, 1))) + (kind === 'synth' ? 3 : 0);
      for (const v of [...voices.map((x) => x.voice), ...previews]) v.set({ envelope: { release: seconds } });
      voices.forEach(({ voice, pan }, i) => {
        voice.volume.rampTo(volume + (trims[i] ?? 0), 0.05);
        pan?.pan.rampTo(((i % 2 ? 1 : -1) * (width / 100) * (i + 1)) / Math.max(count, i + 1), 0.05);
      });
      previews.forEach((v, i) => { v.volume.value = gain - 3 + (trims[i] ?? 0); });
    },
    // Forget every sound that is still on its way. `apply` has to follow.
    flush() {
      release()();
      delay.flush();
      reverb.flush();
    },
    preview(note, at, row = 0) {
      // Dragging across rows asks for several notes within one audio block; a voice needs them apart.
      lastPreview = Math.max(at, lastPreview + 0.02);
      previews[row].triggerAttackRelease(note, 0.25, lastPreview);
    },
  };
}
