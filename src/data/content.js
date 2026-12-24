/**
 * 개발자의 방탈출 — 콘텐츠 데이터 모델 (content.js)
 * =========================================================================
 * 이 파일이 게임의 "뇌"다. 컴포넌트는 이 데이터를 읽어서 렌더링/판정만 한다.
 * 문제·단서·방을 추가하는 일 = 이 파일에 객체 한 덩이 추가하는 일.
 * Claude Code에게: 아래 타입 정의(JSDoc)를 그대로 따라 콘텐츠를 채워라.
 *
 * 핵심 루프(2층):
 *   층1 발견(추론):  Object(examine)들에서 단서 조각을 모은다
 *                  → Lock(riddle)의 답을 추론해 입력 → 잠물쇠 해제 → Puzzle 공개
 *   층2 디버깅(해결): 공개된 Puzzle을 푼다(버그픽스/빈칸/출력)
 *                  → reward.digit 획득 → 전자패드 한 자리 채움
 *   방의 모든 자리를 채우면 escapeCode 완성 → 전자패드 입력 → 다음 방
 * =========================================================================
 */

/**
 * @typedef {Object} GameObject  // 층1: 조사 가능한 사물(단서 소스)
 * @property {string} id
 * @property {string} label                 // 화면 표시 이름 (예: "메인 모니터")
 * @property {{left:string, top:string}} pos // 방 내 위치 (%)
 * @property {string} examine                // 조사 시 보이는 텍스트(주인공의 필기/단서)
 * @property {string|null} directPuzzleId    // 자물쇠 없이 사물이 곧바로 퍼즐로 이어지는 방(Room2형)에서
 *                                           // 열릴 Puzzle id. 조사만 하는 사물은 null.
 *
 * @typedef {Object} Lock  // 층1: 추론 게이트 (조합한 단서로 답을 도출)
 * @property {string} id
 * @property {string} label
 * @property {{left:string, top:string}} pos
 * @property {string} riddle                 // 추론 질문
 * @property {string[]} needsClues           // 풀려면 봐야 하는 GameObject ids (UX 가이드/검증)
 * @property {string[]} answers              // 허용 답안(정규화 비교)
 * @property {string[]} hints                // 단계형 힌트 2개
 * @property {string} reveals                // 열리면 공개되는 Puzzle id
 *
 * @typedef {Object} Puzzle  // 층2: 코드 문제
 * @property {string} id
 * @property {string} label
 * @property {'output'|'blank'|'bugfix'} type
 * @property {string} prompt
 * @property {Object<string,string>} code    // 언어별 코드. blank는 ____로 빈칸 표시
 * @property {Object<string,string[]>} answers // 언어별 허용 답안
 * @property {string[]} hints                // 단계형 힌트 3개 (마지막은 사실상 정답)
 * @property {{position:number, digit:string}} reward // 전자패드 자리(1~)와 숫자
 * @property {"code"|"output"} [answerFormat] // 입력할 답의 형태. 생략 시 output→"output", blank/bugfix→"code".
 *                                           // Room2처럼 고친 뒤 출력값을 묻는 bugfix/blank는 "output".
 * @property {string} [fileName]             // 파일명 스타일 이름(예: "init_config.py").
 *                                           // Room2형에서 '만든 순서'를 추론하게 하는 단서.
 * @property {AiClaim} [ai]                  // AI 코어가 내놓은 답(Room3형). 있으면 퍼즐 모달에 AI 응답 패널과
 *                                           // [AI 답 승인] 버튼이 붙는다.
 *
 * @typedef {Object} AiClaim
 * @property {string} claim                  // AI가 주장하는 출력값. 맞는지 여부는 answers와 비교해 '파생'한다 —
 *                                           // 별도의 정오 플래그를 두지 않는다(두 값이 어긋날 수 있으므로).
 * @property {number} confidence             // 표시용 확신도(%). 틀린 답도 똑같이 높게 — 그게 이 방의 주제다.
 * @property {string[]} reasoning            // AI의 근거, 한 줄씩. 틀린 답이면 이 중 어딘가가 틀렸다.
 *
 * @typedef {Object} Room
 * @property {string} id
 * @property {string} name
 * @property {string} theme                  // 한 줄 테마/난이도 라벨
 * @property {number} order                  // 진행 순서
 * @property {string} intro                  // 입장 시 내레이션
 * @property {boolean} hasLocks              // false면 자물쇠 층 없음 → 사물 클릭이 곧 퍼즐(Room2형)
 * @property {string[]} orderHintObjects     // 자리 '순서'를 알려주는 GameObject id들. 없으면 빈 배열.
 * @property {string} ambience              // 배경음. audio/ambience.js AMBIENCES의 키
 * @property {EscapeConfig} [escape]         // 탈출 인터페이스. 생략 시 GAME.defaultEscapeKind + 기본 위치.
 * @property {boolean} [artPlaceholder]      // true = 배경이 임시 이미지(좌표도 임시). check가 경고한다.
 * @property {boolean} [hidesOrder]          // true면 퍼즐 성공 메시지에서 전자패드 자리 번호를 감춘다.
 *                                           // (순서 자체가 추론 대상인 방에서 정답 화면이 힌트를 흘리지 않도록). 기본 false.
 * @property {GameObject[]} objects
 * @property {Lock[]} locks
 * @property {Puzzle[]} puzzles
 *
 * @typedef {Object} EscapeConfig
 * @property {"keypad"|"console"|"core"} [kind] // GAME.escapeKinds의 키
 * @property {{left:string, top:string}} [pos]
 * @property {{left:string}} [posMobile]     // 900px 이하 전용. 생략 시 pos
 * @property {boolean} [requiresAllSolved]   // true면 방의 퍼즐을 다 풀어야 코드 입력을 받는다
 * @property {{maxFailures:number, seconds:number[]}} [lockout] // 연속 실패 maxFailures회마다 잠금.
 *                                           // n번째 잠금 = seconds[n] (마지막 값에서 고정)
 * @property {boolean} [aiSuggestion]        // true면 터미널에서 AI가 '자기가 계산한 코드'를 권한다.
 *                                           // = 퍼즐들의 ai.claim을 자리 순서로 이은 값(함정). 받아들이면 맹신.
 */

