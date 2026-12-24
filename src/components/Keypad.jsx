import { useState, useEffect, useRef, useCallback } from 'react';
import { GAME, escapeCodeOf, escapeHotspotFor } from '../data/content.js';
import { sfx } from '../audio/sfx.js';

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['del', '0', 'enter'],
];

export default function Keypad({ room, dispatch, onClose }) {
  const code = escapeCodeOf(room);
  const len = code.length; // 자릿수는 퍼즐 개수에서 파생
  const eggs = GAME.escapeKinds[escapeHotspotFor(room).kind].easterEggs;

  const [digits, setDigits] = useState('');
  const [flash, setFlash] = useState(null); // null | 'ok' | 'err'
  const [shake, setShake] = useState(false);
  const [egg, setEgg] = useState(null); // 이스터에그 문구. 다음 숫자를 누를 때까지 유지
  const [locked, setLocked] = useState(false);
  const timeouts = useRef([]);

  useEffect(() => () => timeouts.current.forEach(clearTimeout), []);

  // 인증 성공 후 연출 중에 모달이 닫혀도(Esc·바깥 클릭·N) 탈출이 취소되지 않게, 언마운트 시 바로 넘긴다.
  const exitPending = useRef(false);
  const finishExit = useCallback(() => {
    if (!exitPending.current) return;
    exitPending.current = false;
    dispatch({ type: 'ENTER_PAD' });
  }, [dispatch]);
  useEffect(() => finishExit, [finishExit]);

  const after = useCallback((ms, fn) => {
    timeouts.current.push(setTimeout(fn, ms));
  }, []);

  const pressDigit = useCallback(d => {
    if (locked) return;
    sfx.key();
    setEgg(null);
    setDigits(prev => (prev.length >= len ? prev : prev + d));
  }, [locked, len]);

  const pressDel = useCallback(() => {
    if (locked) return;
    sfx.key();
    setDigits(prev => prev.slice(0, -1));
  }, [locked]);

  const submit = useCallback(() => {
    if (locked || digits.length !== len) return;
    setLocked(true);
    if (digits === code) {
      setFlash('ok');
      sfx.unlock();
      exitPending.current = true;
      after(400, finishExit);
    } else {
      setFlash('err');
      setEgg(eggs?.[digits] ?? null);
      setShake(true);
      sfx.error();
      after(300, () => setShake(false));
      after(500, () => {
        setDigits('');
        setFlash(null);
        setLocked(false);
      });
    }
  }, [locked, digits, len, code, eggs, finishExit, after]);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') { onClose(); return; }
      if (locked) return;
      if (e.key >= '0' && e.key <= '9') { pressDigit(e.key); return; }
      if (e.key === 'Backspace') { pressDel(); return; }
      if (e.key === 'Enter') { submit(); return; }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, onClose, pressDigit, pressDel, submit]);

  return (
    <div className="de-overlay" onClick={onClose}>
      <div
        className={`kp-modal${shake ? ' kp-shake' : ''}`}
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-label="긴급 탈출 키패드"
      >
        <div className={`kp-title${egg ? ' kp-egg' : ''}`} aria-live="polite">
          {egg ?? '긴급 탈출 코드 입력'}
        </div>

        <div className={`kp-display${flash ? ` flash-${flash}` : ''}`}>
          {Array.from({ length: len }).map((_, i) => (
            <span key={i} className="kp-digit">{digits[i] ?? '·'}</span>
          ))}
        </div>

        <div className="kp-grid">
          {ROWS.flat().map(key => {
            if (key === 'del') {
              return (
                <button
                  key={key}
                  className="kp-btn"
                  onClick={pressDel}
                  disabled={locked}
                  aria-label="지우기"
                >⌫</button>
              );
            }
            if (key === 'enter') {
              return (
                <button
                  key={key}
                  className="kp-btn kp-btn-enter"
                  onClick={submit}
                  disabled={locked || digits.length !== len}
                  aria-label="확인"
                >▶</button>
              );
            }
            return (
              <button
                key={key}
                className="kp-btn"
                onClick={() => pressDigit(key)}
                disabled={locked}
              >{key}</button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
