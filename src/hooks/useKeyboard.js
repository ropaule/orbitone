import { useEffect } from 'react';
import { noteOn, noteOff } from '../audio/instrument';

// Physical key codes (e.code), so the layout works on QWERTY, QWERTZ and AZERTY.
// Two piano rows: letters are white keys, the row above holds the black ones.
export const KEY_NOTE_MAP = {
  KeyZ: 'C2', KeyX: 'D2', KeyC: 'E2', KeyV: 'F2', KeyB: 'G2', KeyN: 'A2', KeyM: 'B2',
  KeyS: 'C#2', KeyD: 'D#2', KeyG: 'F#2', KeyH: 'G#2', KeyJ: 'A#2',
  KeyQ: 'C3', KeyW: 'D3', KeyE: 'E3', KeyR: 'F3', KeyT: 'G3', KeyY: 'A3', KeyU: 'B3',
  KeyI: 'C4', KeyO: 'D4', KeyP: 'E4',
  Digit2: 'C#3', Digit3: 'D#3', Digit5: 'F#3', Digit6: 'G#3', Digit7: 'A#3', Digit9: 'C#4', Digit0: 'D#4',
};

// Last-note priority: letting go of a key falls back to the most recent one still held.
export function useKeyboard(enabled) {
  useEffect(() => {
    if (!enabled) return undefined;
    let held = [];

    function onKeyDown(e) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.('input, select, textarea')) return;
      const note = KEY_NOTE_MAP[e.code];
      if (!note || held.includes(e.code)) return;
      held.push(e.code);
      noteOn(note);
    }

    function onKeyUp(e) {
      const wasSounding = held.at(-1) === e.code;
      if (!held.includes(e.code)) return;
      held = held.filter((c) => c !== e.code);
      if (held.length === 0) noteOff();
      else if (wasSounding) noteOn(KEY_NOTE_MAP[held.at(-1)]);
    }

    // The key-up never arrives if the window loses focus first.
    function onBlur() {
      if (held.length) noteOff();
      held = [];
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      onBlur();
    };
  }, [enabled]);
}
