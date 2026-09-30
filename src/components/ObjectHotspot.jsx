import DebugTag from './DebugTag.jsx';

export default function ObjectHotspot({ data, discovered, examined, onClick }) {
  return (
    <div
      className={`de-hotspot obj-priority ${discovered ? 'obj-discovered' : 'obj-hidden'}`}
      style={{ left: data.pos.left, top: data.pos.top }}
      onClick={e => { e.stopPropagation(); onClick(); }}
      role="button"
      tabIndex={0}
      aria-label={data.label}
      onKeyDown={e => e.key === 'Enter' && onClick()}
    >
      <DebugTag id={data.id} />
      {discovered && (
        <span className="visual">
          <span className="glow" />
          <span className="shimmer" />
          {examined && <span className="found-badge">✓</span>}
        </span>
      )}
    </div>
  );
}
