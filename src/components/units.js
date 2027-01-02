import { toneToHz } from '../audio/output';

export const percent = (v) => `${v}%`;
const hertz = (v) => {
  const hz = toneToHz(v);
  return hz < 1000 ? `${Math.round(hz)} Hz` : `${(hz / 1000).toFixed(hz < 10000 ? 1 : 0)} kHz`;
};
export const FORMATS = { tone: hertz };
