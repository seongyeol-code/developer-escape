# 개발자의 방탈출 — 설계 & 기술 스펙 (SPEC)

> Claude Code 작업 지침서. 이 문서 + `content.js` 가 프로젝트의 단일 집중 소스(SSOT)다.
> 코드를 짜기 전에 이 문서를 먼저 읽고, 결정 사항을 임의로 바꾸지 말 것.

---

## 1. 한 줄 정의

브라우저에서 돌아가는 2D 방탈출 게임. 플레이어는 **버그를 디버깅**하고 **단서를 추론**해 각 방의 탈출 코드(자릿수 = 그 방의 퍼즐 수)를 알아내 빠져나간다. React(Vite) + Vercel.

## 2. 세계관 (확정 · 변경 금지)

검증 없이 AI를 맹신한 개발자. AI의 잘못된 정보가 모든 시스템에 버그를 심어 문이 잠겼다. 퇴근·잠도 없이 시간 압박이 있다. **배경**: 주인공은 *"과거의 내가 미래의 나를 위해 단서를 문제로 숨겨뒀다"* 는 사실만 기억하고, **무엇·어디에** 숨겼는지는 전혀 기억하지 못한다. 그래서 플레이어는 방을 뒤지고 추론해 자기가 숨긴 단서를 되찾는다. 원하는 건 긴급 탈출뿐인 상황.

이 전제가 두 가지를 정당화한다: 왜 코딩 문제가 방에 널려 있는가(본인이 출제), 왜 추론으로 찾아야 하는가(위치 기억이 지워짐).

## 3. 핵심 게임 루프 — 2층 구조

```
[ 입장 ] → 방 탐색
   │
   ├─ 층1 발견(추론)
   │    Object(examine) 여러 개 조사 → 단서 조각 수집
   │    → Lock(riddle)의 답을 조합·추론해 입력 → 잠물쇠 해제 → Puzzle 공개
   │
   └─ 층2 디버깅(해결)
        공개된 Puzzle 풀기(bugfix / blank / output)
        → reward.digit 획득 → 전자패드 한 자리 채움
   │
[ 방의 모든 자리 완성 ] → 전자패드에 escapeCode 입력 → 다음 방 → ... → 최종 탈출
```

- **추론 깊이 = 중간**: 잠물쇠 riddle의 보통 2개 이상의 Object 단서를 조합해야 답이 나오게 설계한다 (`Lock.needsClues`).
- 단서를 보고도 잠물쇠를 우연히 맞힐 수 있지만, 의도된 경로는 "조사 → 조합 → 추론".

### 3-1. Room 2형 변형 (방마다 다른 매커니즘)

```
[ 입장 ] → 사물 = 곧 퍼즐 (자물쇠 층 없음, Room.hasLocks:false, GameObject.directPuzzleId)
   ├─ 퍼즐 풀기 → 숫자 획득 (자리 번호는 숨김, Room.hidesOrder:true)
   ├─ 순서 메타퍼즐: 코드 첫 줄 주석 + 화이트보드 + 포스트잇을 '합쳐야' 자리 순서가 유일해진다
   └─ 탈출 인터페이스(관리자 콘솔): 모든 모듈 복구 전엔 입력 불가, 3회 연속 실패마다 점증 잠금
```

- 순서 단서 중 **어느 하나도 단독으로 순서를 확정하면 안 된다**. 주석에 자리 번호·전체 순서를 쓰지 말 것.
- 자리 순서가 추론 대상인 방은 대입 공격(n! 조합)을 막기 위해 `room.escape.lockout`을 둔다.

### 3-2. Room 3형 — AI 답 검증

