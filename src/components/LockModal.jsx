import { useState, useEffect, useRef } from 'react';
import { X, Lock, AlertTriangle, Check, Lightbulb, Search } from 'lucide-react';
import { isCorrect } from '../data/content.js';
import { sfx } from '../audio/sfx.js';

export default function LockModal({ lock, room, examined, hintLevel, dispatch, onClose }) {
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState(null);
  const inputRef = useRef(null);

  const isOpened = feedback?.type === 'ok';

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const unexamined = lock.needsClues.filter(id => !examined.has(id));
  const missingLabels = unexamined.map(id => {
    const obj = room.objects.find(o => o.id === id);
    return obj ? obj.label : id;
  });

  const hints = lock.hints || [];
  const currentHints = hintLevel[lock.id] || 0;

  const submit = () => {
    if (isOpened) return;
    if (isCorrect(input, lock.answers)) {
      dispatch({ type: 'OPEN_LOCK', lockId: lock.id, puzzleId: lock.reveals });
      sfx.unlock();
      setFeedback({ type: 'ok', msg: '자물쇠가 열렸다. 안에서 코드 파일이 나왔다.' });
    } else {
      sfx.error();
      setFeedback({ type: 'err', msg: '맞지 않는다. 단서를 다시 살펴봐라.' });
    }
  };

  return (
    <div className="de-overlay" onClick={onClose}>
      <div
        className="de-modal"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-label={lock.label}
      >
        <div className="de-mhead">
          <div className="mt">
            <span className="typ-alert">
              <Lock size={11} style={{ display: 'inline', verticalAlign: 'middle' }} />{' '}자물쇠
            </span>
            {lock.label}
          </div>
          <button className="de-x" onClick={onClose} aria-label="닫기"><X size={18} /></button>
        </div>

        <div className="de-mbody">
          {/* needsClues 안내: 아직 못 본 단서가 있을 때만, 정답은 절대 노출 안 함 */}
          {!isOpened && missingLabels.length > 0 && (
            <div className="de-clue-warn">
              <Search size={14} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                <b>{missingLabels.join(', ')}</b>을(를) 아직 살펴보지 않았다.
                먼저 조사해 단서를 모아보면 실마리가 보일 것이다.
              </span>
            </div>
          )}

          <p className="de-prompt">{lock.riddle}</p>

          {!isOpened && (
            <input
              ref={inputRef}
              className="de-input de-mono"
              placeholder="추론한 답을 입력하라…"
              value={input}
              onChange={e => { setInput(e.target.value); setFeedback(null); }}
              onKeyDown={e => e.key === 'Enter' && submit()}
            />
          )}

          {feedback && (
            <div className={`de-feedback ${feedback.type}`}>
              {feedback.type === 'err'
                ? <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                : <Check size={16} style={{ flexShrink: 0, marginTop: 1 }} />}
              <span>{feedback.msg}</span>
            </div>
          )}

          {/* 힌트는 자물쇠가 열리기 전에만 표시 */}
          {!isOpened && currentHints > 0 && (
            <div className="de-hintbox">
              {hints.slice(0, currentHints).map((h, i) => (
                <div className="de-hint" key={i}>
                  <Lightbulb size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span><b>힌트 {i + 1}.</b> {h}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="de-actions">
          {/* 자물쇠가 열리기 전이고 힌트가 남아 있을 때만 힌트 버튼 표시 */}
          {!isOpened && currentHints < hints.length && (
            <button
              className="de-btn de-btn-ghost"
              onClick={() => {
                sfx.hint();
                dispatch({ type: 'SHOW_HINT', id: lock.id, max: hints.length });
              }}
            >
              <Lightbulb size={15} />
              힌트 ({currentHints}/{hints.length})
            </button>
          )}
          <span className="grow" />
          {isOpened ? (
            <button className="de-btn de-btn-ghost" onClick={onClose}>닫기</button>
          ) : (
            <button className="de-btn de-btn-primary" style={{ width: 'auto' }} onClick={submit}>
              입력
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
