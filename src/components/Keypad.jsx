import { useState } from 'react';
import { X, KeyRound, AlertTriangle } from 'lucide-react';
import { escapeCodeOf } from '../data/content.js';

export default function Keypad({ room, dispatch, onClose }) {
  const code = escapeCodeOf(room);
  const len = room.escapeDigits;
  const [digits, setDigits] = useState(Array(len).fill(''));
  const [err, setErr] = useState(false);

  const focusNext = i => document.getElementById(`de-pad-${i}`)?.focus();

  const submit = () => {
    if (digits.join('') === code) {
      dispatch({ type: 'ENTER_PAD' });
    } else {
      setErr(true);
      setTimeout(() => setErr(false), 400);
    }
  };

  return (
    <div className="de-overlay" onClick={onClose}>
      <div
        className={`de-modal${err ? ' de-shake' : ''}`}
        style={{ maxWidth: 420 }}
        onClick={e => e.stopPropagation()}
      >
        <div className="de-mhead">
          <div className="mt">
            <KeyRound size={18} color="var(--cyan)" /> 긴급 탈출 전자패드
          </div>
          <button className="de-x" onClick={onClose} aria-label="닫기"><X size={18} /></button>
        </div>

        <div className="de-mbody">
          <p className="de-prompt">
            단서로 조합한 {len}자리 코드를 입력하라. 자리가 맞으면 문이 열린다.
          </p>
          <div className="de-digits">
            {digits.map((d, i) => (
              <input
                key={i}
                id={`de-pad-${i}`}
                className="de-digit"
                inputMode="numeric"
                maxLength={1}
                value={d}
                onChange={e => {
                  const v = e.target.value.replace(/\D/g, '').slice(-1);
                  setDigits(arr => { const next = [...arr]; next[i] = v; return next; });
                  if (v && i < len - 1) focusNext(i + 1);
                }}
                onKeyDown={e => {
                  if (e.key === 'Backspace' && !digits[i] && i > 0) focusNext(i - 1);
                  if (e.key === 'Enter') submit();
                }}
              />
            ))}
          </div>
          {err && (
            <div className="de-feedback err" style={{ justifyContent: 'center', marginTop: 12 }}>
              <AlertTriangle size={16} /> 코드가 맞지 않는다. 단서 노트를 다시 확인해봐.
            </div>
          )}
        </div>

        <div className="de-actions">
          <span className="grow" />
          <button
            className="de-btn de-btn-primary"
            style={{ width: 'auto' }}
            onClick={submit}
          >
            코드 입력 · 문 열기
          </button>
        </div>
      </div>
    </div>
  );
}
