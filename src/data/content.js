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
 * @property {string} icon                   // lucide 아이콘 이름
 * @property {string} examine                // 조사 시 보이는 텍스트(주인공의 필기/단서)
 * @property {string|null} directPuzzleId    // 자물쇠 없이 사물이 곧바로 퍼즐로 이어지는 방(Room2형)에서
 *                                           // 열릴 Puzzle id. 조사만 하는 사물은 null.
 *
 * @typedef {Object} Lock  // 층1: 추론 게이트 (조합한 단서로 답을 도출)
 * @property {string} id
 * @property {string} label
 * @property {{left:string, top:string}} pos
 * @property {string} icon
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
 * @property {Object<string,string>} code    // 언어별 코드. blank는 ____, bugfix는 주석으로 버그 줄 표시
 * @property {Object<string,string[]>} answers // 언어별 허용 답안
 * @property {string[]} hints
 * @property {{position:number, digit:string}} reward // 전자패드 자리(1~)와 숫자
 * @property {string} [fileName]             // 파일명 스타일 이름(예: "init_config.py").
 *                                           // Room2형에서 '만든 순서'를 추론하게 하는 단서.
 * @property {number} [order]                // 전자패드 자리 순서. 없으면 reward.position을 사용.
 *
 * @typedef {Object} Room
 * @property {string} id
 * @property {string} name
 * @property {string} theme                  // 한 줄 테마/난이도 라벨
 * @property {number} order                  // 진행 순서
 * @property {number} escapeDigits           // 이 방 전자패드 자리 수
 * @property {string} intro                  // 입장 시 내레이션
 * @property {boolean} hasLocks              // false면 자물쇠 층 없음 → 사물 클릭이 곧 퍼즐(Room2형)
 * @property {string[]} orderHintObjects     // 자리 '순서'를 알려주는 GameObject id들. 없으면 빈 배열.
 * @property {boolean} [hidesOrder]          // true면 퍼즐 성공 메시지에서 전자패드 자리 번호를 감춘다.
 *                                           // (순서 자체가 추론 대상인 방에서 정답 화면이 힌트를 흘리지 않도록). 기본 false.
 * @property {GameObject[]} objects
 * @property {Lock[]} locks
 * @property {Puzzle[]} puzzles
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
  // ⚠️ 임시 조치: 배경 이미지 없는 방(Room2 등)에서 hotspot 위치를 눈으로 확인하기 위한 플래그.
  // 방 배경 이미지가 다 준비되면 반드시 false로 되돌릴 것 — 이 값 하나로 원래 UI로 완전히 복귀됨.
  debugMode: true,
  // 모든 방에 공통으로 등장하는 고정 UI 요소 — 방마다 반복 정의하지 않고 여기 한 곳에서 관리
  keypadHotspot: {
    id: "keypad",
    label: "탈출 패드",
    defaultPos: { left: "3.55%", top: "32%" },
    // 900px 이하(모바일 가로)에서 벽 원목 기둥에 맞춘 left 오버라이드. top은 breakpoint 무관하게 고정.
    defaultPosMobile: { left: "5%" },
    // 방마다 배경 사진 속 벽 구조가 달라 키패드가 다른 자리에 있어야 할 때만 여기 추가.
    // 명시 안 하면 defaultPos/defaultPosMobile로 폴백.
    perRoom: {
      serverroom: {
        pos: { left: "78%", top: "60%" }, // 오른쪽 뒷벽 앰버등 아래 벽면 여백
      },
    },
    renderAs: "image",
    image: "/assets/objects/keypad.png",
  },
  premise:
    "검증 없이 AI를 맹신한 개발자. AI의 잘못된 정보가 모든 시스템에 버그를 심어 문이 잠겼다. " +
    "퇴근도 잠도 없다. 그런데 — 과거의 내가 '미래의 나를 위해 단서를 문제로 숨겨뒀다'는 " +
    "사실만 기억난다. 무엇을, 어디에 숨겼는지는 전혀 기억되지 않는다. 방을 뒤지고 추론해서 " +
    "내가 숨긴 단서를 되찾고, 망가진 코드를 디버깅해 탈출 코드를 완성하라.",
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
    escapeDigits: 4,
    hasLocks: true,
    orderHintObjects: [],
    intro:
      "익숙한 내 워크스페이스. 모니터는 마지막 화면에서 멈췄고, 책장과 화이트보드엔 내 필기가 남아 있다. " +
      "어딘가에 내가 직접 숨긴 단서가 있을 것이다.",

    objects: [
      {
        id: "obj_monitor",
        label: "메인 모니터",
        pos: { left: "30%", top: "50%" },
        icon: "Monitor",
        directPuzzleId: null,
        examine:
          "마지막 커밋 메시지: \"fix: 끝 인덱스 빼먹었다 (off-by-one)\". " +
          "그 아래 테스트 데이터: 길이 5짜리 배열.",
      },
      {
        id: "obj_bookshelf",
        label: "책장",
        pos: { left: "92%", top: "55%" },
        icon: "Library",
        directPuzzleId: null,
        examine:
          "「알고리즘」 책 사백 메모: \"인덱스는 0부터. 길이 n 배열의 마지막 인덱스는 n-1.\" " +
          "그리고 'Queue' 책만 책갈피가 찢어져 있다.",
      },
      {
        id: "obj_whiteboard",
        label: "화이트보드",
        pos: { left: "52%", top: "30%" },
        icon: "Presentation",
        directPuzzleId: null,
        examine:
          "한가득 적힌 메모: \"리스트 [10, 20, 30, 40]. 30은 몇 번 인덱스에 있더라?\"",
      },
      {
        id: "obj_calendar",
        label: "벽 달력",
        pos: { left: "10%", top: "22%" },
        icon: "CalendarDays",
        directPuzzleId: null,
        examine:
          "한 날짜에 동그라미. 옆에 빨간 필기로: \"몫만 필요할 때 / 말고 // 를 써라. 자꾸 까먹지 말라.\"",
      },
    ],

    locks: [
      {
        id: "lock_A",
        label: "잠긴 서랍",
        pos: { left: "42%", top: "82%" },
        icon: "Lock",
        riddle:
          "길이 5짜리 배열의 '마지막 인덱스' 숫자를 입력하라. (모니터와 책장의 메모를 떠 올려라)",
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
        icon: "Lock",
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
        icon: "FileText",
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
        icon: "Lock",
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
            "def total(arr):\n    s = 0\n    for i in range(len(arr) - 1):   \n        s += arr[i]\n    return s\n\nprint(total([4, 2, 7, 1, 5]))",
        },
        answers: { python: ["for i in range(len(arr))"] },
        hints: [
          "range(len(arr) - 1)은 마지막 원소를 빼먹는다.",
          "마지막 인덱스까지 돌려면 range가 len(arr)까지 가야 한다."
        ],
        order: 1,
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
          "/ 를 쓰면 2.0이 나온다.",
          "몫만 구하는 연산자가 따로 있다.",
        ],
        order: 2,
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
          "nums[2]는 3번째 원소(30), nums[0]은 첫 원소(10).",
          "30 - 10 을 계산하면 된다.",
        ],
        order: 3,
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
            'name = "neo"\ngreeting = "HELLO, " + name.upper   \nprint(greeting)',
        },
        answers: { python: ["name.upper()", '"HELLO, " + name.upper()'] },
        hints: [
          "upper는 '메서드'다 — 그냥 이름만 쓰면 함수 자체를 가리킨다.",
          "메서드는 ()를 붙여 '호출'해야 실행된다.",
          "name.upper() 처럼 괄호를 붙여야 한다.",
        ],
        order: 4,
        reward: { position: 4, digit: "9" },
      },
    ],
  },

  // =======================================================================
  //  ROOM 2 — 서버룸 (STUB: Claude Code가 위 패턴대로 채울 것)
  //  테마: 중급 · 반복문/조건/문자열/딕셔너리 + 논리 버그
  //  권장: bugfix 비중이 Room1보다 높고, lock riddle은 2개 단서 조합 필수로.
  // =======================================================================
  {
    id: "serverroom",
    name: "서버룸",
    theme: "중급 · 반복문 / 조건 / 문자열 + 논리 버그",
    order: 2,
    escapeDigits: 4,
    intro:
      "쿨링팬이 멈춘 서버룸. 경고등이 깜빡인다. 여기 담긴 단서는 더 교묘하게 숨겨둔 것이다.",
    objects: [
      // TODO: 4~6개. 예) 로그 모니터(중복 카운트 힌트), 랙 라벨(딕셔너리 키), 포스터(조건문 패턴)
    ],
    locks: [
      // TODO: Room1 lock 패턴 복사. needsClues는 2개 이상 권장.
    ],
    puzzles: [
      // TODO: type 'bugfix' 위주. 예) while 무한루프, == vs =, 인덱스 경계, 잘못된 조건식.
    ],
  },

  // =======================================================================
  //  ROOM 3 — AI 코어 (STUB)
  //  테마: 상급 · 함수/재귀/자료구조(스택·큐)/알고리즘 버그
  //  권장: 추론도 더 복잡하게(3단 추론), 마지막 방답게 종합적인 버그.
  // =======================================================================
  {
    id: "aicore",
    name: "AI 코어",
    theme: "상급 · 재귀 / 자료구조 / 알고리즘 버그",
    order: 3,
    escapeDigits: 4,
    intro:
      "모든 버그의 진원지, AI 코어. 여기만 통과하면 바깥이다. 마지막까지 방심하지 말라.",
    objects: [
      // TODO
    ],
    locks: [
      // TODO
    ],
    puzzles: [
      // TODO: 재귀 base case 누락, 스택 pop 순서, 정렬 비교 연산자 반전 등.
    ],
  },
];

