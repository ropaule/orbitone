import * as Tone from 'tone';
import { output } from './output';
import { encodeWav } from './wav';

// Records what comes out of the speakers. The browser records compressed, the result is a WAV for any DAW.
let recorder = null;

export async function startRecording() {
  await Tone.start(); // a sleeping audio clock would cut the beginning
  const tap = Tone.getContext().createMediaStreamDestination();
  output.connect(tap);
  const chunks = [];
  const media = new MediaRecorder(tap.stream, { audioBitsPerSecond: 320000 });
  media.ondataavailable = (e) => chunks.push(e.data);
  media.start();
  recorder = { media, chunks, tap };
}

// Returns the recording as a Blob.
export async function finishRecording() {
  const { media, chunks, tap } = recorder;
  recorder = null;
  await new Promise((done) => { media.onstop = done; media.stop(); });
  output.disconnect(tap);
  const audio = await Tone.getContext().decodeAudioData(await new Blob(chunks, { type: media.mimeType }).arrayBuffer());
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
  return new Blob([encodeWav(channels, audio.sampleRate)], { type: 'audio/wav' });
}

export function saveFile(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
