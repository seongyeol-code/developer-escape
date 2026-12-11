import { useReducer } from 'react';
import { Check } from 'lucide-react';
import { ROOMS, GAME, escapeCodeOf, aiTrapCount } from './data/content.js';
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
        <WinScreen
          clearedRooms={state.roomCleared}
          blindTrust={state.blindTrust}
          language={state.language}
          dispatch={dispatch}
        />
      )}

      <OrientationGuard />
    </div>
  );
}

function WinScreen({ clearedRooms, blindTrust, language, dispatch }) {
  const E = GAME.ending;
  const cleared = ROOMS.filter(r => clearedRooms.has(r.id)).sort((a, b) => a.order - b.order);
  const codes = cleared.map(r => escapeCodeOf(r)).join(' · ');
  const [before, after] = E.body.split('{codes}');

  // AI 검증 퍼즐이 있으면 맹신 횟수로 마지막 한 줄을 고른다
  const traps = aiTrapCount(language);
  const n = blindTrust.size;
  const verdict = traps > 0
    ? [...E.verdicts].sort((a, b) => b.min - a.min).find(v => n >= v.min)
    : null;
  const closing = verdict
    ? verdict.text.replace('{n}', n).replace('{traps}', traps)
    : E.closing;

  return (
    <div className="de-win">
      <div className="de-eyebrow" style={{ justifyContent: 'center', color: 'var(--cyan)' }}>
        <Check size={14} /> {E.eyebrow}
      </div>
      <div className="big">{E.title}</div>
      <p>
        {before}
        <b style={{ color: 'var(--cyan)' }}>{codes}</b>
        {after}
        <br /><br />
        <span className={verdict ? `de-verdict ${verdict.tone}` : undefined}>{closing}</span>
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