```
[ 입장 ] → 사물 = 곧 퍼즐 (Room 2형과 같은 배선)
   ├─ 퍼즐마다 AI 코어의 답(Puzzle.ai.claim) + 확신도 + 근거(reasoning[])
   │    ├─ [AI 답 승인]: 맞으면 해결 / 틀리면 '맹신' 기록 + 그 퍼즐의 승인 버튼 닫힘
   │    └─ 직접 검증한 출력값 입력: 틀린 AI 답을 그대로 옮겨 적어도 '맹신'
   ├─ 해결 후 '검증 결과: AI 답이 맞았다/틀렸다(실제 n)'로 배움을 닫는다
   └─ 탈출 인터페이스(AI 코어): AI가 '자기가 계산한 코드'를 권한다(aiSuggestion, 함정)
        → 받아들이면 실패 + 맹신. 엔딩은 맹신 횟수로 칭호와 마지막 한 줄이 달라진다
```

- AI 답은 **일부만 틀려야 한다**(현재 5개 중 3개). 전부 틀리면 '다 의심', 전부 맞으면 '다 믿기'로 통과된다.
- 틀린 AI 답은 근거 한 줄이 그럴듯하게 틀려야 한다(실제 흔한 함정: mutable 기본값, aliasing, 제너레이터 소진 등).
- AI 답의 정오는 데이터에 적지 않고 `answers`와 비교해 파생한다.
- 맹신 = 틀린 AI 답을 검증 없이 받아들인 '곳'의 수(퍼즐·탈출 인터페이스 한 곳당 1회). 방을 넘어가도 유지.

## 4. 방 구성 (확정: 3개 방, 테마별 난이도 상향)

| 순서 | 방 | 테마 | 난이도 | 권장 퍼즐 성격 |
|---|---|---|---|---|
| 1 | 워크스페이스 | 인덱스/연산자/off-by-one | 기초 | output·blank 중심 + bugfix 한문 |
| 2 | 서버실 | 재귀/딕셔너리/클로저/정렬 (서버 운영 로직) | 중급 | 사물=퍼즐 5개 + 순서 추론 메타퍼즐 |
| 3 | AI 코어 | 재귀/자료구조/알고리즘 | 상급 | 사물=퍼즐 5개 + AI 답 검증(§3-2) |

- 자릿수 = 그 방 퍼즐 수 (Room 1: 4, Room 2: 5, Room 3: 5). 별도 필드 없이 `escapeCodeOf(room).length`로 파생. 난이도는 방이 높아갈수록 코드 길이·라인 복잡도로 올린다(읽기 난이도 ↑).
- **Room 1은 완전 구현된 골든 레퍼런스** (`content.js` 참고). Room 2·3은 같은 패턴으로 채운다.

## 5. 콘텐츠 데이터 모델

`src/data/content.js` 가 전부다. 스키마는 그 파일의 JSDoc 타입(`GameObject` / `Lock` / `Puzzle` / `Room`)을 따른다. 컴포넌트는 데이터를 **읽어서 렌더링·판정만** 한다 → 로직이나 콘텐츠를 하드코딩하지 말 것.

퍼즐 유형 3종:
- `output` → 코드 출력값 맞히기
- `blank` → 코드 `____` 빈칸 채우기 (강조 표시)
- `bugfix` → 틀린 줄을 올바른 코드로 고쳐 입력
- `Puzzle.answerFormat`: 입력할 답의 형태 `"code"|"output"`. 생략 시 output→output, blank/bugfix→code.
  Room 2처럼 '고친 뒤의 출력값'을 묻는 bugfix/blank는 `"output"` (입력 안내 문구가 이걸로 바뀐다).
- 줄 전체를 고쳐 쓰는 답(콜론 포함 등)도 `answers`에 넣는다.
- `Puzzle.ai = { claim, confidence, reasoning[] }`: AI 코어의 답(Room 3형). 있으면 퍼즐 모달에 AI 응답 패널과
  [AI 답 승인] 버튼이 붙는다. 정오는 `answers`와 비교해 파생(별도 플래그 금지).

채점: `isCorrect(input, answers)` (정규화 = trim + 내부공백 1칸 + 소문자). 답이 여러 표기로 가능하면 `answers` 배열에 모두 넣어 오탈자 방지.

## 6. 상태 모델 (useReducer 권장)

