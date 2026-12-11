import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { escapeHotspotFor } from '../data/content.js';
import Hotspot from './Hotspot.jsx';
import ObjectHotspot from './ObjectHotspot.jsx';
import ExamineModal from './ExamineModal.jsx';
import LockModal from './LockModal.jsx';
import PuzzleModal from './PuzzleModal.jsx';
import Keypad from './Keypad.jsx';
import ConsoleTerminal from './ConsoleTerminal.jsx';

export default function Room({ room, state, dispatch }) {
  const [examining, setExamining] = useState(null);
  const [lockingId, setLockingId] = useState(null);
  const [puzzleId, setPuzzleId]   = useState(null);
  const [padOpen, setPadOpen]     = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [ripple, setRipple]       = useState(null);

  const { discovered, examined, unlockedLocks, solvedPuzzles, hintLevel, language } = state;

  // 방 전환 시 로컬 UI state 리셋은 App이 <Room key={room.id}>로 리마운트해서 보장한다.

  const solvedCount     = room.puzzles.filter(p => solvedPuzzles.has(p.id)).length;
  const totalPuzzles    = room.puzzles.length;
  const discoveredCount = room.objects.filter(o => discovered.has(o.id)).length;
  const totalObjects    = room.objects.length;

  // ── handlers ──────────────────────────────────────────────────────────────

  const openObject = obj => {
    dispatch({ type: 'DISCOVER', objectId: obj.id });
    dispatch({ type: 'EXAMINE',  objectId: obj.id });
    if (obj.directPuzzleId) {
      // 자물쇠 없는 방(Room2형): 사물 = 곧 퍼즐. ExamineModal 건너뛰고 바로 연다.
      const puzzle = room.puzzles.find(p => p.id === obj.directPuzzleId);
      if (puzzle) setPuzzleId(puzzle.id);
    } else {
      setExamining(obj.id);
    }
  };

  const openLock = lock => {
    if (unlockedLocks.has(lock.id)) {
      const puzzle = room.puzzles.find(p => p.id === lock.reveals);
      if (puzzle) setPuzzleId(puzzle.id);
    } else {
      setLockingId(lock.id);
    }
  };

  const handleRoomClick = e => {
    const rect = e.currentTarget.getBoundingClientRect();
    setRipple({ x: e.clientX - rect.left, y: e.clientY - rect.top, key: Date.now() });
  };

  // ── hotspot state classes ──────────────────────────────────────────────────

  const lockClass = lock => unlockedLocks.has(lock.id) ? 'lock-unlocked' : 'lock-locked';

  // ── active data ────────────────────────────────────────────────────────────

  const escape = escapeHotspotFor(room);
  const hasAiPuzzles = room.puzzles.some(p => p.ai);

  const activeObject = examining ? room.objects.find(o => o.id === examining) : null;
  const activeLock   = lockingId ? room.locks.find(l => l.id === lockingId)   : null;
  const activePuzzle = puzzleId  ? room.puzzles.find(p => p.id === puzzleId)  : null;
  // 사물=퍼즐 방에서는 그 사물의 조사 텍스트를 퍼즐 모달 상단에 장면 묘사로 보여준다
  const puzzleScene  = puzzleId  ? room.objects.find(o => o.directPuzzleId === puzzleId)?.examine : null;

  return (
    <>
      {/* ── top bar ─────────────────────────────────────────────────────── */}
      <div className="de-topbar">
        <div className="left">
          <span className="de-tag">
            <span className="dot" />
            시스템 이상 · 원인 불명
          </span>
          <span className="de-room-name">{room.name}</span>
        </div>
        <div className="de-topbar-right">
          <span className="de-clue-counter">
            숨은 단서 <b>{discoveredCount}</b> / {totalObjects}
          </span>
          {hasAiPuzzles && (
            <span className="de-trust-counter" title="AI의 틀린 답을 검증 없이 받아들인 횟수">
              AI 맹신 <b>{state.blindTrust.size}</b>
            </span>
          )}
          <div className="de-progress">
            해결한 코드 <b>{solvedCount}</b> / {totalPuzzles}
          </div>
        </div>
      </div>

      {/* ── room scene ──────────────────────────────────────────────────── */}
      <div className="de-room">
        {/* stage: 화면에 보이는 창. plane: 배경 이미지와 1:1인 좌표 평면 — hotspot % 좌표는 plane 기준 */}
        <div className="de-stage" onClick={handleRoomClick}>
          <div className="de-room-overlay" />

          {/* intro overlay */}
          {!introDone && (
            <div className="de-intro-overlay">
              <div className="de-intro-box">
                <p>{room.intro}</p>
                <button
                  className="de-btn de-btn-primary"
                  style={{ maxWidth: 240, margin: '0 auto' }}
                  onClick={e => { e.stopPropagation(); setIntroDone(true); }}
                >
                  조사 시작 <ChevronRight size={18} />
                </button>
              </div>
            </div>
          )}

          <div
            className="de-plane"
            style={{ backgroundImage: `url('/assets/rooms/room-${room.id}.jpg')` }}
          >
            {/* locks — hasLocks:false인 방(Room2형)은 자물쇠 층 자체가 없어 순회하지 않음 */}
            {room.hasLocks !== false && room.locks.map(lock => (
              <Hotspot
                key={lock.id}
                data={lock}
                stateClass={lockClass(lock)}
                onClick={() => openLock(lock)}
              />
            ))}

            {/* 탈출 인터페이스 hotspot — 방마다 종류가 다르다 (keypad 이미지 / console 단말기) */}
            <Hotspot
              data={escape}
              stateClass="pad-hotspot"
              onClick={() => setPadOpen(true)}
            />

            {/* objects — 발견 전 완전히 숨김, ambient glow만. 겹침 시 locks보다 우선 */}
            {room.objects.map(obj => (
              <ObjectHotspot
                key={obj.id}
                data={obj}
                discovered={discovered.has(obj.id)}
                examined={examined.has(obj.id)}
                onClick={() => openObject(obj)}
              />
            ))}
          </div>

          {/* ripple */}
          {ripple && (
            <div
              key={ripple.key}
              className="de-ripple"
              style={{ left: ripple.x, top: ripple.y }}
              onAnimationEnd={() => setRipple(null)}
            />
          )}
        </div>
      </div>

      {/* ── modals ──────────────────────────────────────────────────────── */}
      {activeObject && (
        <ExamineModal
          object={activeObject}
          onClose={() => setExamining(null)}
        />
      )}

      {activeLock && (
        <LockModal
          lock={activeLock}
          room={room}
          examined={examined}
          hintLevel={hintLevel}
          dispatch={dispatch}
          onClose={() => setLockingId(null)}
        />
      )}

      {activePuzzle && (
        <PuzzleModal
          puzzle={activePuzzle}
          room={room}
          scene={puzzleScene}
          language={language}
          solved={solvedPuzzles}
          hintLevel={hintLevel}
          blindTrust={state.blindTrust}
          dispatch={dispatch}
          onClose={() => setPuzzleId(null)}
        />
      )}

      {/* 터미널형(console·core)은 ConsoleTerminal, 그 외(keypad)는 물리 키패드 */}
      {padOpen && escape.terminal && (
        <ConsoleTerminal
          room={room}
          escape={escape}
          solvedPuzzles={solvedPuzzles}
          escapeGuard={state.escapeGuard}
          dispatch={dispatch}
          onClose={() => setPadOpen(false)}
        />
      )}

      {padOpen && !escape.terminal && (
        <Keypad
          room={room}
          dispatch={dispatch}
          onClose={() => setPadOpen(false)}
        />
      )}
    </>
  );
}
