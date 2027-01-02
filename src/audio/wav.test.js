import { expect, it } from 'vitest';
import { encodeWav } from './wav';

it('writes interleaved 16-bit samples and stops at full scale', () => {
  const view = new DataView(encodeWav([[0, 1, 2], [-1, 0.5, 0]], 48000));
  expect(view.byteLength).toBe(44 + 12);
  expect([view.getUint16(22, true), view.getUint32(24, true), view.getUint32(40, true)]).toEqual([2, 48000, 12]);
  expect([0, 1, 2, 3, 4, 5].map((i) => view.getInt16(44 + i * 2, true))).toEqual([0, -32767, 32767, 16384, 32767, 0]);
});
