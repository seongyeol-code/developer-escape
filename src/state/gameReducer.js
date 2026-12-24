import { ROOMS, GAME } from '../data/content.js';

const SAVE_KEY = 'de:save:v1';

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
    totalHintsUsed: 0,
    totalSolvedCount: 0,
    elapsedSec: 0,
    roomCleared: new Set(),
    escapeGuard: initialEscapeGuard(),
    // AI의 틀린 답을 검증 없이 받아들인 기록 (퍼즐 id 또는 'escape:<roomId>', 한 곳당 1회).
    // 방을 넘어가도 유지 → 엔딩에서 '맹신 횟수'로 보여준다. RESET에서만 초기화.
    blindTrust: new Set(),
  };
}

/** localStorage에 저장된 진행 상태를 읽어 복원 가능한지 검증한다. */
export function loadSavedProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.screen !== 'room') return null;
    const room = ROOMS.find(r => r.id === data.currentRoomId);
    if (!room) return null;
    return {
      ...makeInitialState(),
      screen: 'room',
      language: GAME.languages.some(l => l.id === data.language && l.available)
        ? data.language
        : GAME.defaultLanguage,
      currentRoomId: room.id,
      discovered: new Set(data.discovered ?? []),
      examined: new Set(data.examined ?? []),
      unlockedLocks: new Set(data.unlockedLocks ?? []),
      revealedPuzzles: new Set(data.revealedPuzzles ?? []),
      solvedPuzzles: new Set(data.solvedPuzzles ?? []),
      hintLevel: data.hintLevel && typeof data.hintLevel === 'object' ? data.hintLevel : {},
      totalHintsUsed: Number(data.totalHintsUsed) || 0,
      totalSolvedCount: Number(data.totalSolvedCount) || 0,
      elapsedSec: Number(data.elapsedSec) || 0,
      roomCleared: new Set(data.roomCleared ?? []),
      escapeGuard: data.escapeGuard ?? initialEscapeGuard(),
      blindTrust: new Set(data.blindTrust ?? []),
    };
  } catch {
    return null;
  }
}

export function saveProgress(state) {
  try {
    if (state.screen !== 'room') {
      if (state.screen === 'win') localStorage.removeItem(SAVE_KEY);
      return;
    }
    const payload = {
      screen: state.screen,
      language: state.language,
      currentRoomId: state.currentRoomId,
      discovered: [...state.discovered],
      examined: [...state.examined],
      unlockedLocks: [...state.unlockedLocks],
      revealedPuzzles: [...state.revealedPuzzles],
      solvedPuzzles: [...state.solvedPuzzles],
      hintLevel: state.hintLevel,
      totalHintsUsed: state.totalHintsUsed,
      totalSolvedCount: state.totalSolvedCount,
      elapsedSec: state.elapsedSec,
      roomCleared: [...state.roomCleared],
      escapeGuard: state.escapeGuard,
      blindTrust: [...state.blindTrust],
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // storage 비활성 환경 무시
  }
}

export function clearSavedProgress() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // 무시
  }
}

export function gameReducer(state, action) {
  switch (action.type) {

    case 'SET_SCREEN':
      return { ...state, screen: action.screen };

    case 'START_NEW':
      return {
        ...makeInitialState(),
        language: state.language,
        screen: 'room',
      };

    case 'RESUME_SAVED':
      return action.savedState ? { ...action.savedState, screen: 'room' } : state;

    case 'SET_LANGUAGE':
      return { ...state, language: action.language };

    case 'TICK':
      if (state.screen !== 'room') return state;
      return { ...state, elapsedSec: state.elapsedSec + 1 };

    case 'DISCOVER':
      if (state.discovered.has(action.objectId)) return state;
      return {
        ...state,
        discovered: new Set([...state.discovered, action.objectId]),
      };

    case 'EXAMINE':
      if (state.examined.has(action.objectId)) return state;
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

    case 'SOLVE_PUZZLE': {
      if (state.solvedPuzzles.has(action.puzzleId)) return state;
      return {
        ...state,
        solvedPuzzles: new Set([...state.solvedPuzzles, action.puzzleId]),
        totalSolvedCount: state.totalSolvedCount + 1,
      };
    }

    case 'SHOW_HINT': {
      const prev = state.hintLevel[action.id] || 0;
      const next = Math.min(prev + 1, action.max ?? Infinity);
      if (next === prev) return state;
      return {
        ...state,
        hintLevel: {
          ...state.hintLevel,
          [action.id]: next,
        },
        totalHintsUsed: state.totalHintsUsed + 1,
      };
    }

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

export function formatDuration(totalSec) {
  const s = Math.max(0, Math.floor(totalSec || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
