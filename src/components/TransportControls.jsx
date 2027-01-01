import './TransportControls.css';

const Icon = ({ children }) => <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{children}</svg>;

export function TransportControls({ status, onPlayPause, onStop, onAlign }) {
  const playing = status === 'playing';
  return (
    <div className="transport-pill" role="group" aria-label="Transport">
      <button className="transport-btn" onClick={onStop} disabled={status === 'stopped'} aria-label="Stop" title="Stop">
        <Icon><rect x="3" y="3" width="10" height="10" rx="1" /></Icon>
      </button>
      <button className="transport-btn transport-btn--main" onClick={onPlayPause} aria-label={playing ? 'Pause' : 'Play'} title={`${playing ? 'Pause' : 'Play'} (Space)`}>
        {playing
          ? <Icon><rect x="3" y="2" width="3.5" height="12" rx="1" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" /></Icon>
          : <Icon><polygon points="4,2 14,8 4,14" /></Icon>}
      </button>
      <button className="transport-btn" onClick={onAlign} disabled={!playing} aria-label="Realign all notes" title="Realign: bring all notes back together">
        <Icon><path d="M8 1v14M1.5 5h3.5M3.5 3l2 2-2 2M14.5 11h-3.5M12.5 9l-2 2 2 2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></Icon>
      </button>
    </div>
  );
}
