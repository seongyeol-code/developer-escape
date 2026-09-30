import { useState, useEffect, useRef } from 'react';
import { escapeCodeOf } from '../data/content.js';

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['del', '0', 'enter'],
];

export default function Keypad({ room, dispatch, onClose }) {
  const code = escapeCodeOf(room);
  const len = code.length; // 자릿수는 퍼즐 개수에서 파생

  const [digits, setDigits] = useState('');
  const [flash, setFlash] = useState(null); // null | 'ok' | 'err'
  const [shake, setShake] = useState(false);
  const [locked, setLocked] = useState(false);
  const timeouts = useRef([]);

  useEffect(() => () => timeouts.current.forEach(clearTimeout), []);

  const after = (ms, fn) => { timeouts.current.push(setTimeout(fn, ms)); };

  const pressDigit = d => {
    if (locked || digits.length >= len) return;
    setDigits(digits + d);
  };

  const pressDel = () => {
    if (locked) return;
    setDigits(digits.slice(0, -1));
  };

  const submit = () => {
    if (locked || digits.length !== len) return;
    setLocked(true);
    if (digits === code) {
      setFlash('ok');
      after(400, () => dispatch({ type: 'ENTER_PAD' }));
    } else {
      setFlash('err');
      setShake(true);
      after(300, () => setShake(false));
      after(500, () => {
        setDigits('');
        setFlash(null);
        setLocked(false);
      });
    }
  };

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
  }, [digits, locked]);

  return (
    <div className="de-overlay" onClick={onClose}>
      <div
        className={`kp-modal${shake ? ' kp-shake' : ''}`}
        onClick={e => e.stopPropagation()}
      >
        <div className="kp-title">긴급 탈출 코드 입력</div>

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