```js
state = {
  screen: 'start' | 'room' | 'win',
  language: 'python',
  currentRoomId: 'workspace',
  examined: Set<objectId>,        // 조사한 사물
  unlockedLocks: Set<lockId>,     // 연 잠물쇠
  revealedPuzzles: Set<puzzleId>, // 공개된 퍼즐 (잠물쇠 해제 시)
  solvedPuzzles: Set<puzzleId>,   // 푼 퍼즐
  hintLevel: { [id]: number },    // 잠물쇠/퍼즐별 현재 힌트 수 (0~3)
  roomCleared: Set<roomId>,
  escapeGuard: { failures, lockLevel, lockedUntil }, // 탈출 코드 연속 실패 잠금 (방 전환 시 초기화)
  blindTrust: Set<puzzleId | 'escape:<roomId>'>,     // AI 맹신 기록 (RESET에서만 초기화 → 엔딩)
}

actions: EXAMINE, OPEN_LOCK(success→reveal puzzle), SOLVE_PUZZLE,
         SHOW_HINT, ENTER_PAD(success→clear room→next), SET_LANGUAGE, RESET,
         ESCAPE_FAIL({ now, lockout })  // now를 액션으로 받아 reducer 순수성 유지
         BLIND_TRUST({ key })            // 같은 key는 한 번만
```

파생값 selector로: `digitsCollected(room, state)`, `escapeCodeOf(room)`(content.js 제공), `isRoomCleared`.

## 7. 폴더 구조

```
developer-escape/
├─ SPEC.md                  ← 이 문서 (Claude Code 컨텍스트)
├─ index.html
├─ package.json             ← npm run dev / build / lint / check
├─ vite.config.js
├─ docs/art/                ← 배경 생성 프롬프트 (room3-aicore.md)
├─ scripts/
│   └─ check-content.mjs    ← content.js 무결성 + hotspot 겹침 검사 (§14)
├─ public/
│   └─ assets/
│       ├─ rooms/room-{roomId}.jpg   ← 방 배경 (반드시 1376x768)
│       └─ objects/keypad.png        ← Room 1 벽 키패드
└─ src/
    ├─ main.jsx
    ├─ App.jsx              ← 화면 라우팅(start/room/win) + reducer 보유, <Room key={room.id}>
    ├─ dev.js               ← 개발 전용 플래그 (hotspot 디버그 오버레이)
    ├─ audio/
    │   ├─ sfx.js           ← Web Audio API 경량 합성 효과음 + 음소거 토글
    │   └─ ambience.js      ← 방별 배경음 합성 (room.ambience가 키)
    ├─ data/
    │   └─ content.js       ← GAME, ROOMS, 헬퍼 (콘텐츠 = 데이터)
    ├─ state/
    │   └─ gameReducer.js   ← 상태/액션/셀렉터 + localStorage 자동 저장/복원
    ├─ components/
    │   ├─ StartScreen.jsx  ← 시작/이어하기 화면
    │   ├─ Room.jsx         ← 방 렌더 + stage/plane + 상단 타이머/노트/음소거 + hotspot 배치
    │   ├─ Hotspot.jsx      ← Lock·탈출 인터페이스(image/console/core) 클릭 영역
    │   ├─ ObjectHotspot.jsx← 사물 클릭 영역 (발견 전 숨김, 해결 배지 구분)
    │   ├─ CoreLight.jsx    ← Room 3 코어 빛: 바로잡은 AI 오답 수(0~3)만큼 불안정해짐
    │   ├─ ExamineModal.jsx ← 사물 조사(단서 텍스트)
    │   ├─ LockModal.jsx    ← 잠물쇠 riddle 입력 + 힌트
    │   ├─ PuzzleModal.jsx  ← 코드 문제 풀기 + 힌트 + 파일명 탭 + 장면 묘사 + AI 응답 패널
    │   ├─ NoteModal.jsx    ← 조사 노트(N): 발견 단서·코드 자리/복구 모듈(첫 줄 주석) 요약
    │   ├─ Keypad.jsx       ← Room 1 물리 키패드 (자릿수는 코드 길이에서 파생, 뻔한 코드엔 이스터에그)
    │   ├─ ConsoleTerminal.jsx ← 터미널형 탈출(Room 2 콘솔·Room 3 코어): 게이트 + 잠금 + AI 제안 함정
    │   ├─ DebugTag.jsx     ← hotspot 실제 hit 영역 표시 (개발 전용)
    │   ├─ OrientationGuard.jsx
    │   └─ CodeBlock.jsx    ← 코드 렌더(빈칸/버그 줄 강조)
    └─ styles/
        └─ theme.css        ← 디자인 토큰(§10) + 좌표계 토큰(§14)
```