export const GAME = {
  title: "개발자의 방탈출",
  subtitle: "Developer's Escape",
  languages: [
    { id: "python", label: "Python", available: true },
    { id: "c",      label: "C",      available: false },
    { id: "cpp",    label: "C++",    available: false },
    { id: "java",   label: "Java",   available: false },
  ], // MVP는 python만 활성
  defaultLanguage: "python",
  // 탈출 인터페이스 종류. 방은 room.escape.kind로 하나를 고르고, 생략하면 defaultEscapeKind.
  // 방마다 다른 인터페이스 = 방의 시각적 정체성 (Room 1 개인 백업 키패드 → Room 2 시스템 관리자 콘솔).
  escapeKinds: {
    keypad: {
      label: "탈출 패드",
      slotLabel: "전자패드", // 퍼즐 정답 메시지의 'OO n번째 자리'
      renderAs: "image",
      image: "/assets/objects/keypad.png",
      // 방이 escape.pos를 주지 않을 때의 위치 (Room 1 손 튜닝 값 — 임의 변경 금지)
      defaultPos: { left: "3.55%", top: "32%" },
      // 900px 이하(모바일 가로)에서 벽 원목 기둥에 맞춘 left 오버라이드. top은 breakpoint 무관하게 고정.
      defaultPosMobile: { left: "5%" },
      // 이스터에그: 뻔한 코드를 넣으면 과거의 내가 핀잔을 준다. 채점에는 영향 없음(항상 오답).
      // ⚠️ 정답의 숫자·자리·크기를 암시하는 문구 금지. 실제 탈출 코드와 겹치면 check가 오류로 잡는다.
      easterEggs: {
        "0000": "과거의 나: 0000? 초기 비밀번호를 그대로 뒀을 것 같아?",
        "1234": "과거의 나: 1234? 내가 그렇게 허술했을 것 같아?",
        "0404": "과거의 나: 404, 비밀번호를 찾을 수 없음. 웃으라고 넣었다.",
      },
    },
    console: {
      label: "관리자 콘솔",
      renderAs: "console", // 벽걸이 단말기 — 이미지 에셋 없이 CSS로 그린다
      slotLabel: "오버라이드 코드",
      // 터미널 모달 상단 문구. {len} = 탈출 코드 자릿수
      terminal: {
        title: "srv-room-01 · admin console",
        command: "$ sudo door-override --unlock",
        intro: "[auth] 비상 도어 오버라이드. 복구된 모듈의 출력값 {len}자리로 인증한다.",
        tag: "auth",      // 로그 줄 머리표
        prompt: "override",
        listLabel: "복구된 모듈",
        gated: "복구되지 않은 모듈이 {left}개 남았다. 전부 복구해야 오버라이드할 수 있다.",
        success: "✓ 인증 성공. 비상 도어 락 해제 중…",
      },
    },
    core: {
      label: "AI 코어",
      renderAs: "core", // 배경에 그려진 코어 위에 겹치는 맥동 링 (CSS)
      slotLabel: "출구 코드",
      terminal: {
        title: "ai-core · exit control",
        command: "> core.release(door=\"exit\")",
        intro: "[core] 출구 봉인 해제에는 검증된 출력값 {len}자리가 필요합니다.",
        tag: "core",
        prompt: "exit",
        listLabel: "검증된 모듈",
        gated: "검증되지 않은 모듈이 {left}개 남았습니다. 전부 검증해야 출구를 열 수 있습니다.",
        success: "✓ 검증된 코드입니다. 출구 봉인을 해제합니다…",
        theme: "core",
        // aiSuggestion이 켜진 방에서 AI가 권하는 말. {code} = AI 제안 코드
        suggestion: "검증은 시간 낭비입니다. 제가 이미 계산해 두었습니다: {code}",
      },
    },
  },
  defaultEscapeKind: "keypad",
  // 퍼즐 채점 피드백 문구
  feedback: {
    outputExpected: "이 문제는 고친 코드가 아니라 실행 결과(출력 숫자)를 입력해야 한다.",
    wrongCode: "코드가 시스템에 거부된다. 다시 확인하거나 힌트를 펼쳐라.",
    wrongOutput: "출력값이 맞지 않는다. 실행 흐름을 다시 따라가거나 힌트를 펼쳐라.",
    aiCopiedWrong: "AI 답과 똑같은 값이다. 근거를 한 줄씩 직접 따라가 봤나?",
    aiApprovedWrong: "AI 답을 그대로 적용했더니 테스트가 깨졌다. 근거 어딘가가 틀렸으니 직접 따라가 봐라.",
  },
  // 상단 조사 노트(수집한 단서·복구 현황 요약) 문구
  notes: {
    title: "조사 노트",
    digitsTitle: "확보한 코드 자리",
    modulesTitle: "복구한 모듈 (자리 순서 미정)",
    cluesTitle: "발견한 단서 메모",
    emptyDigits: "아직 해결한 코드 퍼즐이 없다.",
    emptyClues: "아직 발견한 단서 메모가 없다. 방 안을 조사해 단서를 모아라.",
    orderHint: "자리 순서가 숨겨진 방이다. 각 모듈의 첫 줄 주석과 발견한 단서 메모를 합쳐 순서를 추론하라.",
  },
  // 탈출 성공 화면. 본문은 제목("문이 열렸다.") 바로 뒤에 이어 읽히므로 문 이야기를 반복하지 않는다. {left} = 안 풀고 지나온 퍼즐 수,
  // {n} = AI 맹신 횟수, {traps} = 틀린 AI 답의 총수
  ending: {
    eyebrow: "탈출 성공",
    title: "문이 열렸다.",
    body: "망가진 코드도 모두 고쳤으니, 이제 집에 갈 수 있다.",
    // Room 1은 코드를 직접 입력해 건너뛸 수 있다(의도된 설계) → 안 푼 퍼즐이 있으면 body 대신 이 문구
    bodySkipped: "하지만 풀지 않은 버그 {left}개는 아직 그 방에 남아 있다.",
    closing: "다음에는 AI가 준 답을 한 번 더 검증하자.", // AI 검증 퍼즐이 하나도 없을 때
    stats: {
      time: "탈출 시간",
      puzzles: "해결한 코드",
      hints: "사용한 힌트",
      blindTrust: "AI 맹신",
    },
    // AI 맹신 횟수별 칭호(title)와 마지막 한 줄(text): n 이상인 min 중 가장 큰 구간을 쓴다. tone = 글자색(good/warn/bad)
    verdicts: [
      { min: 0, tone: "good", title: "검증하는 개발자", text: "AI가 자신 있게 내민 틀린 답 {traps}개를 하나도 그냥 믿지 않았다." },
      { min: 1, tone: "warn", title: "반쯤 믿은 개발자", text: "AI의 틀린 답 {traps}개 중 {n}개를 그대로 믿었다. 다음에는 근거부터 한 줄씩 따라가 보자." },
      { min: 3, tone: "bad", title: "복붙 개발자", text: "AI의 틀린 답 {traps}개 중 {n}개를 그대로 믿었다. 탈출은 했지만, 갇혔던 이유를 또 반복할 뻔했다." },
    ],
  },
  premise:
    "AI가 준 코드를 확인도 하지 않고 그대로 썼다. 그 코드가 시스템 곳곳에 버그를 심었고, 결국 문까지 잠겨 버렸다.\n\n" +
    "과거의 나는 이런 날이 올 줄 알았는지, 미래의 나를 위해 단서를 문제로 숨겨 두었다. " +
    "하지만 무엇을 어디에 숨겼는지는 전혀 기억나지 않는다.\n\n" +
    "방을 뒤져 단서를 찾고, 망가진 코드를 고쳐 탈출 코드를 완성하자.",
};

