// Shift is a fraction of a beat: each orbit takes that much longer than the one inside it.
// Stored as the denominator; 0 means no shift.
export const SHIFT_STEPS = [0, ...Array.from({ length: 15 }, (_, i) => 2 ** (15 - i))];

export const shiftLabel = (d) => (d === 0 ? 'Off' : `1/${d}`);
export const shiftAmount = (d) => (d === 0 ? 0 : 1 / d);

// Beats orbit i needs for one lap.
export const lapBeats = (i, shift) => 1 + i * shift;