기존 단일 파일 프로토타입(`DeveloperEscape.jsx`)을 위 구조로 분해하는 것이 첫 구현 작업.

## 8. 기술 스택 & 의존성

- React 19 + Vite, JavaScript(.jsx). 상태는 `useReducer`.
- `lucide-react` (아이콘). 무거운 게임엔진(Phaser 등) 쓰지 않는다 → 본질이 논리/UI 게임이라 불필요.
- 진행 상태는 `localStorage`에 자동 저장(이어하기 지원, 엔딩 도달 시 자동 삭제). 음소거 설정도 유지.
- 효과음과 방별 배경음은 외부 음원 없이 Web Audio API로 경량 합성 (`src/audio/`).
- 폰트: Space Grotesk(UI) + JetBrains Mono(코드).

## 9. 빌드 · 배포 파이프라인 (VS Code + Claude Code → GitHub → Vercel)

1. **스캐폴딩**: `npm create vite@latest developer-escape -- --template react` → `cd developer-escape` → `npm i lucide-react`
2. **개발**: VS Code에서 Claude Code로 이 SPEC + content.js 기준 구현. `npm run dev` 로 로컬 확인.
3. **GitHub**: `git init` → 첫 커밋 → GitHub에 새 repo 생성 후 `git remote add origin ...` → `git push -u origin main`. 이후 기능 단위로 커밋/푸시.
4. **Vercel 배포**: vercel.com에서 GitHub repo import → 프레임워크 프리셋 **Vite** 자동 감지 → Deploy. 이후 main 푸시마다 자동 재배포.
5. `.gitignore` 에 `node_modules`, `dist` 포함 확인.

> 배포·연동 절차의 최신 세부는 각 서비스 공식 문서 기준으로 확인할 것(버전에 따라 UI가 바뀔 수 있음).

## 10. 아트 · 사이드 방향

- 그림체: 픽셀아트↑, **전명·현실감↓**. 다만 일러스트는 에셋 시스템 완성 후 `public/assets`에 갈아끼운다.
- 색(코드) 비주얼: 전시이 전반 덮인 발광 공간. **청록 = 이상없는 시스템 / 적색 = 버그**로 상태를 색으로 표현. 시그니처 = 가운데 긴급 탈출 전자패드.
- 토큰(theme.css): `--bg:#0c0f14` `--panel:#141a22` `--cyan:#36e0c4` `--alert:#ff5a4d` `--amber:#ffb454` `--ink:#e6edf3` `--muted:#8a96a6`.
- 사이드/타이머는 §11 한판 마일스톤.

## 11. 로드맵 (마일스톤)

- **M1 → 구조화**: 프로토타입을 §7 폴더 구조로 분해. content.js 연결. Room 1 완전 플레이.
- **M2 → 발견 층**: ExamineModal + LockModal + needsClues UX. "조사→조합→해제→공개" 동작.
- **M3 → 방 확장**: Room 2(서버룸), Room 3(AI 코어) 콘텐츠 작성 + 방 전환/최종 탈출.
- **M4 → 난이도/품질**: bugfix 비중·검증 강화, 단계형 힌트 균형, 접근성(키보드/포커스/모바일).
- **M5 → 분위기기**: 일러스트 에셋, 사이드, 긴장용 타이머(실패 없는 분위기형 → 옵션으로 끄는 모드).
- **M6 → 배포**: GitHub + Vercel, README/스크린샷(포트폴리오용).