/** @type {Room[]} */
export const ROOMS = [
  // =======================================================================
  //  ROOM 1 — 워크스페이스 (완전 구현된 골든 레퍼런스)
  //  테마: 기초 · 변수/인덱스/연산자/off-by-one
  //  탈출 코드: 7 3 1 9  (각 puzzle.reward.digit 을 position 순으로)
  // =======================================================================
  {
    id: "workspace",
    name: "워크스페이스",
    theme: "기초 · 인덱스 / 연산자 / off-by-one",
    order: 1,
    hasLocks: true,
    orderHintObjects: [],
    ambience: "nightOffice",
    intro:
      "익숙한 내 자리다. 모니터는 마지막 화면에서 멈춰 있고, 책장과 화이트보드에는 내 필기가 그대로 남아 있다.\n\n" +
      "내가 숨겨 둔 단서도 이 방 어딘가에 있을 것이다.",

    objects: [
      {
        id: "obj_monitor",
        label: "메인 모니터",
        pos: { left: "30%", top: "50%" },
        directPuzzleId: null,
        examine:
          "마지막 커밋 메시지: \"fix: 끝 인덱스 빼먹었다 (off-by-one)\". " +
          "그 아래 테스트 데이터: 길이 5짜리 배열.",
      },
      {
        id: "obj_bookshelf",
        label: "책장",
        pos: { left: "92%", top: "55%" },
        directPuzzleId: null,
        examine:
          "「알고리즘」 책 여백 메모: \"인덱스는 0부터. 길이 n 배열의 마지막 인덱스는 n-1.\" " +
          "그리고 'Queue' 책에만 낡은 책갈피가 꽂혀 있다.",
      },
      {
        id: "obj_whiteboard",
        label: "화이트보드",
        pos: { left: "52%", top: "30%" },
        directPuzzleId: null,
        examine:
          "한가득 적힌 메모: \"리스트 [10, 20, 30, 40]. 30은 몇 번 인덱스에 있더라?\"",
      },
      {
        id: "obj_calendar",
        label: "벽 달력",
        pos: { left: "14%", top: "35%" },
        directPuzzleId: null,
        examine:
          "한 날짜에 동그라미. 옆에 빨간 필기로: \"몫만 필요할 때 / 말고 // 를 써라. 자꾸 까먹지 말라.\"",
      },
    ],

    locks: [
      {
        id: "lock_A",
        label: "잠긴 서랍",
        pos: { left: "50.8%", top: "83.5%" },
        riddle:
          "길이 5짜리 배열의 '마지막 인덱스' 숫자를 입력하라. (모니터와 책장의 메모를 떠올려라)",
        needsClues: ["obj_monitor", "obj_bookshelf"],
        answers: ["4"],
        hints: [
          "인덱스는 0부터 센다.",
          "길이 n 배열의 마지막 인덱스는 n-1."
        ],
        reveals: "pz_offbyone",
      },
      {
        id: "lock_B",
        label: "서버 단말기 잠금",
        pos: { left: "78%", top: "62%" },
        riddle:
          "달력 메모가 가리키는 '정수 나눗셈(몫)' 연산자를 그대로 입력하라.",
        needsClues: ["obj_calendar"],
        answers: ["//"],
        hints: [
          "그냥 / 는 실수(2.0)를 만든다.",
          "달력에 빨간 필기로 적힌 그 연산자다."
        ],
        reveals: "pz_intdiv",
      },
      {
        id: "lock_C",
        label: "숨겨진 노트",
        pos: { left: "60%", top: "75%" },
        riddle:
          "리스트 [10, 20, 30, 40]에서 30의 인덱스 숫자를 입력하라.",
        needsClues: ["obj_whiteboard", "obj_bookshelf"],
        answers: ["2"],
        hints: [
          "인덱스는 0부터: 10→0, 20→1 ...",
          "10은 0번, 20은 1번 인덱스다."
        ],
        reveals: "pz_index",
      },
      {
        id: "lock_D",
        label: "사물 금고",
        pos: { left: "78%", top: "30%" },
        riddle:
          "내가 가장 자주 디버깅하는 자료구조 'Queue'의 글자 수를 입력하라.",
        needsClues: ["obj_bookshelf"],
        answers: ["5"],
        hints: [
          "책장에서 책갈피가 꽂힌 그 책 이름이다.",
          "Q-u-e-u-e, 한 글자씩 세어봐."
        ],
        reveals: "pz_method",
      },
    ],

    puzzles: [
      {
        id: "pz_offbyone",
        label: "버그: 배열 합",
        type: "bugfix",
        prompt:
          "배열 전체의 합이 19여야 하는데 14가 나온다. 틀린 줄을 찾아 올바른 코드로 고쳐 입력하라.",
        code: {
          python:
            "def total(arr):\n    s = 0\n    for i in range(len(arr) - 1):\n        s += arr[i]\n    return s\n\nprint(total([4, 2, 7, 1, 5]))",
        },
        answers: {
          python: [
            "for i in range(len(arr))",
            "for i in range(len(arr)):",
            "range(len(arr))",
            "for i in range(0, len(arr))",
            "for i in range(0, len(arr)):",
          ],
        },
        hints: [
          "range(len(arr) - 1)은 마지막 원소를 빼먹는다.",
          "마지막 인덱스까지 돌려면 range가 len(arr)까지 가야 한다.",
          "세 번째 줄을 for i in range(len(arr)): 로 고쳐 입력하라.",
        ],
        reward: { position: 1, digit: "7" },
      },
      {
        id: "pz_intdiv",
        label: "빈칸: 정수 나눗셈",
        type: "blank",
        prompt: "결과가 2(정수)가 나오도록 빈칸에 들어갈 연산자를 입력하라.",
        code: {
          python:
            "def divide(a, b):\n    return a ____ b\n\nprint(divide(10, 5))   # 결과: 2",
        },
        answers: { python: ["//"] },
        hints: [
          "/ 를 쓰면 2.0(실수)이 나온다.",
          "파이썬에는 몫만 정수로 구하는 나눗셈 연산자가 따로 있다.",
          "빈칸에 정수 나눗셈 연산자 // 를 입력하라.",
        ],
        reward: { position: 2, digit: "3" },
      },
      {
        id: "pz_index",
        label: "출력: 인덱싱",
        type: "output",
        prompt: "이 코드의 출력값은?",
        code: {
          python: "nums = [10, 20, 30, 40]\nprint(nums[2] - nums[0])",
        },
        answers: { python: ["20"] },
        hints: [
          "인덱스는 0부터 시작하므로 nums[2]는 3번째 원소, nums[0]은 1번째 원소다.",
          "nums[2]는 30이고, nums[0]은 10이다.",
          "30 - 10 의 결과인 20 을 입력하라.",
        ],
        reward: { position: 3, digit: "1" },
      },
      {
        id: "pz_method",
        label: "버그: 메서드 호출",
        type: "bugfix",
        prompt:
          "이름을 대문자로 바꿔 인사해야 하는데 변환이 안 된다. 틀린 부분을 고쳐 입력하라.",
        code: {
          python:
            'name = "neo"\ngreeting = "HELLO, " + name.upper\nprint(greeting)',
        },
        answers: {
          python: [
            "name.upper()",
            '"HELLO, " + name.upper()',
            'greeting = "HELLO, " + name.upper()',
            "'HELLO, ' + name.upper()",
            "greeting = 'HELLO, ' + name.upper()",
          ],
        },
        hints: [
          "upper는 '메서드'다. 그냥 이름만 쓰면 함수 자체를 가리킨다.",
          "메서드는 ()를 붙여 '호출'해야 실행된다.",
          "name.upper() 처럼 괄호를 붙여 입력하라.",
        ],
        reward: { position: 4, digit: "9" },
      },
    ],
  },

  // =======================================================================
  //  ROOM 2 — 서버실 (자물쇠 없음: 사물 = 곧 퍼즐)
  //  테마: 중급 · 서버 운영 로직 (재귀/딕셔너리/함수)
  //  탈출 코드: 3 7 2 8 5  (각 puzzle.reward.position 순서로 reward.digit)
  //  순서 메타퍼즐 (120가지 배열 중 1개로 좁혀지는 구조):
  //    - 코드 첫 줄 주석: config가 맨 앞, config < users, logs < cache       → 단독으론 12가지
  //    - 화이트보드 화살표: users → logs, cache → queue                       → 단독으론 30가지
  //    - 포스트잇: init_ 이 맨 앞 + "주석과 화이트보드를 맞춰 봐라"
  //    주석 + 화이트보드를 합쳐야 config→users→logs→cache→queue 로 유일해진다.
  //    ⚠️ 주석에 자리 번호("module 1" 등)나 전체 순서를 직접 쓰면 메타퍼즐이 무력화된다.
  // =======================================================================
  {
    id: "serverroom",
    name: "서버실",
    theme: "중급 · 서버 운영 로직 (재귀/딕셔너리/함수)",
    order: 2,
    hasLocks: false,
    orderHintObjects: ["obj_flow_whiteboard", "obj_rack_memo"],
    hidesOrder: true, // 자리 순서 자체가 추론 대상이라 정답 메시지에 "n번째 자리"를 노출하지 않는다.
    escape: {
      kind: "console",
      pos: { left: "78%", top: "60%" }, // 오른쪽 뒷벽 앰버등 아래 벽면 (기존 키패드 자리 그대로)
      // 숫자 5개가 전부 다르면 순서 조합은 5! = 120개뿐 → 무제한 입력이면 순서 추론을 건너뛰고
      // 대입으로 뚫린다. 모듈을 다 복구해야 입력을 받고, 연속 실패 시 점점 길게 잠근다.
      requiresAllSolved: true,
      lockout: { maxFailures: 3, seconds: [15, 30, 60] },
    },
    ambience: "deadServer",
    intro:
      "쿨링팬이 멈춘 서버실은 덥고 조용하다. 여기에는 자물쇠가 없다. 대신 시스템마다 돌아가던 프로그램이 멈춰 있고, " +
      "각 프로그램의 마지막 실행 결과가 탈출 코드 한 자리가 된다.\n\n" +
      "자리 순서는 내가 이 시스템들을 만든 순서와 같다. 분명 어딘가에 적어 두었을 것이다.",

    objects: [
      {
        id: "obj_rack_config",
        label: "설정 서버 랙",
        pos: { left: "10%", top: "22%" },
        directPuzzleId: "pz_init_config",
        examine:
          "랙 맨 위 칸의 설정 서버. 콘솔에 init_config.py 가 멈춘 채 떠 있다. 마지막 실행 결과는 화면에서 지워져 있다.",
      },
      {
        id: "obj_rack_users",
        label: "유저 로더 단말기",
        pos: { left: "10%", top: "65%" },
        directPuzzleId: "pz_load_users",
        examine:
          "유저 동기화를 돌리던 단말기. load_users.py 가 응답 없이 멈춰 있고 팬 소리만 크게 돈다.",
      },
      {
        id: "obj_rack_logs",
        label: "로그 모니터",
        pos: { left: "35%", top: "30%" },
        directPuzzleId: "pz_process_logs",
        examine:
          "로그 집계 화면. process_logs.py 가 마지막 출력 직전에 얼어 있다.",
      },
      {
        id: "obj_rack_cache",
        label: "캐시 노드",
        pos: { left: "35%", top: "68%" },
        directPuzzleId: "pz_cleanup_cache",
        examine:
          "캐시 노드의 정비 콘솔. cleanup_cache.py 가 편집 중인 상태로 남아 있다. 한 줄이 비어 있다.",
      },
      {
        id: "obj_rack_queue",
        label: "큐 디스패치 패널",
        pos: { left: "88%", top: "45%" },
        directPuzzleId: "pz_dispatch_queue",
        examine:
          "작업 큐 패널. dispatch_queue.py 가 뭔가 잘못된 순서로 작업을 뱉다가 멈췄다.",
      },
      {
        id: "obj_flow_whiteboard",
        label: "배선 화이트보드",
        pos: { left: "70%", top: "38%" },
        directPuzzleId: null,
        examine:
          "벽에 걸린 화이트보드. 모듈 이름과 화살표가 엉켜 있고, 누가 급하게 지우다 만 흔적이 있다.\n\n" +
          "    users → logs\n" +
          "    cache → queue\n" +
          "    config → ▒▒▒▒ (번져서 안 읽힌다)\n" +
          "    logs → ▒▒▒▒ (번져서 안 읽힌다)\n\n" +
          "귀퉁이의 작은 글씨: \"A → B = A를 먼저 만들고, 그 위에 B를 만들었다.\"",
      },
      {
        id: "obj_rack_memo",
        label: "랙 옆 포스트잇",
        pos: { left: "8.3%", top: "43%" },
        directPuzzleId: null,
        examine:
          "랙 옆면에 붙은 포스트잇. 앞면엔 누가 휘갈긴 경고가 있다. \"CHECK FAN ARRAY 2 - URGENT.\"\n" +
          "뒤집어 보니 익숙한 내 글씨다.\n\n" +
          "\"init_ 으로 시작하는 건 언제나 제일 먼저 만든다. 나머지 순서가 기억 안 나면 각 파일 첫 줄 주석과 " +
          "화이트보드 화살표를 같이 봐라. 한쪽만 봐서는 안 풀린다. 둘을 맞춰 봐라.\"",
      },
    ],

    // 이 방은 자물쇠 층이 없다 — 사물 클릭이 곧 퍼즐이다.
    locks: [],

    puzzles: [
      {
        id: "pz_init_config",
        fileName: "init_config.py",
        label: "설정 병합",
        type: "output",
        prompt:
          "설정 기본값에 사용자 설정을 병합하고, 그 위에 프로파일을 한 번 더 얹는다. 이 코드의 출력값은?",
        code: {
          python:
            "# 설정 로더. 다른 모듈은 전부 이 설정을 읽고 나서야 뜬다.\n" +
            "\n" +
            "DEFAULTS = {\"retries\": 1, \"timeout\": 5, \"pool_size\": 2}\n" +
            "\n" +
            "\n" +
            "def merge_config(base, override):\n" +
            "    merged = dict(base)\n" +
            "    for key, value in override.items():\n" +
            "        if key in merged:\n" +
            "            merged[key] = value\n" +
            "        else:\n" +
            "            merged.setdefault(key, value)\n" +
            "    return merged\n" +
            "\n" +
            "\n" +
            "def apply_profile(config, profile):\n" +
            "    result = dict(config)\n" +
            "    for key in profile:\n" +
            "        result[key] = result.get(key, 0) + profile[key]\n" +
            "    return result\n" +
            "\n" +
            "\n" +
            "user_config = {\"retries\": 2, \"workers\": 4}\n" +
            "staging_profile = {\"retries\": 1, \"pool_size\": 1}\n" +
            "\n" +
            "config = merge_config(DEFAULTS, user_config)\n" +
            "config = apply_profile(config, staging_profile)\n" +
            "\n" +
            "print(config[\"retries\"])",
        },
        answers: { python: ["3"] },
        hints: [
          "merge_config 가 먼저 돌고, 그 결과에 apply_profile 이 한 번 더 얹힌다. 두 함수를 순서대로 따라가라.",
          "merge_config 에서 retries 는 이미 있는 키라 override 값 2로 덮인다. workers 만 새 키로 추가된다.",
          "apply_profile 은 덮어쓰지 않고 기존 값에 더한다. retries = 2 + 1.",
        ],
        reward: { position: 1, digit: "3" },
      },
      {
        id: "pz_load_users",
        fileName: "load_users.py",
        label: "페이지 수집",
        type: "bugfix",
        answerFormat: "output",
        prompt:
          "유저를 페이지 단위로 모아 총 인원을 세야 하는데, 실행하면 끝없이 자기 자신만 부르다가 RecursionError 로 죽는다. 어디가 잘못됐는지 찾아 머릿속으로 고친 뒤, 고친 코드가 출력할 숫자를 입력하라.",
        code: {
          python:
            "# 유저 로더. 설정 파일을 읽을 수 있게 된 다음에야 만들 수 있었다.\n" +
            "\n" +
            "PAGES = {\n" +
            "    1: [\"ann\", \"bob\", \"cat\"],\n" +
            "    2: [\"dan\", \"eve\"],\n" +
            "    3: [\"fay\", \"gus\"],\n" +
            "    4: [],\n" +
            "}\n" +
            "\n" +
            "\n" +
            "def fetch_page(page):\n" +
            "    return PAGES.get(page, [])\n" +
            "\n" +
            "\n" +
            "def collect_users(page, seen):\n" +
            "    users = fetch_page(page)\n" +
            "    if not users:\n" +
            "        return seen\n" +
            "    seen = seen + users\n" +
            "    return collect_users(page, seen)\n" +
            "\n" +
            "\n" +
            "print(len(collect_users(1, [])))",
        },
        answers: { python: ["7"] },
        hints: [
          "재귀가 다음 단계로 넘어가려면 자기를 부를 때 인자가 달라져야 한다. 지금 이 함수는 무엇을 바꾸며 자기를 부르고 있나?",
          "collect_users 는 같은 page 로 자기를 다시 부른다. 영원히 1페이지만 읽는다. page 가 앞으로 나아가야 4번 빈 페이지에서 멈춘다.",
          "page + 1 로 고치면 1~3페이지가 모두 모인다. 3 + 2 + 2 명.",
        ],
        reward: { position: 2, digit: "7" },
      },
      {
        id: "pz_process_logs",
        fileName: "process_logs.py",
        label: "로그 레벨 집계",
        type: "output",
        prompt:
          "쌓인 로그의 레벨을 세어 '2번 이상 나온 레벨이 몇 종류인지' 출력한다. 이 코드의 출력값은?",
        code: {
          python:
            "# 로그 레벨 집계기. 급하게 짜느라 언제 만들었는지 적어두지 못했다.\n" +
            "\n" +
            "LOG_LINES = [\n" +
            "    \"INFO  boot ok\",\n" +
            "    \"WARN  pool low\",\n" +
            "    \"ERROR db timeout\",\n" +
            "    \"INFO  retry scheduled\",\n" +
            "    \"ERROR db timeout\",\n" +
            "    \"DEBUG cache warm\",\n" +
            "]\n" +
            "\n" +
            "\n" +
            "def make_counter():\n" +
            "    counts = {}\n" +
            "\n" +
            "    def record(level):\n" +
            "        counts[level] = counts.get(level, 0) + 1\n" +
            "        return counts\n" +
            "\n" +
            "    return record\n" +
            "\n" +
            "\n" +
            "def parse_level(line):\n" +
            "    return line.split()[0]\n" +
            "\n" +
            "\n" +
            "record = make_counter()\n" +
            "table = {}\n" +
            "for line in LOG_LINES:\n" +
            "    table = record(parse_level(line))\n" +
            "\n" +
            "repeated = 0\n" +
            "for level, n in table.items():\n" +
            "    if n >= 2:\n" +
            "        repeated += 1\n" +
            "\n" +
            "print(repeated)",
        },
        answers: { python: ["2"] },
        hints: [
          "make_counter 가 돌려주는 record 는 바깥의 counts 딕셔너리를 계속 기억한다(클로저). 호출할 때마다 같은 딕셔너리에 쌓인다.",
          "각 줄의 첫 단어가 레벨이다. INFO, WARN, ERROR, INFO, ERROR, DEBUG 를 세어보라.",
          "INFO 2회, ERROR 2회, WARN 1회, DEBUG 1회. 2회 이상인 레벨이 몇 '종류'인지 묻고 있다.",
        ],
        reward: { position: 3, digit: "2" },
      },
      {
        id: "pz_cleanup_cache",
        fileName: "cleanup_cache.py",
        label: "캐시 정리",
        type: "blank",
        answerFormat: "output",
        prompt:
          "빈칸을 채우면 정상 동작한다. 빈칸을 채웠을 때 이 코드가 출력할 숫자를 입력하라.",
        code: {
          python:
            "# 캐시 정리기. 로그 집계가 너무 느려서, 집계 결과를 담아둘 캐시를 그 뒤에 붙였다.\n" +
            "\n" +
            "user_cache = {\n" +
            "    \"u1\": {\"hits\": 5, \"stale\": False},\n" +
            "    \"u2\": {\"hits\": 3, \"stale\": True},\n" +
            "    \"u3\": {\"hits\": 9, \"stale\": False},\n" +
            "    \"u4\": {\"hits\": 4, \"stale\": True},\n" +
            "    \"u5\": {\"hits\": 1, \"stale\": False},\n" +
            "}\n" +
            "\n" +
            "\n" +
            "def evict_stale(cache):\n" +
            "    return {k: v for k, v in cache.items() if not v[\"stale\"]}\n" +
            "\n" +
            "\n" +
            "def total_hits(cache):\n" +
            "    total = 0\n" +
            "    for key in cache:\n" +
            "        entry = cache[key]\n" +
            "        total ____ entry[\"hits\"]\n" +
            "    return total\n" +
            "\n" +
            "\n" +
            "live = evict_stale(user_cache)\n" +
            "print(total_hits(live) - 7)",
        },
        answers: { python: ["8"] },
        hints: [
          "evict_stale 이 먼저 stale 항목을 걸러낸다. total_hits 는 걸러지고 남은 것만 본다.",
          "빈칸은 total 에 각 항목의 hits 를 누적하는 자리다. 살아남는 건 u1, u3, u5.",
          "5 + 9 + 1 = 15. 마지막 줄에서 7을 뺀다.",
        ],
        reward: { position: 4, digit: "8" },
      },
      {
        id: "pz_dispatch_queue",
        fileName: "dispatch_queue.py",
        label: "큐 디스패치",
        type: "bugfix",
        answerFormat: "output",
        prompt:
          "우선순위가 높은 작업부터 처리해야 하는데 정렬이 반대로 되어 있다. 머릿속으로 고친 뒤, 고친 코드가 출력할 숫자를 입력하라.",
        code: {
          python:
            "# 작업 큐 디스패처. 언제 붙였더라... 화이트보드에 화살표로 그려뒀던 것 같다.\n" +
            "\n" +
            "TASKS = [\n" +
            "    {\"name\": \"backup\", \"priority\": 2, \"retries\": 0},\n" +
            "    {\"name\": \"reindex\", \"priority\": 5, \"retries\": 1},\n" +
            "    {\"name\": \"purge\", \"priority\": 1, \"retries\": 0},\n" +
            "    {\"name\": \"report\", \"priority\": 4, \"retries\": 2},\n" +
            "]\n" +
            "\n" +
            "\n" +
            "def sort_by_priority(tasks):\n" +
            "    return sorted(tasks, key=lambda t: t[\"priority\"])\n" +
            "\n" +
            "\n" +
            "def dispatch(queue, budget, done):\n" +
            "    if not queue or budget <= 0:\n" +
            "        return done\n" +
            "    task = queue[0]\n" +
            "    cost = task[\"priority\"] - task[\"retries\"]\n" +
            "    if cost > budget:\n" +
            "        return dispatch(queue[1:], budget, done)\n" +
            "    done = done + [task[\"name\"]]\n" +
            "    return dispatch(queue[1:], budget - cost, done)\n" +
            "\n" +
            "\n" +
            "ordered = sort_by_priority(TASKS)\n" +
            "finished = dispatch(ordered, 6, [])\n" +
            "print(len(finished) + 3)",
        },
        answers: { python: ["5"] },
        hints: [
          "우선순위 큐인데 낮은 우선순위부터 꺼내고 있다. 큐가 처리해야 할 순서가 맞는지 sorted 를 보라.",
          "sorted 에 reverse=True 를 붙여 높은 우선순위부터 꺼내야 한다. 각 작업의 비용은 priority - retries 다.",
          "고치면 reindex(비용 4), report(비용 2)까지 예산 6을 다 쓰고 멈춘다. 처리한 2개 + 3.",
        ],
        reward: { position: 5, digit: "5" },
      },
    ],
  },

  // =======================================================================
  //  ROOM 3 — AI 코어 (AI 답 검증)
  //  테마: 상급 · 재귀 / 자료구조 / 알고리즘 — AI 답 검증
  //  사물 = 퍼즐(Room 2형) + 각 퍼즐에 AI 코어의 답(ai.claim)과 근거가 붙는다.
  //  AI 답 5개 중 3개는 근거 어딘가가 틀렸고(stairs·grid·tree), 2개는 맞다(latency·jobs).
  //  "다 믿지도, 다 의심하지도" 못 하게 하는 것이 설계 의도. 정오는 answers와 비교해 파생.
  //  탈출 코드: 3 0 2 3 4  /  AI 제안 코드(함정): 3 2 2 9 8
  // =======================================================================
  {
    id: "aicore",
    name: "AI 코어",
    theme: "상급 · 재귀 / 자료구조 / 알고리즘 / AI 답 검증",
    order: 3,
    hasLocks: false,
    orderHintObjects: [],
    escape: {
      kind: "core",
      pos: { left: "50%", top: "39%" }, // 방 한가운데 매달린 코어 중심
      requiresAllSolved: true,
      lockout: { maxFailures: 3, seconds: [15, 30, 60] },
      aiSuggestion: true, // 터미널에서 AI가 자기 계산 코드(32298)를 권한다 — 함정
    },
    ambience: "aiCore",
    intro:
      "문이 열리자 낮게 웅웅거리는 소리가 들린다. 방 한가운데에서 AI 코어가 보랏빛으로 맥동한다. " +
      "내가 확인도 하지 않고 믿었던 바로 그 AI다.\n\n" +
      "\"모든 답은 이미 계산해 두었습니다. 확인하실 필요 없습니다.\"\n\n" +
      "출구를 열 수 있는 것도 이 코어뿐이다. 이번에는 믿기 전에 직접 확인하자.",

    objects: [
      {
        id: "obj_core_latency",
        label: "지연시간 모니터",
        pos: { left: "10.5%", top: "37%" },
        directPuzzleId: "pz_core_latency",
        examine:
          "코어 왼쪽 위의 지연시간 모니터. 화면 구석에 AI 코어의 답이 확신도와 함께 떠 있다.",
      },
      {
        id: "obj_core_stairs",
        label: "캐시 노드",
        pos: { left: "20%", top: "70%" },
        directPuzzleId: "pz_core_stairs",
        examine:
          "바닥 쪽 캐시 노드. AI가 \"확인할 필요 없습니다\"라고 찍어 둔 숫자가 깜빡인다.",
      },
      {
        id: "obj_core_jobs",
        label: "작업 큐 스케줄러",
        pos: { left: "91%", top: "49.5%" },
        directPuzzleId: "pz_core_jobs",
        examine:
          "오른쪽 벽의 작업 큐 스케줄러. AI 코어가 꺼낼 순서를 이미 정해 두었다고 말한다.",
      },
      {
        id: "obj_core_grid",
        label: "격자 스캐너",
        pos: { left: "81%", top: "69%" },
        directPuzzleId: "pz_core_grid",
        examine:
          "격자 스캐너. 지도 화면 일부가 어둡게 꺼져 있다. AI는 \"스캔 완료\"라고 보고한다.",
      },
      {
        id: "obj_core_tree",
        label: "모듈 트리 탐색기",
        pos: { left: "58.5%", top: "71.5%" },
        directPuzzleId: "pz_core_tree",
        examine:
          "코어 아래쪽의 모듈 트리 탐색기. 같은 목록을 두 번 뽑았다는 로그가 남아 있다.",
      },
      {
        id: "obj_core_note",
        label: "과거의 내 메모",
        pos: { left: "36.2%", top: "66.5%" },
        directPuzzleId: null,
        examine:
          "모니터 테두리에 붙은 메모. 내 글씨다.\n\n\"코어는 답을 준다. 맞을 때도 있다. 문제는 틀릴 때도 똑같이 확신한다는 것. 근거를 한 줄씩 직접 따라가라. 맞으면 승인, 틀렸으면 네 손으로 고쳐라. 다 믿지도, 다 의심하지도 마라.\"",
      },
    ],

    locks: [],

    puzzles: [
      {
        id: "pz_core_latency",
        fileName: "latency_index.py",
        label: "지연시간 인덱스",
        type: "output",
        prompt:
          "지연시간 로그에서 8이 처음 나오는 위치와 3이 처음 나오는 위치의 차이를 구한다. 이 코드의 출력값은?",
        code: {
          python:
            "# AI 코어가 짜 준 지연시간 인덱서.\n" +
            "\n" +
            "def lower_bound(arr, x):\n" +
            "    lo, hi = 0, len(arr)\n" +
            "    while lo < hi:\n" +
            "        mid = (lo + hi) // 2\n" +
            "        if arr[mid] < x:\n" +
            "            lo = mid + 1\n" +
            "        else:\n" +
            "            hi = mid\n" +
            "    return lo\n" +
            "\n" +
            "latency = [2, 3, 3, 5, 8, 8, 8, 13]\n" +
            "print(lower_bound(latency, 8) - lower_bound(latency, 3))",
        },
        answers: { python: ["3"] },
        ai: {
          claim: "3",
          confidence: 96,
          reasoning: [
            "lower_bound는 x 이상인 값이 처음 나오는 인덱스를 돌려준다.",
            "8이 처음 나오는 인덱스는 4다.",
            "3이 처음 나오는 인덱스는 1이다.",
            "4 - 1 = 3.",
          ],
        },
        hints: [
          "lower_bound(arr, x) = arr에서 x 이상인 값이 처음 나오는 위치.",
          "8은 인덱스 4부터, 3은 인덱스 1부터 시작한다.",
          "AI 근거를 한 줄씩 따라가면 전부 맞다. 4 - 1 = 3이니 승인해도 된다.",
        ],
        reward: { position: 1, digit: "3" },
      },
      {
        id: "pz_core_stairs",
        fileName: "stair_cache.py",
        label: "계단 캐시",
        type: "output",
        prompt:
          "계단을 한 번에 최대 max_step칸씩 오르는 경우의 수를 캐시로 계산한다. 이 코드의 출력값은?",
        code: {
          python:
            "# AI 코어가 \"캐시를 붙이면 빨라집니다\"라며 짜 준 코드.\n" +
            "\n" +
            "def ways(n, max_step, memo={}):\n" +
            "    if n == 0:\n" +
            "        return 1\n" +
            "    if n < 0:\n" +
            "        return 0\n" +
            "    if n in memo:\n" +
            "        return memo[n]\n" +
            "    memo[n] = sum(ways(n - s, max_step) for s in range(1, max_step + 1))\n" +
            "    return memo[n]\n" +
            "\n" +
            "a = ways(4, 2)\n" +
            "b = ways(4, 3)\n" +
            "print(b - a)",
        },
        answers: { python: ["0"] },
        ai: {
          claim: "2",
          confidence: 99,
          reasoning: [
            "ways(4, 2)는 1~2칸씩 오르는 경우의 수다. 1, 2, 3, 5로 늘어 5다.",
            "ways(4, 3)은 1~3칸씩 오르는 경우의 수다. 1, 2, 4, 7로 늘어 7이다.",
            "memo는 호출할 때마다 새로 만들어지므로 두 호출은 서로 영향을 주지 않는다.",
            "7 - 5 = 2.",
          ],
        },
        hints: [
          "기본값 memo={}는 함수가 정의될 때 딱 한 번 만들어진다. 호출마다 새로 생기지 않는다.",
          "게다가 memo의 키는 n뿐이다. max_step이 달라도 같은 칸으로 취급한다.",
          "ways(4, 3)은 ways(4, 2)가 채워 둔 memo[4] = 5를 그대로 돌려준다. 5 - 5 = 0.",
        ],
        reward: { position: 2, digit: "0" },
      },
      {
        id: "pz_core_jobs",
        fileName: "job_queue.py",
        label: "작업 큐 스케줄러",
        type: "output",
        prompt:
          "우선순위 힙에서 작업을 하나씩 꺼낸다. 'alert'는 몇 번째(0부터)로 나오나? 이 코드의 출력값은?",
        code: {
          python:
            "# AI 코어가 관리하는 작업 큐.\n" +
            "\n" +
            "import heapq\n" +
            "\n" +
            "jobs = [(2, \"backup\"), (1, \"rotate\"), (2, \"alert\"), (1, \"purge\")]\n" +
            "heapq.heapify(jobs)\n" +
            "order = [heapq.heappop(jobs)[1] for _ in range(len(jobs))]\n" +
            "print(order.index(\"alert\"))",
        },
        answers: { python: ["2"] },
        ai: {
          claim: "2",
          confidence: 94,
          reasoning: [
            "heapq는 튜플을 첫 원소(우선순위)부터 비교한다.",
            "우선순위가 같으면 둘째 원소(문자열)를 사전순으로 비교한다. 넣은 순서가 아니다.",
            "꺼내는 순서는 purge, rotate, alert, backup.",
            "'alert'의 인덱스는 2.",
          ],
        },
        hints: [
          "heapq는 넣은 순서를 기억하지 않는다. 튜플을 그대로 비교한다.",
          "(1, 'purge') < (1, 'rotate'),  (2, 'alert') < (2, 'backup').",
          "순서는 purge, rotate, alert, backup → alert는 2. AI 답이 맞다.",
        ],
        reward: { position: 3, digit: "2" },
      },
      {
        id: "pz_core_grid",
        fileName: "grid_scan.py",
        label: "격자 스캐너",
        type: "output",
        prompt:
          "3×3 격자를 (0, 0)에서 아래·오른쪽으로 BFS로 훑어 방문한 칸 수를 센다. 이 코드의 출력값은?",
        code: {
          python:
            "# AI 코어의 격자 스캐너. \"스캔 완료\"라고 보고했다.\n" +
            "\n" +
            "from collections import deque\n" +
            "\n" +
            "H, W = 3, 3\n" +
            "seen = [[False] * W] * H\n" +
            "q = deque([(0, 0)])\n" +
            "seen[0][0] = True\n" +
            "visited = 0\n" +
            "while q:\n" +
            "    r, c = q.popleft()\n" +
            "    visited += 1\n" +
            "    for dr, dc in ((1, 0), (0, 1)):\n" +
            "        nr, nc = r + dr, c + dc\n" +
            "        if nr < H and nc < W and not seen[nr][nc]:\n" +
            "            seen[nr][nc] = True\n" +
            "            q.append((nr, nc))\n" +
            "print(visited)",
        },
        answers: { python: ["3"] },
        ai: {
          claim: "9",
          confidence: 98,
          reasoning: [
            "seen은 3×3 방문 표시 격자다.",
            "(0, 0)에서 아래·오른쪽으로 퍼지는 BFS는 격자의 모든 칸에 닿는다.",
            "각 칸은 한 번씩만 큐에 들어가므로 visited는 칸 수와 같다.",
            "3 × 3 = 9.",
          ],
        },
        hints: [
          "[[False] * W] * H 는 행 리스트 하나를 H번 가리킨다. 행이 3개가 아니라 1개다.",
          "seen[0][0] = True 하는 순간 모든 행의 0번 칸이 True가 된다. 그래서 아래로는 못 내려간다.",
          "(0,0) → (0,1) → (0,2)만 방문한다. 출력은 3.",
        ],
        reward: { position: 4, digit: "3" },
      },
      {
        id: "pz_core_tree",
        fileName: "module_tree.py",
        label: "모듈 트리 탐색기",
        type: "output",
        prompt:
          "모듈 트리를 후위 순회하는 제너레이터를 두 번 리스트로 바꾼다. 이 코드의 출력값은?",
        code: {
          python:
            "# AI 코어의 모듈 트리 탐색기.\n" +
            "\n" +
            "def walk(node):\n" +
            "    for child in node.get(\"children\", []):\n" +
            "        yield from walk(child)\n" +
            "    yield node[\"name\"]\n" +
            "\n" +
            "core = {\"name\": \"core\", \"children\": [\n" +
            "    {\"name\": \"net\", \"children\": [{\"name\": \"io\"}]},\n" +
            "    {\"name\": \"mem\"},\n" +
            "]}\n" +
            "\n" +
            "nodes = walk(core)\n" +
            "first = list(nodes)\n" +
            "second = list(nodes)\n" +
            "print(len(first) + len(second))",
        },
        answers: { python: ["4"] },
        ai: {
          claim: "8",
          confidence: 97,
          reasoning: [
            "walk는 자식을 먼저, 자기 자신을 나중에 내보내는 후위 순회다.",
            "노드는 io, net, mem, core 4개다.",
            "nodes를 list로 두 번 바꾸면 같은 4개를 두 번 얻는다.",
            "4 + 4 = 8.",
          ],
        },
        hints: [
          "walk(core)는 리스트가 아니라 제너레이터다.",
          "제너레이터는 한 번 끝까지 돌고 나면 다시 처음부터 돌지 않는다.",
          "first는 4개, second는 빈 리스트. 4 + 0 = 4.",
        ],
        reward: { position: 5, digit: "4" },
      },
    ],
  },
];

