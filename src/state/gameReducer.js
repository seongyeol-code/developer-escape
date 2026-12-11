import { ROOMS, GAME } from '../data/content.js';

const firstRoom = () => [...ROOMS].sort((a, b) => a.order - b.order)[0];

// 탈출 코드 연속 실패 잠금 상태 (room.escape.lockout이 있는 방만 사용).
// 모달을 닫았다 다시 열어도 잠금이 풀리지 않도록 컴포넌트가 아니라 여기 둔다.
const initialEscapeGuard = () => ({ failures: 0, lockLevel: 0, lockedUntil: 0 });

export function makeInitialState() {
  return {
    screen: 'start',
    language: GAME.defaultLanguage,
    currentRoomId: firstRoom().id,
    discovered: new Set(),
    examined: new Set(),
    unlockedLocks: new Set(),
    revealedPuzzles: new Set(),
    solvedPuzzles: new Set(),
    hintLevel: {},
    roomCleared: new Set(),
    escapeGuard: initialEscapeGuard(),
    // AI의 틀린 답을 검증 없이 받아들인 기록 (퍼즐 id 또는 'escape:<roomId>', 한 곳당 1회).
    // 방을 넘어가도 유지 → 엔딩에서 '맹신 횟수'로 보여준다. RESET에서만 초기화.
    blindTrust: new Set(),
  };
}

export function gameReducer(state, action) {
  switch (action.type) {

    case 'SET_SCREEN':
      return { ...state, screen: action.screen };

    case 'SET_LANGUAGE':
      return { ...state, language: action.language };

    case 'DISCOVER':
      return {
        ...state,
        discovered: new Set([...state.discovered, action.objectId]),
      };

    case 'EXAMINE':
      return {
        ...state,
        examined: new Set([...state.examined, action.objectId]),
      };

    case 'OPEN_LOCK':
      return {
        ...state,
        unlockedLocks: new Set([...state.unlockedLocks, action.lockId]),
        revealedPuzzles: new Set([...state.revealedPuzzles, action.puzzleId]),
      };

    case 'SOLVE_PUZZLE':
      return {
        ...state,
        solvedPuzzles: new Set([...state.solvedPuzzles, action.puzzleId]),
      };

    case 'SHOW_HINT':
      return {
        ...state,
        hintLevel: {
          ...state.hintLevel,
          [action.id]: Math.min((state.hintLevel[action.id] || 0) + 1, action.max ?? Infinity),
        },
      };

    // action: { now: number(ms), lockout: { maxFailures, seconds[] } }
    // now를 액션으로 받아 reducer를 순수하게 유지한다.
    case 'ESCAPE_FAIL': {
      const { maxFailures, seconds } = action.lockout;
      const g = state.escapeGuard;
      const failures = g.failures + 1;
      if (failures < maxFailures) {
        return { ...state, escapeGuard: { ...g, failures } };
      }
      const secs = seconds[Math.min(g.lockLevel, seconds.length - 1)];
      return {
        ...state,
        escapeGuard: { failures: 0, lockLevel: g.lockLevel + 1, lockedUntil: action.now + secs * 1000 },
      };
    }

    case 'ENTER_PAD': {
      const room = ROOMS.find(r => r.id === state.currentRoomId);
      const nextRoom = ROOMS
        .filter(r => r.order > room.order && r.puzzles.length > 0)
        .sort((a, b) => a.order - b.order)[0];
      const newCleared = new Set([...state.roomCleared, state.currentRoomId]);
      if (!nextRoom) {
        return { ...state, roomCleared: newCleared, screen: 'win' };
      }
      return {
        ...state,
        roomCleared: newCleared,
        currentRoomId: nextRoom.id,
        discovered: new Set(),
        examined: new Set(),
        unlockedLocks: new Set(),
        revealedPuzzles: new Set(),
        solvedPuzzles: new Set(),
        hintLevel: {},
        escapeGuard: initialEscapeGuard(),
      };
    }

    case 'BLIND_TRUST':
      if (state.blindTrust.has(action.key)) return state;
      return { ...state, blindTrust: new Set([...state.blindTrust, action.key]) };

    case 'RESET':
      return makeInitialState();

    default:
      return state;
  }
}

// ── Selectors ───────────────────────────────────────────────────────────────

export function isRoomCleared(roomId, state) {
  return state.roomCleared.has(roomId);
}
