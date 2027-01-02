import * as Tone from 'tone';

// A drum is a few parts struck together. It answers to the same calls as Tone's own instruments,
// so a channel can treat it like any other voice.
function drum(...parts) {
  const out = new Tone.Volume();
  parts.forEach((p) => p.connect(out));
  const voice = {
    volume: out.volume,
    connect(target) { out.connect(target); return voice; },
    dispose() { parts.forEach((p) => p.dispose()); out.dispose(); },
    // The release knob makes the hits longer or shorter; 50 % (0.3 s) is as designed.
    set({ envelope }) { parts.forEach((p) => p.scale(Math.sqrt(envelope.release / 0.3))); },
    triggerAttackRelease(note, length, at) { parts.forEach((p) => p.hit(at)); },
  };
  return voice;
}

// Filtered noise. `burst` repeats the start, as several hands do.
function noise({ type = 'white', filter, hz, Q = 0.7, decay, db = 0, burst = [0] }) {
  const tail = new Tone.Filter({ type: filter, frequency: hz, Q });
  const synth = new Tone.NoiseSynth({ noise: { type }, volume: db, envelope: { attack: 0.001, decay, sustain: 0, release: 0.02 } }).connect(tail);
  let length = decay;
  return {
    connect: (to) => tail.connect(to),
    dispose: () => { synth.dispose(); tail.dispose(); },
    scale: (by) => { length = decay * by; synth.envelope.decay = length; },
    hit: (at) => burst.forEach((d) => synth.triggerAttackRelease(length, at + d)),
  };
}

// A tone that falls from `octaves` above its pitch.
function thump({ hz, decay, octaves = 5, drop = 0.04, db = 0, type = 'sine' }) {
  const synth = new Tone.MembraneSynth({ volume: db, octaves, pitchDecay: drop, oscillator: { type }, envelope: { attack: 0.001, decay, sustain: 0, release: 0.02 } });
  let length = decay;
  return {
    connect: (to) => synth.connect(to),
    dispose: () => synth.dispose(),
    scale: (by) => { length = decay * by; synth.envelope.decay = length; },
    hit: (at) => synth.triggerAttackRelease(hz, length, at),
  };
}

// One function per row of DRUMS: kick, snare, clap, hat, open hat.
const KITS = {
  analog: [
    () => drum(thump({ hz: 46, decay: 0.45 })),
    () => drum(thump({ hz: 185, decay: 0.14, octaves: 1, drop: 0.02, db: -6, type: 'triangle' }), noise({ filter: 'highpass', hz: 1400, decay: 0.18, db: -8 })),
    () => drum(noise({ filter: 'bandpass', hz: 1500, Q: 1.2, decay: 0.16, db: 0, burst: [0, 0.011, 0.024] })),
    () => drum(noise({ filter: 'highpass', hz: 8000, decay: 0.05, db: -10 })),
    () => drum(noise({ filter: 'highpass', hz: 7000, decay: 0.32, db: -12 })),
  ],
  noise: [
    () => drum(thump({ hz: 52, decay: 0.22, octaves: 3 }), noise({ type: 'brown', filter: 'lowpass', hz: 320, decay: 0.16, db: 2 })),
    () => drum(noise({ type: 'pink', filter: 'bandpass', hz: 900, Q: 0.8, decay: 0.24, db: 4 })),
    () => drum(noise({ type: 'pink', filter: 'bandpass', hz: 2400, Q: 2, decay: 0.12, db: 6, burst: [0, 0.016, 0.034] })),
    () => drum(noise({ filter: 'bandpass', hz: 6500, Q: 1.5, decay: 0.045, db: -4 })),
    () => drum(noise({ filter: 'bandpass', hz: 5200, Q: 1, decay: 0.5, db: -9 })),
  ],
  tight: [
    () => drum(thump({ hz: 58, decay: 0.16, octaves: 4, drop: 0.02 })),
    () => drum(thump({ hz: 240, decay: 0.06, octaves: 1, drop: 0.01, db: -5 }), noise({ filter: 'highpass', hz: 2500, decay: 0.07, db: -7 })),
    () => drum(noise({ filter: 'bandpass', hz: 2000, Q: 2.5, decay: 0.06, db: 3, burst: [0, 0.009] })),
    () => drum(noise({ filter: 'highpass', hz: 9500, decay: 0.022, db: -7 })),
    () => drum(noise({ filter: 'highpass', hz: 8500, decay: 0.13, db: -10 })),
  ],
};

export const KIT_SOUNDS = Object.fromEntries(
  Object.entries({ analog: 'Analog', noise: 'Noise', tight: 'Tight' })
    .map(([id, label]) => [id, { label, gain: -11, create: (row) => KITS[id][row]() }]),
);