/**
 * 방의 탈출 인터페이스를 Hotspot/모달이 그대로 쓸 수 있는 모양으로 해석한다.
 * - kind: room.escape.kind ?? GAME.defaultEscapeKind
 * - pos: room.escape.pos ?? 종류별 defaultPos
 * - posMobile: 방이 자기 pos를 주면 그 방 값(escape.posMobile ?? escape.pos)만 쓴다.
 *   다른 방(Room 1)에 맞춘 모바일 튜닝값으로 폴백하면 엉뚱한 벽으로 튄다.
 */
export function escapeHotspotFor(room) {
  const esc = room.escape ?? {};
  const kind = esc.kind ?? GAME.defaultEscapeKind;
  const def = GAME.escapeKinds[kind];
  return {
    id: kind,
    kind,
    label: def.label,
    renderAs: def.renderAs,
    image: def.image,
    terminal: def.terminal,
    slotLabel: def.slotLabel,
    pos: esc.pos ?? def.defaultPos,
    posMobile: esc.pos ? (esc.posMobile ?? esc.pos) : (def.defaultPosMobile ?? def.defaultPos),
    requiresAllSolved: esc.requiresAllSolved === true,
    lockout: esc.lockout ?? null,
    aiSuggestion: esc.aiSuggestion === true,
  };
}

