import { useState } from 'react';
import { toHash } from '../state/patch';
import { Glyph } from './Controls';

export function ShareLink({ patch }) {
  const [state, setState] = useState('idle');
  const url = `${window.location.href.split('#')[0]}${toHash(patch)}`;
  const copied = state === 'copied';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
      setTimeout(() => setState('idle'), 2000);
    } catch {
      setState('manual');
    }
  };
  return (
    <div className="share">
      <button className={copied ? 'key key--done' : 'key'} onClick={copy} aria-label="Share this sound" title="Share: copies a link that opens exactly this sound">
        <Glyph d={copied ? 'M3.5 8.5l3 3 6-7' : 'M8 9.5V2M5 4.5L8 1.5l3 3M4.5 7H3v7h10V7h-1.5'} />
      </button>
      <span className={copied ? 'share-note' : 'sr-only'} role="status">{copied ? 'Link copied' : ''}</span>
      {state === 'manual' && (
        <div className="share-manual popover">
          <label className="field">
            <span className="field-label">Your browser blocked copying. Copy it from here:</span>
            <input readOnly value={url} onFocus={(e) => e.target.select()} />
          </label>
          <button className="button" onClick={() => setState('idle')}>Close</button>
        </div>
      )}
    </div>
  );
}
