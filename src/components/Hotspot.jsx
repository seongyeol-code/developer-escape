import DebugTag from './DebugTag.jsx';

export default function Hotspot({ data, stateClass, onClick }) {
  const common = {
    onClick: e => { e.stopPropagation(); onClick(); },
    role: 'button',
    tabIndex: 0,
    'aria-label': data.label,
    onKeyDown: e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick();
      }
    },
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

  if (data.renderAs === 'console') {
    // 벽걸이 관리자 단말기 (CSS로 그림). 크기는 plane 폭 비례라 배경과 함께 스케일된다.
    return (
      <div
        className={`de-hotspot de-hotspot-console ${stateClass || ''}`}
        style={{ left: data.pos.left, top: data.pos.top }}
        {...common}
      >
        <span className="console-unit" aria-hidden="true">
          <span className="console-screen">
            <span className="console-text">SRV-01{'\n'}OVERRIDE{'\n'}AUTH<span className="console-caret" /></span>
          </span>
          <span className="console-led" />
        </span>
        <DebugTag id={data.id} />
      </div>
    );
  }

  if (data.renderAs === 'core') {
    // AI 코어: 배경에 그려진 코어 위에 겹치는 맥동 링. 가운데는 비워 그림을 가리지 않는다.
    return (
      <div
        className={`de-hotspot de-hotspot-core ${stateClass || ''}`}
        style={{ left: data.pos.left, top: data.pos.top }}
        {...common}
      >
        <span className="core-ring" aria-hidden="true" />
        <span className="core-ring core-ring-2" aria-hidden="true" />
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
