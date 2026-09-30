import { SHOW_HOTSPOT_DEBUG } from '../dev.js';

/**
 * hotspot 위치 확인용 개발 오버레이. 링 = 실제 클릭(hit) 영역 그대로다.
 * 부모 hotspot 박스를 inset:0으로 덮으므로, 링끼리 겹치면 실제로 클릭이 겹친다.
 * 켜는 법은 src/dev.js 참고. 프로덕션 빌드에서는 항상 null.
 */
export default function DebugTag({ id }) {
  if (!SHOW_HOTSPOT_DEBUG) return null;
  return (
    <span className="de-debug-tag">
      <span className="de-debug-ring" />
      <span className="de-debug-label">{id}</span>
    </span>
  );
}
