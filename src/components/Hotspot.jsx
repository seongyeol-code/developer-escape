export default function Hotspot({ data, stateClass, onClick }) {
  const shared = {
    style: { left: data.pos.left, top: data.pos.top },
    onClick: e => { e.stopPropagation(); onClick(); },
    role: 'button',
    tabIndex: 0,
    'aria-label': data.label,
    onKeyDown: e => e.key === 'Enter' && onClick(),
  };

  if (data.renderAs === 'image') {
    return (
      <div className={`de-hotspot de-hotspot-image ${stateClass || ''}`} {...shared}>
        <img src={data.image} alt="" className="keypad-image" draggable={false} />
      </div>
    );
  }

  return (
    <div className={`de-hotspot ${stateClass}`} {...shared}>
      <span className="glow" />
      <span className="shimmer" />
    </div>
  );
}
