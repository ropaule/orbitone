import * as Tone from 'tone';
import { toneToHz } from './output';
import { SOUNDS } from './sounds';

const TAIL_MS = 4000;

// One instrument: its voices, tone filter, echo, reverb and level. The synth and the bass are both this.
export async function createChannel(kind, output) {
  const level = new Tone.Volume(-Infinity).connect(output);
  const reverb = new Tone.Reverb({ decay: 3, preDelay: 0.01 }).connect(level);
  const echo = new Tone.FeedbackDelay({ delayTime: 0.25, feedback: 0.35, maxDelay: 2 }).connect(reverb);
  const filter = new Tone.Filter({ type: 'lowpass', frequency: 18000, rolloff: -12 }).connect(echo);
  const gate = new Tone.Gain(0).connect(filter); // closed on stop, while echo and reverb ring on
  await reverb.ready;

  let voices = [];
  let sound = null;
  let preview = null;
  let lastPreview = 0;

  return {
    voices: () => voices,
    gate,
    apply(settings, count, bpm) {
      echo.wet.rampTo(settings.echo / 100, 0.1);
      echo.delayTime.rampTo(30 / bpm, 0.1); // lands on the half beat
      reverb.wet.rampTo(settings.space / 100, 0.1);
      filter.frequency.rampTo(toneToHz(settings.tone), 0.05);
      level.volume.rampTo(settings.level ? Tone.gainToDb(settings.level / 100) + 3 : -Infinity, 0.05);

      const { create, gain } = SOUNDS[kind][settings.sound];
      if (sound !== settings.sound) {
        const old = [...voices, ...(preview ? [preview] : [])];
        setTimeout(() => old.forEach((v) => v.dispose()), TAIL_MS); // let the tails ring out
        voices = [];
        preview = create().connect(filter);
        sound = settings.sound;
      }
      while (voices.length < count) voices.push(create().connect(gate));
      const release = 0.03 * 100 ** (settings.release / 100); // 0.03 to 3 s
      // More voices, less of each. The square root keeps the perceived loudness level.
      const volume = gain + 3 - 10 * Math.log10(Math.max(count, 1));
      for (const v of [...voices, preview]) v.set({ envelope: { release } });
      voices.forEach((v) => v.volume.rampTo(volume, 0.05));
      preview.volume.value = gain - 3;
    },
    preview(note, at) {
      // Dragging across rows asks for several notes within one audio block; a voice needs them apart.
      lastPreview = Math.max(at, lastPreview + 0.02);
      preview.triggerAttackRelease(note, 0.25, lastPreview);
    },
  };
}