/**
 * 방 id에 맞는 키패드 hotspot 데이터를 해석해 Hotspot 컴포넌트가 그대로 쓸 수 있는 모양으로 반환.
 * perRoom에 해당 방 오버라이드가 있으면 그걸, 없으면 defaultPos/defaultPosMobile로 폴백한다.
 */
export function keypadHotspotFor(roomId) {
  const kp = GAME.keypadHotspot;
  const override = kp.perRoom?.[roomId];
  return {
    id: kp.id,
    label: kp.label,
    pos: override?.pos ?? kp.defaultPos,
    posMobile: override?.posMobile ?? kp.defaultPosMobile,
    renderAs: kp.renderAs,
    image: kp.image,
  };
}

/** 방의 전자패드 정답 코드 = puzzle.reward 를 position 순으로 이어붙인 문자열 */
export function escapeCodeOf(room) {
  const seq = (p) => p.order ?? p.reward.position;
  return [...room.puzzles]
    .sort((a, b) => seq(a) - seq(b))
    .map((p) => p.reward.digit)
    .join("");
}

/** 채점용 정규화: 앞뒤 공백 제거 + 내부 공백 1칸 + 소문자 */
export const normalize = (s) => (s || "").trim().replace(/\s+/g, " ").toLowerCase();

/** 정답 판정 (단서 잠물쇠 / 퍼즐 공용) */
export function isCorrect(input, answers) {
  const n = normalize(input);
  return (answers || []).some((a) => normalize(a) === n);
}
