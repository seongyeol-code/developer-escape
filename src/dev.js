/**
 * 개발 전용 플래그. 게임 콘텐츠가 아니므로 content.js(SSOT)가 아니라 여기에 둔다.
 *
 * hotspot 디버그 오버레이 켜는 법 (둘 중 하나):
 *   1) 개발 서버 주소에 ?debug 붙이기  → http://localhost:5173/?debug
 *   2) 아래 HOTSPOT_DEBUG를 true로
 *
 * import.meta.env.DEV는 `vite build`에서 false로 치환된다.
 * → 이 값을 켜둔 채 push해도 프로덕션 번들에는 오버레이가 절대 포함되지 않는다.
 */
const HOTSPOT_DEBUG = false;

export const SHOW_HOTSPOT_DEBUG =
  import.meta.env.DEV &&
  (HOTSPOT_DEBUG || new URLSearchParams(window.location.search).has('debug'));
