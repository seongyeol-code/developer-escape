import { useReducer } from 'react';
import { Check, AlertTriangle } from 'lucide-react';
import { ROOMS, escapeCodeOf } from './data/content.js';
import { gameReducer, makeInitialState } from './state/gameReducer.js';
import StartScreen from './components/StartScreen.jsx';
import Room from './components/Room.jsx';
import OrientationGuard from './components/OrientationGuard.jsx';

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, null, makeInitialState);

  const currentRoom = ROOMS.find(r => r.id === state.currentRoomId) ?? ROOMS[0];

  return (
    <div className="de-root">
      <div className="de-scan" />
      <div className="de-vignette" />

      {state.screen === 'start' && (
        <StartScreen language={state.language} dispatch={dispatch} />
      )}

      {state.screen === 'room' && (
        // key: 방이 바뀌면 Room을 새로 마운트 → 모달·인트로 등 로컬 state가 첫 렌더부터 깨끗하다
        <Room key={currentRoom.id} room={currentRoom} state={state} dispatch={dispatch} />
      )}

      {state.screen === 'win' && (
        <WinScreen clearedRooms={state.roomCleared} dispatch={dispatch} />
      )}

      <OrientationGuard />
    </div>
  );
}

function WinScreen({ clearedRooms, dispatch }) {
  const cleared = ROOMS.filter(r => clearedRooms.has(r.id)).sort((a, b) => a.order - b.order);
  const codes = cleared.map(r => escapeCodeOf(r)).join(' · ');

  return (
    <div className="de-win">
      <div className="de-eyebrow" style={{ justifyContent: 'center', color: 'var(--cyan)' }}>
        <Check size={14} /> 탈출 성공
      </div>
      <div className="big">문이 열렸다.</div>
      <p>
        망가진 시스템의 버그를 전부 디버깅해 코드{' '}
        <b style={{ color: 'var(--cyan)' }}>{codes}</b>를 완성하고,
        무사히 방을 빠져나왔다.
        <br /><br />
        다음엔 — AI가 뱉은 답을 한 번 더 검증할 것.
      </p>
      <button
        className="de-btn de-btn-ghost"
        onClick={() => dispatch({ type: 'RESET' })}
      >
        처음부터 다시
      </button>
    </div>
  );
}
