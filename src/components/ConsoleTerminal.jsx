import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { escapeCodeOf } from '../data/content.js';

/**
 * 관리자 콘솔 탈출 모달 (room.escape.kind === 'console').
 * - 복구한 모듈은 '푼 순서'로 나열한다. 정답 자리 순서로 나열하면 메타퍼즐 답을 흘린다.
 */
export default function ConsoleTerminal({ room, escape, solvedPuzzles, dispatch, onClose }) {
  const code = escapeCodeOf(room);
  const len = code.length;
  const total = room.puzzles.length;

  // Set은 삽입 순서를 보존한다 → 플레이어가 푼 순서 그대로
  const recovered = [...solvedPuzzles]
    .map(id => room.puzzles.find(p => p.id === id))
    .filter(Boolean);

  const [value, setValue] = useState('');
  const [log, setLog] = useState([]);      // 이번에 연 동안의 인증 시도 기록
  const [phase, setPhase] = useState('idle'); // idle | ok
  const inputRef = useRef(null);
  const bodyRef = useRef(null);
  const timeouts = useRef([]);

  useEffect(() => {
    if (phase === 'idle') inputRef.current?.focus({ preventScroll: true });
  }, [phase]);

  useEffect(() => () => timeouts.current.forEach(clearTimeout), []);

  // 새 로그가 생기면 맨 아래로
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [log]);

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = () => {
    if (phase !== 'idle' || value.length !== len) return;
    const attempt = value;
    setValue('');
    if (attempt === code) {
      setPhase('ok');
      setLog(l => [...l, { kind: 'in', text: attempt }, { kind: 'ok', text: '✓ 인증 성공. 비상 도어 락 해제 중…' }]);
      timeouts.current.push(setTimeout(() => dispatch({ type: 'ENTER_PAD' }), 1100));
      return;
    }
    setLog(l => [...l, { kind: 'in', text: attempt }, { kind: 'err', text: '✗ 인증 실패' }]);
  };

  const onChange = e => setValue(e.target.value.replace(/\D/g, '').slice(0, len));

  const slots = Array.from({ length: len }, (_, i) => value[i] ?? '_').join(' ');

  return (
    <div className="de-overlay" onClick={onClose}>
      <div
        className={`ct-modal${phase === 'ok' ? ' ct-success' : ''}`}
        onClick={e => { e.stopPropagation(); inputRef.current?.focus({ preventScroll: true }); }}
        role="dialog"
        aria-label={escape.label}
      >
        <div className="ct-head">
          <span className="ct-dot" />
          <span className="ct-title">srv-room-01 · admin console</span>
          <button className="ct-x" onClick={onClose} aria-label="닫기"><X size={16} /></button>
        </div>

        <div className="ct-body" ref={bodyRef}>
          <p className="ct-line ct-dim">$ sudo door-override --unlock</p>
          <p className="ct-line">[auth] 비상 도어 오버라이드. 복구된 모듈의 출력값 {len}자리로 인증한다.</p>
          <p className="ct-line">[scan] 복구된 모듈 {recovered.length}/{total}</p>
          {recovered.map(p => (
            <p key={p.id} className="ct-line ct-mod">
              <span>  ✓ {p.fileName ?? p.label}</span>
              <span className="ct-leader" />
              <b>{p.reward.digit}</b>
            </p>
          ))}

          {log.map((l, i) => (
            <p key={i} className={`ct-line ct-${l.kind}`}>
              {l.kind === 'in' ? `override> ${l.text.split('').join(' ')}` : `[auth] ${l.text}`}
            </p>
          ))}

          {phase === 'idle' && (
            <label className="ct-line ct-prompt">
              <span>override&gt; </span>
              <span className="ct-slots" aria-hidden="true">{slots}</span>
              <span className="ct-cursor" aria-hidden="true" />
              <input
                ref={inputRef}
                className="ct-input"
                value={value}
                onChange={onChange}
                onKeyDown={e => e.key === 'Enter' && submit()}
                inputMode="numeric"
                autoComplete="off"
                aria-label={`오버라이드 코드 ${len}자리`}
              />
            </label>
          )}
        </div>

        {phase === 'idle' && (
          <div className="ct-foot">
            <span className="grow" />
            <button className="ct-btn" onClick={submit} disabled={value.length !== len}>인증 ↵</button>
          </div>
        )}
      </div>
    </div>
  );
}
