import DebugTag from './DebugTag.jsx';

export default function ObjectHotspot({ data, discovered, examined, solved, onClick }) {
  const stateClasses = [
    'de-hotspot',
    'obj-priority',
    discovered ? 'obj-discovered' : 'obj-hidden',
    solved ? 'obj-solved' : '',
  ].filter(Boolean).join(' ');

  return (
    <div
      className={stateClasses}
      style={{ left: data.pos.left, top: data.pos.top }}
      onClick={e => { e.stopPropagation(); onClick(); }}
      role="button"
      tabIndex={0}
      aria-label={solved ? `${data.label} (해결됨)` : discovered ? `${data.label} (조사함)` : data.label}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <DebugTag id={data.id} />
      {discovered && (
        <span className="visual">
          <span className="glow" />
          <span className="shimmer" />
          {examined && (
            <span className={`found-badge${solved ? ' solved' : ''}`}>✓</span>
          )}
        </span>
      )}
    </div>
  );
}
