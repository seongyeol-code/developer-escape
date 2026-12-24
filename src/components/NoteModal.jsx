import { useEffect } from 'react';
import { X, BookOpen, FileCode, Search, ArrowUpRight } from 'lucide-react';
import { GAME, escapeHotspotFor, firstCommentOf } from '../data/content.js';

/**
 * 조사 노트 모달 — 플레이어가 이미 발견한 단서와 확보한 코드 숫자만 한눈에 모아 보여준다.
 * - 순서가 공개된 방(Room 1·3): 자리 슬롯(1..n)별 확보 현황 표시
 * - 순서 자체가 추론 대상인 방(Room 2, hidesOrder:true): 플레이어가 '푼 순서'대로 나열하고,
 *   각 파일의 첫 줄 주석(# ...)을 함께 보여줘 모달 7개를 오가는 기억 부담만 덜어 준다(정답 순서 노출 없음).
 */
export default function NoteModal({
  room,
  language,
  examined,
  unlockedLocks,
  solvedPuzzles,
  onSelectPuzzle,
  onSelectObject,
  onClose,
}) {
  const N = GAME.notes;
  const hidesOrder = room.hidesOrder === true;
  const slotLabel = escapeHotspotFor(room).slotLabel;

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // 순수 단서 사물(directPuzzleId가 없는 사물) 중 이미 조사한 것만 표시
  const examinedClues = room.objects.filter(o => !o.directPuzzleId && examined.has(o.id));

  // 플레이어가 푼 순서 그대로 보존된 퍼즐 목록
  const solvedInOrder = [...solvedPuzzles]
    .map(id => room.puzzles.find(p => p.id === id))
    .filter(Boolean);

  // 순서 공개 방에서 슬롯(1..n) 배열. 자물쇠가 열렸거나 사물을 이미 조사한 퍼즐은 클릭 이동 허용.
  const canOpenPuzzle = puzzle => {
    if (solvedPuzzles.has(puzzle.id)) return true;
    if (room.hasLocks === false) {
      const holder = room.objects.find(o => o.directPuzzleId === puzzle.id);
      return holder ? examined.has(holder.id) : false;
    }
    const lock = room.locks.find(l => l.reveals === puzzle.id);
    return lock ? unlockedLocks.has(lock.id) : false;
  };

  const orderedPuzzles = [...room.puzzles].sort((a, b) => a.reward.position - b.reward.position);

  return (
    <div className="de-overlay" onClick={onClose}>
      <div
        className="de-modal de-note-modal"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-label={N.title}
      >
        <div className="de-mhead">
          <div className="mt">
            <span className="typ">
              <BookOpen size={11} style={{ display: 'inline', verticalAlign: 'middle' }} /> 노트
            </span>
            {room.name} · {N.title}
          </div>
          <button className="de-x" onClick={onClose} aria-label="닫기"><X size={18} /></button>
        </div>

        <div className="de-mbody">
          {/* 1. 확보한 코드 자리 / 복구 모듈 */}
          <div className="note-section">
            <div className="note-h">
              <span>{hidesOrder ? N.modulesTitle : `${N.digitsTitle} (${slotLabel})`}</span>
              <span className="note-count">{solvedInOrder.length} / {room.puzzles.length}</span>
            </div>

            {hidesOrder ? (
              <>
                <p className="note-hint">{N.orderHint}</p>
                {solvedInOrder.length === 0 ? (
                  <p className="note-empty">{N.emptyDigits}</p>
                ) : (
                  <div className="note-mod-list">
                    {solvedInOrder.map(p => {
                      const comment = firstCommentOf(p.code[language]);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          className="note-mod-card"
                          onClick={() => onSelectPuzzle(p.id)}
                        >
                          <div className="note-mod-top">
                            <span className="de-mono note-mod-file">
                              <FileCode size={13} />
                              {p.fileName ?? p.label}
                            </span>
                            <span className="note-mod-label">{p.label}</span>
                            <b className="de-mono note-mod-digit">{p.reward.digit}</b>
                          </div>
                          {comment && (
                            <p className="de-mono note-mod-comment"># {comment}</p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="note-slots">
                {orderedPuzzles.map(p => {
                  const done = solvedPuzzles.has(p.id);
                  const reachable = canOpenPuzzle(p);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`note-slot${done ? ' done' : ''}${reachable ? ' clickable' : ''}`}
                      disabled={!reachable}
                      onClick={() => reachable && onSelectPuzzle(p.id)}
                    >
                      <span className="note-slot-pos">{p.reward.position}번째</span>
                      <span className="de-mono note-slot-digit">{done ? p.reward.digit : '?'}</span>
                      <span className="note-slot-name">
                        {done || reachable ? (p.fileName ?? p.label) : '미발견'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. 발견한 단서 메모 */}
          {room.objects.some(o => !o.directPuzzleId) && (
            <div className="note-section">
              <div className="note-h">
                <span>{N.cluesTitle}</span>
                <span className="note-count">
                  {examinedClues.length} / {room.objects.filter(o => !o.directPuzzleId).length}
                </span>
              </div>

              {examinedClues.length === 0 ? (
                <p className="note-empty">{N.emptyClues}</p>
              ) : (
                <div className="note-clue-list">
                  {examinedClues.map(obj => (
                    <button
                      key={obj.id}
                      type="button"
                      className="note-clue-card"
                      onClick={() => onSelectObject(obj.id)}
                    >
                      <div className="note-clue-head">
                        <Search size={12} />
                        <b>{obj.label}</b>
                        <ArrowUpRight size={13} className="note-jump" />
                      </div>
                      <p className="note-clue-body">{obj.examine}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="de-actions">
          <span className="grow" />
          <button className="de-btn de-btn-ghost" onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  );
}
