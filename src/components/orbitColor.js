import { palette } from '../themes';

// One hue per voice, shared by the orbits and the piano roll.
export const orbitHue = (i, total) => {
  const { from, span } = palette().hues;
  return from + (i / total) * span;
};
export const orbitColor = (i, total, alpha = 1) => `hsl(${orbitHue(i, total)} ${palette().orbit} / ${alpha})`;
// In the dark of the dish a colour has to shine.
export const sparkColor = (i, total) => {
  const hue = orbitHue(i, total);
  return (alpha) => `hsl(${hue} 100% 66% / ${alpha})`;
};
