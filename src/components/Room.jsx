import { useState } from 'react';
import { KeyRound, ChevronRight } from 'lucide-react';
import Hotspot from './Hotspot.jsx';
import ExamineModal from './ExamineModal.jsx';
import LockModal from './LockModal.jsx';
import PuzzleModal from './PuzzleModal.jsx';
import ClueNote from './ClueNote.jsx';
import Keypad from './Keypad.jsx';

export default function Room({ room, state, dispatch }) {
  const [examining, setExamining]   = useState(null); // objectId
  const [lockingId, setLockingId]   = useState(null); // lockId
  const [puzzleId, setPuzzleId]     = useState(null); // puzzleId
  const [padOpen, setPadOpen]       = useState(false);
  const [introDone, setIntroDone]   = useState(false);

  const { examined, unlockedLocks, revealedPuzzles, solvedPuzzles, hintLevel, language } = state;

  const solvedCount = room.puzzles.filter(p => solvedPuzzles.has(p.id)).length;
  const totalPuzzles = room.puzzles.length;

  // ── handlers ──────────────────────────────────────────────────────────────

  const openObject = obj => {
    dispatch({ type: 'EXAMINE', objectId: obj.id });
    setExamining(obj.id);
  };

  const openLock = lock => {
    if (unlockedLocks.has(lock.id)) {
      // lock already open → show the revealed puzzle
      const puzzle = room.puzzles.find(p => p.id === lock.reveals);
      if (puzzle) setPuzzleId(puzzle.id);
    } else {
      setLockingId(lock.id);
    }
  };

  // ── hotspot state classes ──────────────────────────────────────────────────

  const objectClass = obj => examined.has(obj.id) ? 'examined' : '';

  const lockClass = lock => {
    if (!unlockedLocks.has(lock.id)) return 'lock-locked';
    const puzzle = room.puzzles.find(p => p.id === lock.reveals);
    if (puzzle && solvedPuzzles.has(puzzle.id)) return 'lock-solved';
    return 'lock-unlocked';
  };

  const lockBadge = lock => {
    if (!unlockedLocks.has(lock.id)) return null;
    const puzzle = room.puzzles.find(p => p.id === lock.reveals);
    if (puzzle && solvedPuzzles.has(puzzle.id)) return 'check';
    return 'alert';
  };

  const lockIcon = lock =>
    unlockedLocks.has(lock.id) ? 'LockOpen' : lock.icon;

  // ── active data ────────────────────────────────────────────────────────────

  const activeObject  = examining ? room.objects.find(o => o.id === examining) : null;
  const activeLock    = lockingId ? room.locks.find(l => l.id === lockingId)   : null;
  const activePuzzle  = puzzleId  ? room.puzzles.find(p => p.id === puzzleId)  : null;

  return (
    <>
      {/* ── top bar ────────────────────────────────────────────────────── */}
      <div className="de-topbar">
        <div className="left">
          <span className="de-tag">
            <span className="dot" />
            시스템 이상 · 원인 불명
          </span>
          <span className="de-room-name">{room.name}</span>
        </div>
        <div className="de-progress">
          해결한 코드 <b>{solvedCount}</b> / {totalPuzzles}
        </div>
      </div>

      {/* ── room scene ─────────────────────────────────────────────────── */}
      <div className="de-room">
        <div className="de-floor" />

        {/* intro overlay */}
        {!introDone && (
          <div className="de-intro-overlay">
            <div className="de-intro-box">
              <p>{room.intro}</p>
              <button className="de-btn de-btn-primary" style={{ maxWidth: 240, margin: '0 auto' }} onClick={() => setIntroDone(true)}>
                조사 시작 <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {/* objects */}
        {room.objects.map(obj => (
          <Hotspot
            key={obj.id}
            data={obj}
            stateClass={objectClass(obj)}
            badge={examined.has(obj.id) ? 'check' : null}
            onClick={() => openObject(obj)}
          />
        ))}

        {/* locks */}
        {room.locks.map(lock => (
          <Hotspot
            key={lock.id}
            data={{ ...lock, icon: lockIcon(lock) }}
            stateClass={lockClass(lock)}
            badge={lockBadge(lock)}
            onClick={() => openLock(lock)}
          />
        ))}

        {/* keypad */}
        <div className="de-pad-anchor">
          <div className="de-pad" onClick={() => setPadOpen(true)} role="button" tabIndex={0}>
            <span className="pico"><KeyRound size={20} /></span>
            <span className="pt">
              <span className="t1">긴급 탈출 전자패드</span>
              <span className="t2">{room.escapeDigits}자리 코드를 입력해 문을 연다</span>
            </span>
            <ChevronRight size={18} color="var(--cyan)" />
          </div>
        </div>
      </div>

      {/* ── clue note ──────────────────────────────────────────────────── */}
      <ClueNote room={room} state={state} />

      {/* ── modals ─────────────────────────────────────────────────────── */}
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
          language={language}
          solved={solvedPuzzles}
          hintLevel={hintLevel}
          dispatch={dispatch}
          onClose={() => setPuzzleId(null)}
        />
      )}

      {padOpen && (
        <Keypad
          room={room}
          dispatch={dispatch}
          onClose={() => setPadOpen(false)}
        />
      )}
    </>
  );
}
