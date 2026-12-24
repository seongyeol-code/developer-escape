import { useState, useEffect, useCallback } from 'react';
import { ChevronRight, BookOpen, Volume2, VolumeX, Clock, Home } from 'lucide-react';
import { caughtAiCount, escapeHotspotFor } from '../data/content.js';
import { formatDuration } from '../state/gameReducer.js';
import { isMuted, setMuted, sfx } from '../audio/sfx.js';
import { startAmbience } from '../audio/ambience.js';
import Hotspot from './Hotspot.jsx';
import ObjectHotspot from './ObjectHotspot.jsx';
import CoreLight from './CoreLight.jsx';
import ExamineModal from './ExamineModal.jsx';
import LockModal from './LockModal.jsx';
import PuzzleModal from './PuzzleModal.jsx';
import NoteModal from './NoteModal.jsx';
import Keypad from './Keypad.jsx';
import ConsoleTerminal from './ConsoleTerminal.jsx';

export default function Room({ room, state, dispatch, onGoHome }) {
  const [examining, setExamining] = useState(null);
  const [lockingId, setLockingId] = useState(null);
  const [puzzleId, setPuzzleId]   = useState(null);
  const [padOpen, setPadOpen]     = useState(false);
  const [noteOpen, setNoteOpen]   = useState(false);
  const [introDone, setIntroDone] = useState(
    () => state.discovered.size > 0 || state.solvedPuzzles.size > 0 || state.roomCleared.has(room.id)
  );
  const [ripple, setRipple]       = useState(null);
  const [muted, setMutedState]    = useState(() => isMuted());

  const { discovered, examined, unlockedLocks, solvedPuzzles, hintLevel, language } = state;

  // 방 전환 시 로컬 UI state 리셋은 App이 <Room key={room.id}>로 리마운트해서 보장한다.

  const solvedCount     = room.puzzles.filter(p => solvedPuzzles.has(p.id)).length;
  const totalPuzzles    = room.puzzles.length;
  const discoveredCount = room.objects.filter(o => discovered.has(o.id)).length;
  const totalObjects    = room.objects.length;
  const anyModalOpen    = Boolean(examining || lockingId || puzzleId || padOpen || noteOpen);

  // 방 배경음: 방에 있는 동안만 재생. 음소거하거나 방을 나가면 서서히 꺼진다
  useEffect(() => (muted ? undefined : startAmbience(room.ambience)), [room.ambience, muted]);

  // N 키로 조사 노트 토글 (입력칸에 포커스가 있을 땐 무시)
  // e.key는 한글 입력 상태에서 'ㅜ'/'Process'가 되므로 물리 키(e.code)로 판정한다.
  useEffect(() => {
    const onKey = e => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code !== 'KeyN' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (!introDone) return;
      e.preventDefault();
      sfx.click();
      if (!noteOpen) {
        setExamining(null);
        setLockingId(null);
        setPuzzleId(null);
        setPadOpen(false);
      }
      setNoteOpen(!noteOpen);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [introDone, noteOpen]);

  // ── handlers ──────────────────────────────────────────────────────────────

  const toggleMute = () => {
    const next = setMuted(!muted);
    setMutedState(next);
    if (!next) sfx.click();
  };

  const openObject = obj => {
    const isNew = !discovered.has(obj.id);
    dispatch({ type: 'DISCOVER', objectId: obj.id });
    dispatch({ type: 'EXAMINE',  objectId: obj.id });
    if (isNew) sfx.discover();
    else sfx.click();

    if (obj.directPuzzleId) {
      // 자물쇠 없는 방(Room2형): 사물 = 곧 퍼즐. ExamineModal 건너뛰고 바로 연다.
      const puzzle = room.puzzles.find(p => p.id === obj.directPuzzleId);
      if (puzzle) setPuzzleId(puzzle.id);
    } else {
      setExamining(obj.id);
    }
  };

  const openLock = lock => {
    sfx.click();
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

  const closeKeypad = useCallback(() => setPadOpen(false), []);
  const closeNote = useCallback(() => setNoteOpen(false), []);

  // ── hotspot state classes ──────────────────────────────────────────────────

  const lockClass = lock => {
    if (!unlockedLocks.has(lock.id)) return 'lock-locked';
    return solvedPuzzles.has(lock.reveals) ? 'lock-solved' : 'lock-unlocked';
  };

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
          <button
            type="button"
            className="de-icon-btn"
            onClick={onGoHome}
            title="시작 화면으로 (진행 자동 저장)"
            aria-label="시작 화면으로"
          >
            <Home size={15} />
          </button>
          <span className="de-tag">
            <span className="dot" />
            시스템 이상 · 원인 불명
          </span>
          <span className="de-room-name">{room.name}</span>
        </div>
        <div className="de-topbar-right">
          <span className="de-timer de-mono" title="경과 시간 (제한 없음)">
            <Clock size={13} />
            {formatDuration(state.elapsedSec)}
          </span>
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
          <button
            type="button"
            className="de-note-btn"
            onClick={() => { sfx.click(); setNoteOpen(true); }}
            title="조사 노트 열기 (단축키 N)"
            aria-label="조사 노트 열기"
          >
            <BookOpen size={14} />
            <span>노트</span>
          </button>
          <button
            type="button"
            className="de-icon-btn"
            onClick={toggleMute}
            title={muted ? '소리 켜기' : '소리 끄기'}
            aria-label={muted ? '소리 켜기' : '소리 끄기'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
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
                  onClick={e => { e.stopPropagation(); sfx.click(); setIntroDone(true); }}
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
            {/* AI의 틀린 답을 바로잡을 때마다 코어 빛이 불안정해진다. hotspot보다 아래에 깔린다 */}
            {escape.renderAs === 'core' && (
              <CoreLight
                pos={escape.pos}
                caught={caughtAiCount(room, solvedPuzzles, language)}
                paused={anyModalOpen}
              />
            )}

            {/* locks — hasLocks:false인 방(Room2형)은 자물쇠 층 자체가 없어 순회하지 않음 */}
            {room.hasLocks !== false && room.locks.map(lock => (
              <Hotspot
                key={lock.id}
                data={lock}
                stateClass={lockClass(lock)}
                onClick={() => openLock(lock)}
              />
            ))}

            {/* 탈출 인터페이스 hotspot — 방마다 종류가 다르다 (keypad 이미지 / console 단말기 / core 링) */}
            <Hotspot
              data={escape}
              stateClass={`pad-hotspot${solvedCount === totalPuzzles ? ' escape-ready' : ''}`}
              onClick={() => { sfx.click(); setPadOpen(true); }}
            />

            {/* objects — 발견 전 완전히 숨김, ambient glow만. 겹침 시 locks보다 우선 */}
            {room.objects.map(obj => (
              <ObjectHotspot
                key={obj.id}
                data={obj}
                discovered={discovered.has(obj.id)}
                examined={examined.has(obj.id)}
                solved={obj.directPuzzleId ? solvedPuzzles.has(obj.directPuzzleId) : false}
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

      {noteOpen && (
        <NoteModal
          room={room}
          language={language}
          examined={examined}
          unlockedLocks={unlockedLocks}
          solvedPuzzles={solvedPuzzles}
          onSelectPuzzle={id => { setNoteOpen(false); setPuzzleId(id); }}
          onSelectObject={id => { setNoteOpen(false); setExamining(id); }}
          onClose={closeNote}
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
          onClose={closeKeypad}
        />
      )}

      {padOpen && !escape.terminal && (
        <Keypad
          room={room}
          dispatch={dispatch}
          onClose={closeKeypad}
        />
      )}

      {/* 스크린리더용 진행 안내 */}
      {!anyModalOpen && solvedCount === totalPuzzles && (
        <div className="de-sr-only" aria-live="polite">
          모든 코드가 해결되었습니다. {escape.label}을 열어 탈출 코드를 입력하세요.
        </div>
      )}
    </>
  );
}
