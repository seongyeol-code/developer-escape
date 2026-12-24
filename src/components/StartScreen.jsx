import { AlertTriangle, ChevronRight, Lock, RotateCcw } from 'lucide-react';
import { GAME, ROOMS } from '../data/content.js';
import { formatDuration } from '../state/gameReducer.js';

export default function StartScreen({ language, savedProgress, onStartNew, onResume, dispatch }) {
  const savedRoom = savedProgress
    ? ROOMS.find(r => r.id === savedProgress.currentRoomId)
    : null;
  const savedSolved = savedRoom
    ? savedRoom.puzzles.filter(p => savedProgress.solvedPuzzles.has(p.id)).length
    : 0;

  return (
    <div className="de-start">
      <div className="de-eyebrow">
        <AlertTriangle size={14} /> EMERGENCY · SYSTEM CORRUPTED
      </div>
      <h1 className="de-title">
        개발자의 <span className="glitch">방탈출</span>
      </h1>
      <div className="de-sub de-mono">{GAME.subtitle} — buggy AI containment</div>

      <div className="de-story">{GAME.premise}</div>

      <div className="de-langwrap">
        <div className="de-langhead">주력 언어 선택</div>
        <div className="de-langs">
          {GAME.languages.map(l => (
            <button
              key={l.id}
              type="button"
              className={`de-lang${language === l.id ? ' sel' : ''}${l.available ? '' : ' off'}`}
              disabled={!l.available}
              onClick={() => l.available && dispatch({ type: 'SET_LANGUAGE', language: l.id })}
            >
              {l.label}
              {!l.available && (
                <span className="soon"><Lock size={10} /> 곧 추가</span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="de-start-actions">
        {savedRoom ? (
          <>
            <button className="de-btn de-btn-primary" onClick={onResume}>
              이어서 하기 · {savedRoom.name} ({savedSolved}/{savedRoom.puzzles.length} · {formatDuration(savedProgress.elapsedSec)})
              <ChevronRight size={18} />
            </button>
            <button className="de-btn de-btn-ghost de-btn-full" onClick={onStartNew}>
              <RotateCcw size={15} /> 처음부터 새로 시작
            </button>
          </>
        ) : (
          <button className="de-btn de-btn-primary" onClick={onStartNew}>
            탈출 시작 <ChevronRight size={18} />
          </button>
        )}
      </div>

      <p className="de-device-hint">PC 또는 태블릿 가로 화면에서 최적의 경험을 제공합니다 · 단축키: N 조사 노트 / Esc 닫기</p>
    </div>
  );
}
