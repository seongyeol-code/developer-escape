import { GAME } from '../data/content.js';

/** 배경 이미지 없이도 hotspot 위치를 확인하기 위한 임시 오버레이. GAME.debugMode가 false면 아무것도 렌더링하지 않는다. */
export default function DebugTag({ id }) {
  if (!GAME.debugMode) return null;
  return (
    <span className="de-debug-tag">
      <span className="de-debug-ring" />
      <span className="de-debug-label">{id}</span>
    </span>
  );
}
