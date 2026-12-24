import { useReducer, useEffect, useState } from 'react';
import { Check, Clock, Code2, Lightbulb, ShieldAlert, ShieldCheck } from 'lucide-react';
import { ROOMS, GAME, escapeCodeOf, aiTrapCount } from './data/content.js';
import {
  gameReducer,
  makeInitialState,
  loadSavedProgress,
  saveProgress,
  clearSavedProgress,
  formatDuration,
} from './state/gameReducer.js';
import { sfx } from './audio/sfx.js';
import StartScreen from './components/StartScreen.jsx';
import Room from './components/Room.jsx';
import OrientationGuard from './components/OrientationGuard.jsx';

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, null, makeInitialState);
  const [savedProgress, setSavedProgress] = useState(() => loadSavedProgress());

  // 진행 중일 때만 localStorage에 자동 저장 (클리어하면 저장본 제거)
  useEffect(() => {
    if (state.screen === 'room') {
      saveProgress(state);
    } else if (state.screen === 'win') {
      clearSavedProgress();
    }
  }, [state]);

  // 탈출 성공 화면 진입 시 효과음 재생 (1회)
  useEffect(() => {
    if (state.screen === 'win') sfx.escape();
  }, [state.screen]);

  // 플레이 중 1초마다 경과 시간 측정 (분위기·기록용 타이머, 실패 조건 없음)
  useEffect(() => {
    if (state.screen !== 'room') return undefined;
    const t = setInterval(() => dispatch({ type: 'TICK' }), 1000);
    return () => clearInterval(t);
  }, [state.screen]);

  const currentRoom = ROOMS.find(r => r.id === state.currentRoomId) ?? ROOMS[0];

  const handleStartNew = () => {
    clearSavedProgress();
    setSavedProgress(null);
    sfx.click();
    dispatch({ type: 'START_NEW' });
  };

  const handleResume = () => {
    if (!savedProgress) return;
    sfx.click();
    dispatch({ type: 'RESUME_SAVED', savedState: savedProgress });
  };

  const handleReset = () => {
    clearSavedProgress();
    setSavedProgress(null);
    sfx.click();
    dispatch({ type: 'RESET' });
  };

  return (
    <div className="de-root">
      <div className="de-scan" />
      <div className="de-vignette" />

      {state.screen === 'start' && (
        <StartScreen
          language={state.language}
          savedProgress={savedProgress}
          onStartNew={handleStartNew}
          onResume={handleResume}
          dispatch={dispatch}
        />
      )}

      {state.screen === 'room' && (
        // key: 방이 바뀌면 Room을 새로 마운트 → 모달·인트로 등 로컬 state가 첫 렌더부터 깨끗하다
        <Room
          key={currentRoom.id}
          room={currentRoom}
          state={state}
          dispatch={dispatch}
          onGoHome={() => {
            saveProgress(state);
            setSavedProgress(loadSavedProgress());
            dispatch({ type: 'SET_SCREEN', screen: 'start' });
          }}
        />
      )}

      {state.screen === 'win' && (
        <WinScreen
          clearedRooms={state.roomCleared}
          blindTrust={state.blindTrust}
          elapsedSec={state.elapsedSec}
          totalHintsUsed={state.totalHintsUsed}
          totalSolvedCount={state.totalSolvedCount}
          language={state.language}
          onReset={handleReset}
        />
      )}

      <OrientationGuard />
    </div>
  );
}

function WinScreen({
  clearedRooms,
  blindTrust,
  elapsedSec,
  totalHintsUsed,
  totalSolvedCount,
  language,
  onReset,
}) {
  const E = GAME.ending;
  const cleared = ROOMS.filter(r => clearedRooms.has(r.id)).sort((a, b) => a.order - b.order);
  const codes = cleared.map(r => escapeCodeOf(r)).join(' · ');
  const totalPuzzles = cleared.reduce((sum, r) => sum + r.puzzles.length, 0);
  const left = Math.max(0, totalPuzzles - totalSolvedCount);
  const [before, after] = (left > 0 ? E.bodySkipped : E.body).replace('{left}', left).split('{codes}');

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
        {verdict && <b className={`de-rank de-verdict ${verdict.tone}`}>「{verdict.title}」</b>}
        <span className={verdict ? `de-verdict ${verdict.tone}` : undefined}>{closing}</span>
      </p>

      <div className="de-stats">
        <div className="de-stat">
          <span className="de-stat-label"><Clock size={13} /> {E.stats.time}</span>
          <b className="de-mono">{formatDuration(elapsedSec)}</b>
        </div>
        <div className="de-stat">
          <span className="de-stat-label"><Code2 size={13} /> {E.stats.puzzles}</span>
          <b className="de-mono">{totalSolvedCount} / {totalPuzzles}</b>
        </div>
        <div className="de-stat">
          <span className="de-stat-label"><Lightbulb size={13} /> {E.stats.hints}</span>
          <b className="de-mono">{totalHintsUsed}</b>
        </div>
        {traps > 0 && (
          <div className="de-stat">
            <span className="de-stat-label">
              {n === 0 ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />} {E.stats.blindTrust}
            </span>
            <b className={`de-mono de-verdict ${verdict?.tone ?? 'good'}`}>{n} / {traps}</b>
          </div>
        )}
      </div>

      <button
        className="de-btn de-btn-ghost"
        onClick={onReset}
      >
        처음부터 다시
      </button>
    </div>
  );
}
