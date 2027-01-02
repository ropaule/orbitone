import { palette } from '../themes';

// One hue per voice, shared by the orbits and the piano roll.
export const orbitHue = (i, total) => (i / total) * 330;
export const orbitColor = (i, total, alpha = 1) => `hsl(${orbitHue(i, total)} ${palette().orbit} / ${alpha})`;
