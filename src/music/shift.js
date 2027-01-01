// Shift is a fraction of a beat: each orbit takes that much longer than the one inside it.
// Stored as the denominator; 0 means no shift.
export const SHIFT_STEPS = [0, ...Array.from({ length: 15 }, (_, i) => 2 ** (15 - i))];

export const shiftLabel = (d) => (d === 0 ? 'Off' : `1/${d}`);
export const shiftAmount = (d) => (d === 0 ? 0 : 1 / d);

export function formatDuration(seconds) {
  if (seconds < 10) return `${seconds.toFixed(1)} s`;
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  const pad = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)} h` : `${m}:${pad(s % 60)} min`;
}

// With shift 1/d, d laps of the second orbit take exactly as long as d + 1 laps of the first,
// so neighbours next to the centre meet again after d + 1 beats.
export function describeDrift(d, bpm, voices = 2) {
  if (voices < 2) return 'One note keeps a steady beat. Add another to hear them drift.';
  if (d === 0) return 'No shift, so every note sounds together.';
  return `The two inner notes drift apart and meet again every ${(d + 1).toLocaleString('en')} beats (${formatDuration(((d + 1) * 60) / bpm)}).`;
}