/**
 * AI 코어가 권하는 탈출 코드 = 각 퍼즐의 ai.claim을 reward.position 순으로 이어붙인 값.
 * AI가 틀린 퍼즐이 하나라도 있으면 진짜 코드와 다르다 — 그게 함정이다. ai가 없는 퍼즐은 정답 숫자.
 */
export function aiSuggestedCodeOf(room) {
  return [...room.puzzles]
    .sort((a, b) => a.reward.position - b.reward.position)
    .map(p => p.ai?.claim ?? p.reward.digit)
    .join("");
}

/**
 * 방의 탈출 코드 = puzzle.reward.digit 를 reward.position 순으로 이어붙인 문자열.
 * 자릿수는 이 문자열 길이로 파생한다(= 퍼즐 개수). 별도 필드로 적지 않는다.
 */
export function escapeCodeOf(room) {
  return [...room.puzzles]
    .sort((a, b) => a.reward.position - b.reward.position)
    .map((p) => p.reward.digit)
    .join("");
}

/**
 * 채점용 정규화: 앞뒤 공백 제거 + 내부 공백 1칸 + 소문자.
 * 따옴표 밖의 괄호·쉼표·콜론·=·+ 주변 공백은 파이썬 의미에 영향이 없으므로 지운다
 * (range(0,len(arr)) 과 range(0, len(arr)) 을 같은 답으로). "/ /" 는 // 가 아니므로 / 는 대상이 아니다.
 */