## 12. 콘텐츠 추가 레시피

- **퍼즐 추가**: 해당 Room의 `puzzles[]`에 `Puzzle` 객체 추가 → 그 퍼즐을 여는 `Lock` 추가(`reveals`로 연결) → 필요한 단서 `Object` 추가(`needsClues`로 연결). 코드/로직 수정 불필요.
- **언어 추가(c/cpp/java)**: 각 `Puzzle.code`·`answers`에 해당 언어 키 채우기. StartScreen에서 잠금 해제. 데이터만 건드린다.
- **방 추가**: `ROOMS`에 `Room` 객체 추가 + `order` 지정. 배경은 `public/assets/rooms/room-{id}.jpg` (1376x768).
- **Room 2형 방**: `hasLocks:false` + 사물마다 `directPuzzleId`. 순서가 추론 대상이면 `hidesOrder:true` + `escape.lockout`.
- **Room 3형 방**: Room 2형 + 퍼즐마다 `ai`. 탈출은 `escape.kind: "core"` + `aiSuggestion: true`.
- **탈출 인터페이스**: `room.escape = { kind, pos, posMobile?, requiresAllSolved?, lockout?, aiSuggestion? }`.
  종류는 `GAME.escapeKinds` (keypad·console·core). 터미널 문구도 거기 데이터로 둔다.
- **배경이 아직 없으면**: 임시 배경 + `room.artPlaceholder: true` (check가 계속 경고). 프롬프트는 `docs/art/`.
- 추가·수정 후엔 항상 `npm run check` (오류 0이어야 커밋).

## 13. 품질 기준 (체크리스트)

- 모든 잠물쇠 riddle의 `needsClues`의 단서만으로 추론 가능해야 한다(외부 지식 비콕 금지).
- 모든 퍼즐에 단계형 힌트 3개, 마지막 힌트는 사실상 정답.
- 채점은 `answers` 배열 + 정규화로 표기 차이를 흡수.
- 모바일 반응형, 키보드 포커스 가능, `prefers-reduced-motion` 존중.
- 콘텐츠는 전부 데이터(content.js). 컴포넌트에 문제 텍스트 하드코딩 금지.
- `npm run check` 오류 0, `npm run lint` 에러 0.

## 14. 좌표계 · hotspot 규칙

- **좌표 = 배경 원본 이미지 기준 %**. `.de-plane`이 배경(1376x768)과 1:1인 평면이고 hotspot은 전부 그 안에 있다.
  창 크기가 달라도 같은 % 좌표는 배경의 같은 지점을 가리킨다.
- `.de-stage`(보이는 창): 이미지보다 좁은 창은 위아래 레터박스, 넓은 창은 `--stage-max-ratio`(2.1)까지 채우고
  위아래를 최대 7.3%씩 자른다. 그보다 넓으면 좌우 필러박스. → 좌표 top은 7.3%~92.7% 안에 둔다.
- **hit 지름** = 원본 기준 `--hit-native`(136px), plane 폭 비례 축소(최소 80px). 겹침 여부가 해상도와 무관하다.
  예외: 이미지 hotspot(Room 1 키패드)은 폭 130px 고정.
- 겹침 검사는 손계산하지 말고 `npm run check`. 좌표계 상수는 theme.css 토큰이 단일 소스.
- **디버그 오버레이**: 개발 서버 주소에 `?debug` (또는 `src/dev.js`의 `HOTSPOT_DEBUG`). 링 = 실제 hit 영역.
  프로덕션 빌드에서는 코드 자체가 제거되므로 켜둔 채 push해도 안전하다.
- 좌표값은 사람이 눈으로 튜닝한 값이 정답이다. 도구·AI가 계산한 값으로 덮어쓰지 않는다.
