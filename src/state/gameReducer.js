import { ROOMS } from '../data/content.js';

export function makeInitialState() {
  return {
    screen: 'start',
    language: 'python',
    currentRoomId: 'workspace',
    examined: new Set(),
    unlockedLocks: new Set(),
    revealedPuzzles: new Set(),
    solvedPuzzles: new Set(),
    hintLevel: {},
    roomCleared: new Set(),
  };
}

export function gameReducer(state, action) {
  switch (action.type) {

    case 'SET_SCREEN':
      return { ...state, screen: action.screen };

    case 'SET_LANGUAGE':
      return { ...state, language: action.language };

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
          [action.id]: Math.min((state.hintLevel[action.id] || 0) + 1, 3),
        },
      };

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
        examined: new Set(),
        unlockedLocks: new Set(),
        revealedPuzzles: new Set(),
        solvedPuzzles: new Set(),
        hintLevel: {},
      };
    }

    case 'RESET':
      return makeInitialState();

    default:
      return state;
  }
}

// ── Selectors ───────────────────────────────────────────────────────────────

/** position 순으로 정렬된 [digit | null] 배열 */
export function digitsCollected(room, state) {
  return [...room.puzzles]
    .sort((a, b) => a.reward.position - b.reward.position)
    .map(p => state.solvedPuzzles.has(p.id) ? p.reward.digit : null);
}

export function isRoomCleared(roomId, state) {
  return state.roomCleared.has(roomId);
}
