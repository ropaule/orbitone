import { useState } from 'react';
import { toHash } from '../state/patch';

export function ShareLink({ patch }) {
  const [state, setState] = useState('idle');
  const url = `${window.location.href.split('#')[0]}${toHash(patch)}`;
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
      <button className="button" onClick={copy} title="Copy a link that opens exactly this sound">
        {state === 'copied' ? 'Link copied' : 'Copy link'}
      </button>
      <span className="sr-only" role="status">{state === 'copied' ? 'Link copied' : ''}</span>
      {state === 'manual' && (
        <div className="share-manual">
          <label className="field">
            <span className="field-label">Your browser blocked copying. Copy it from here:</span>
            <input className="text-well" readOnly value={url} onFocus={(e) => e.target.select()} />
          </label>
          <button className="button" onClick={() => setState('idle')}>Close</button>
        </div>
      )}
    </div>
  );
}