export const normalize = (s) =>
  (s || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .split(/("[^"]*"|'[^']*')/)
    .map((part, i) => (i % 2 ? part : part.replace(/ ?([()[\]{},:=+]) ?/g, "$1")))
    .join("");

/**
 * 맹신할 수 있었던 '틀린 AI 답'의 총수: ai.claim이 오답인 퍼즐 + aiSuggestion 함정이 있는 방.
 * 엔딩의 {traps}. 정오는 answers와 비교해 파생한다.
 */
export function aiTrapCount(language) {
  return ROOMS.reduce((sum, room) => {
    const wrongClaims = room.puzzles.filter(p => p.ai && !isCorrect(p.ai.claim, p.answers[language])).length;
    return sum + wrongClaims + (room.escape?.aiSuggestion ? 1 : 0);
  }, 0);
}

/** 플레이어가 바로잡은 'AI의 틀린 답' 수: ai.claim이 오답인 퍼즐 중 해결한 것. 코어 빛의 불안정 단계. */
export function caughtAiCount(room, solvedPuzzles, language) {
  return room.puzzles.filter(
    p => p.ai && solvedPuzzles.has(p.id) && !isCorrect(p.ai.claim, p.answers[language])
  ).length;
}

/** 정답 판정 (단서 잠물쇠 / 퍼즐 공용) */
export function isCorrect(input, answers) {
  const n = normalize(input);
  return (answers || []).some((a) => normalize(a) === n);
}

/** 코드 첫 줄이 주석(# ...)이면 주석 텍스트를 돌려준다 (순서 추론 단서 요약용) */
export function firstCommentOf(code) {
  const first = (code || "").split("\n")[0]?.trim() ?? "";
  return first.startsWith("#") ? first.replace(/^#\s*/, "") : null;
}
