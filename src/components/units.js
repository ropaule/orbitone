import { highCutHz, lowCutHz } from '../audio/effects';

export const percent = (v) => `${v}%`;
const hertz = (hz) => (hz < 1000 ? `${Math.round(hz)} Hz` : `${(hz / 1000).toFixed(hz < 10000 ? 1 : 0)} kHz`);
export const FORMATS = { tone: (v) => hertz(highCutHz(v / 100)), lowcut: (v) => (v ? hertz(lowCutHz(v / 100)) : 'Off') };
