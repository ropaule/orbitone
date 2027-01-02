import { useEffect, useMemo, useRef } from 'react';

const DEPTH = 100;

// Ctrl+Z and Ctrl+Y. Everything between two presses of a button or key is one step, so a whole drag is undone at once.
export function useUndo(latest, show) {
  const state = useRef({ past: [], future: [], fresh: true });

  useEffect(() => {
    const s = state.current;
    const go = (from, to) => {
      if (!from.length) return;
      to.push(latest.current);
      latest.current = from.pop();
      show(latest.current);
    };
    const onPress = (e) => { if (!e.repeat) s.fresh = true; };
    const onKeyDown = (e) => {
      onPress(e);
      const key = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey) || e.altKey || !['z', 'y'].includes(key) || e.target.closest?.('input')) return;
      e.preventDefault();
      if (key === 'y' || e.shiftKey) go(s.future, s.past);
      else go(s.past, s.future);
    };
    window.addEventListener('pointerdown', onPress, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPress, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [latest, show]);

  // Call before every change.
  return useMemo(() => ({
    record() {
      const s = state.current;
      if (s.fresh) s.past = [...s.past, latest.current].slice(-DEPTH);
      s.fresh = false;
      s.future = [];
    },
  }), [latest]);
}
