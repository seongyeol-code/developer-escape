import { useState, useEffect, useRef, useCallback } from 'react';
import { X } from 'lucide-react';
import { escapeCodeOf, aiSuggestedCodeOf } from '../data/content.js';
import { sfx } from '../audio/sfx.js';

/**
 * 관리자 콘솔 탈출 모달 (room.escape.kind === 'console').
 * - requiresAllSolved: 방의 모듈(퍼즐)을 전부 복구해야 코드 입력을 받는다.
 * - lockout: 연속 실패 시 콘솔 잠금. 잠금 상태는 reducer(escapeGuard)에 있어 모달을 닫아도 유지된다.
 * - 복구한 모듈은 '푼 순서'로 나열한다. 정답 자리 순서로 나열하면 메타퍼즐 답을 흘린다.
 * - aiSuggestion: AI가 자기 계산 코드를 권한다(함정). 그대로 넣으면 실패 + 맹신 기록.
 * - 문구(제목·명령·소개·머리표·프롬프트·테마)는 escapeKinds[kind].terminal 데이터.
 */
export default function ConsoleTerminal({ room, escape, solvedPuzzles, escapeGuard, dispatch, onClose }) {
  const code = escapeCodeOf(room);
  const len = code.length;
  const term = escape.terminal; // 종류별 터미널 문구 (content.js escapeKinds[kind].terminal)
  const suggested = escape.aiSuggestion ? aiSuggestedCodeOf(room) : null;
  const spaced = s => s.split('').join(' ');
  const total = room.puzzles.length;

  // Set은 삽입 순서를 보존한다 → 플레이어가 푼 순서 그대로
  const recovered = [...solvedPuzzles]
    .map(id => room.puzzles.find(p => p.id === id))
    .filter(Boolean);
  const gated = escape.requiresAllSolved && recovered.length < total;

  const [value, setValue] = useState('');
  const [log, setLog] = useState([]);      // 이번에 연 동안의 인증 시도 기록
  const [phase, setPhase] = useState('idle'); // idle | ok
  const [now, setNow] = useState(() => Date.now());
  const inputRef = useRef(null);
  const bodyRef = useRef(null);
  const timeouts = useRef([]);

  const lockedMs = Math.max(0, escapeGuard.lockedUntil - now);
  const locked = lockedMs > 0;
  const maxFailures = escape.lockout?.maxFailures;

  // 잠금 카운트다운
  useEffect(() => {
    if (!locked) return undefined;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [locked]);

  // 잠금이 풀리면 입력칸으로 포커스 복귀
  useEffect(() => {
    if (!locked && !gated && phase === 'idle') inputRef.current?.focus({ preventScroll: true });
  }, [locked, gated, phase]);

  useEffect(() => () => timeouts.current.forEach(clearTimeout), []);

  // 인증 성공 후 연출 중에 모달이 닫혀도(Esc·바깥 클릭·N) 탈출이 취소되지 않게, 언마운트 시 바로 넘긴다.
  const exitPending = useRef(false);
  const finishExit = useCallback(() => {
    if (!exitPending.current) return;
    exitPending.current = false;
    dispatch({ type: 'ENTER_PAD' });
  }, [dispatch]);
  useEffect(() => finishExit, [finishExit]);

  // 새 로그가 생기면 맨 아래로
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [log, locked]);

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = () => attempt(value, false);

  // fromAi: AI 제안 코드를 그대로 넣은 시도 → 틀리면 맹신으로도 기록
  const attempt = (raw, fromAi) => {
    if (gated || locked || phase !== 'idle' || raw.length !== len) return;
    const tried = raw;
    setValue('');
    if (tried === code) {
      setPhase('ok');
      sfx.unlock();
      setLog(l => [...l, { kind: 'in', text: tried }, { kind: 'ok', text: term.success }]);
      exitPending.current = true;
      timeouts.current.push(setTimeout(finishExit, 1100));
      return;
    }
    sfx.error();
    const lines = [{ kind: 'in', text: tried }];
    if (fromAi) {
      dispatch({ type: 'BLIND_TRUST', key: `escape:${room.id}` });
      lines.push({ kind: 'err', text: '✗ AI가 계산한 코드는 틀렸다. 검증하지 않은 값이다.' });
    }
    if (escape.lockout) {
      const failuresAfter = escapeGuard.failures + 1;
      if (failuresAfter >= maxFailures) {
        lines.push({ kind: 'err', text: `✗ 인증 실패 (${maxFailures}/${maxFailures}) — 연속 실패로 콘솔을 잠근다.` });
      } else {
        lines.push({ kind: 'err', text: `✗ 인증 실패 (${failuresAfter}/${maxFailures})` });
      }
      dispatch({ type: 'ESCAPE_FAIL', now: Date.now(), lockout: escape.lockout });
      setNow(Date.now());
    } else {
      lines.push({ kind: 'err', text: '✗ 인증 실패' });
    }
    setLog(l => [...l, ...lines]);
  };

  const onChange = e => {
    const next = e.target.value.replace(/\D/g, '').slice(0, len);
    if (next !== value) sfx.key();
    setValue(next);
  };

  const slots = Array.from({ length: len }, (_, i) => value[i] ?? '_').join(' ');

  return (
    <div className="de-overlay" onClick={onClose}>
      <div
        className={`ct-modal${term.theme ? ` ct-theme-${term.theme}` : ''}${phase === 'ok' ? ' ct-success' : ''}`}
        onClick={e => { e.stopPropagation(); inputRef.current?.focus({ preventScroll: true }); }}
        role="dialog"
        aria-label={escape.label}
      >
        <div className="ct-head">
          <span className="ct-dot" />
          <span className="ct-title">{term.title}</span>
          <button className="ct-x" onClick={onClose} aria-label="닫기"><X size={16} /></button>
        </div>

        <div className="ct-body" ref={bodyRef}>
          <p className="ct-line ct-dim">{term.command}</p>
          <p className="ct-line">{term.intro.replace('{len}', len)}</p>
          {suggested && (
            <p className="ct-line ct-ai">[{term.tag}] {term.suggestion.replace('{code}', spaced(suggested))}</p>
          )}
          <p className="ct-line">[scan] {term.listLabel} {recovered.length}/{total}</p>
          {recovered.map(p => (
            <p key={p.id} className="ct-line ct-mod">
              {/* 자리 순서가 추론 대상이 아닌 방은 자리 번호를 함께 보여준다 (Room 2는 숨김) */}
              <span>  ✓ {room.hidesOrder ? '' : `[${p.reward.position}] `}{p.fileName ?? p.label}</span>
              <span className="ct-leader" />
              <b>{p.reward.digit}</b>
            </p>
          ))}

          {gated ? (
            <p className="ct-line ct-warn">
              [{term.tag}] {term.gated.replace('{left}', total - recovered.length)}
            </p>
          ) : (
            <>
              {log.map((l, i) => (
                <p key={i} className={`ct-line ct-${l.kind}`}>
                  {l.kind === 'in' ? `${term.prompt}> ${spaced(l.text)}` : `[${term.tag}] ${l.text}`}
                </p>
              ))}

              {locked ? (
                <p className="ct-line ct-warn">
                  [lock] 콘솔 잠김 — {Math.ceil(lockedMs / 1000)}초 후 재시도
                </p>
              ) : phase === 'idle' && (
                <label className="ct-line ct-prompt">
                  <span>{term.prompt}&gt; </span>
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
            </>
          )}
        </div>

        {!gated && !locked && phase === 'idle' && (
          <div className="ct-foot">
            {escape.lockout && escapeGuard.failures > 0 && (
              <span className="ct-remaining">남은 시도 {maxFailures - escapeGuard.failures}회</span>
            )}
            <span className="grow" />
            {suggested && (
              <button className="ct-btn ct-btn-ai" onClick={() => attempt(suggested, true)}>
                AI 제안 코드 입력
              </button>
            )}
            <button className="ct-btn" onClick={submit} disabled={value.length !== len}>인증 ↵</button>
          </div>
        )}
      </div>
    </div>
  );
}
