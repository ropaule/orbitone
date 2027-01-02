import { useRef } from 'react';

const PAUSE_MS = 2000; // a longer gap starts a new count
const TAPS = 6;

// Tap along to set the tempo.
export function TapButton({ range, onChange }) {
  const taps = useRef([]);
  const tap = (e) => {
    const now = e.timeStamp;
    if (now - (taps.current.at(-1) ?? -Infinity) > PAUSE_MS) taps.current = [];
    taps.current = [...taps.current, now].slice(-TAPS);
    const beats = taps.current.length - 1;
    if (beats < 1) return;
    const bpm = Math.round((60000 * beats) / (now - taps.current[0]));
    if (Number.isFinite(bpm)) onChange(Math.min(range.max, Math.max(range.min, bpm)));
  };
  return (
    <button
      className="button tap"
      title="Tap in time to set the tempo"
      onPointerDown={tap}
      onKeyDown={(e) => { if (['Enter', ' '].includes(e.key) && !e.repeat) { e.preventDefault(); tap(e); } }}
    >
      Tap
    </button>
  );
}
