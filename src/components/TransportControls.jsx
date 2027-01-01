import './TransportControls.css';

const Icon = ({ children }) => <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{children}</svg>;

export function TransportControls({ status, onPlayPause, onStop }) {
  const playing = status === 'playing';
  return (
    <div className="transport-pill" role="group" aria-label="Transport">
      <button className="transport-btn" onClick={onStop} disabled={status === 'stopped'} aria-label="Stop" title="Stop and go back to the start">
        <Icon><rect x="3" y="3" width="10" height="10" rx="1" /></Icon>
      </button>
      <button className="transport-btn transport-btn--main" onClick={onPlayPause} aria-label={playing ? 'Pause' : 'Play'} title={`${playing ? 'Pause' : 'Play'} (Space)`}>
        {playing
          ? <Icon><rect x="3" y="2" width="3.5" height="12" rx="1" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" /></Icon>
          : <Icon><polygon points="4,2 14,8 4,14" /></Icon>}
      </button>
    </div>
  );
}
