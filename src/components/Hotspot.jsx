import DebugTag from './DebugTag.jsx';

export default function Hotspot({ data, stateClass, onClick }) {
  const common = {
    onClick: e => { e.stopPropagation(); onClick(); },
    role: 'button',
    tabIndex: 0,
    'aria-label': data.label,
    onKeyDown: e => e.key === 'Enter' && onClick(),
  };

  if (data.renderAs === 'image') {
    const mobileLeft = data.posMobile?.left ?? data.pos.left;
    return (
      <div
        className={`de-hotspot de-hotspot-image ${stateClass || ''}`}
        style={{
          top: data.pos.top,
          '--keypad-left': data.pos.left,
          '--keypad-left-mobile': mobileLeft,
        }}
        {...common}
      >
        <img src={data.image} alt="" className="keypad-image" draggable={false} />
        <DebugTag id={data.id} />
      </div>
    );
  }

  return (
    <div
      className={`de-hotspot ${stateClass}`}
      style={{ left: data.pos.left, top: data.pos.top }}
      {...common}
    >
      <span className="glow" />
      <span className="shimmer" />
      <DebugTag id={data.id} />
    </div>
  );
}
