// One hue per voice, shared by the orbits and the note list.
export const orbitHue = (i, total) => (i / total) * 330;
export const orbitColor = (i, total, alpha = 1) => `hsl(${orbitHue(i, total)} 68% 46% / ${alpha})`;
