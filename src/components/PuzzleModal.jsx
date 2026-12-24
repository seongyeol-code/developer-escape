import { useState, useRef, useEffect } from 'react';
import { X, Check, AlertTriangle, Lightbulb, FileCode, Bot } from 'lucide-react';
import { GAME, isCorrect, escapeHotspotFor } from '../data/content.js';
import { sfx } from '../audio/sfx.js';
import CodeBlock from './CodeBlock.jsx';

const TYPE_LABELS = {
  output: '출력 맞추기',
  blank:  '빈칸 채우기',
  bugfix: '버그 수정',
};
// 무엇을 입력하는지는 type이 아니라 answerFormat이 결정한다.
// (Room 2의 bugfix/blank는 고친 뒤의 '출력값'을 묻는다 — type만 보면 '코드 입력'으로 오안내됨)
const PLACEHOLDERS = {
  'output:output': '출력값 입력…',
  'blank:code':    '빈칸에 들어갈 코드…',
  'blank:output':  '빈칸을 채운 뒤의 출력값 입력…',
  'bugfix:code':   '올바른 코드로 고쳐서 입력…',
  'bugfix:output': '고친 코드의 출력값 입력…',
};
const DEFAULT_FORMAT = { output: 'output', blank: 'code', bugfix: 'code' };

// output을 기대하는 bugfix/blank에서 사용자가 코드 문장을 입력한 흔적 감지
const looksLikeCode = s => /[=():+\-*/[\]{}]|[a-zA-Z_]{3,}/.test((s || '').trim());

export default function PuzzleModal({ puzzle, room, scene, language, solved, hintLevel, blindTrust, dispatch, onClose }) {
  const format = puzzle.answerFormat ?? DEFAULT_FORMAT[puzzle.type];
  const ai = puzzle.ai ?? null;
  const FB = GAME.feedback;
  // AI 답이 맞는지는 데이터에 적지 않고 정답 목록과 비교해 파생한다
  const aiRight = ai ? isCorrect(ai.claim, puzzle.answers[language]) : false;
  const trustedWrong = ai ? blindTrust.has(puzzle.id) : false;
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState(null);
  const inputRef = useRef(null);

  // autoFocus는 입력칸이 보이도록 모달 본문을 맨 아래로 스크롤해 버린다.
  // 코드가 길면 파일명·첫 줄 주석(순서 단서)·프롬프트가 화면 밖으로 밀리므로 스크롤 없이 포커스만.
  useEffect(() => { inputRef.current?.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const isSolved = solved.has(puzzle.id);
  const hints = puzzle.hints || [];
  const currentHints = hintLevel[puzzle.id] || 0;
  const hidesOrder = room?.hidesOrder === true;

  const slotLabel = escapeHotspotFor(room).slotLabel;
  const solvedPrefix = hidesOrder ? '얻은 숫자: ' : `${slotLabel} ${puzzle.reward.position}번째 자리: `;
  const solvedMsgPlain = `${solvedPrefix}${puzzle.reward.digit}`;

  const submit = () => {
    if (isCorrect(input, puzzle.answers[language])) {
      dispatch({ type: 'SOLVE_PUZZLE', puzzleId: puzzle.id });
      sfx.solve();
      setFeedback({ type: 'ok', msg: `정답이다. ${solvedMsgPlain}` });
    } else if (ai && !aiRight && isCorrect(input, [ai.claim])) {
      // 틀린 AI 답을 손으로 옮겨 적은 것도 맹신이다
      dispatch({ type: 'BLIND_TRUST', key: puzzle.id });
      sfx.error();
      setFeedback({ type: 'err', msg: FB.aiCopiedWrong });
    } else if (format === 'output' && puzzle.type !== 'output' && looksLikeCode(input)) {
      sfx.error();
      setFeedback({ type: 'err', msg: FB.outputExpected });
    } else {
      sfx.error();
      setFeedback({ type: 'err', msg: format === 'output' ? FB.wrongOutput : FB.wrongCode });
    }
  };

  // [AI 답 승인]: 검증했다고 판단했을 때의 지름길. 틀린 답을 승인하면 맹신으로 기록하고 버튼을 닫는다.
  const approve = () => {
    if (aiRight) {
      dispatch({ type: 'SOLVE_PUZZLE', puzzleId: puzzle.id });
      sfx.solve();
      setFeedback({ type: 'ok', msg: `검증 완료 — AI 답을 승인했다. ${solvedMsgPlain}` });
    } else {
      dispatch({ type: 'BLIND_TRUST', key: puzzle.id });
      sfx.error();
      setFeedback({ type: 'err', msg: FB.aiApprovedWrong });
    }
  };

  return (
    <div className="de-overlay" onClick={onClose}>
      <div
        className="de-modal"
        style={{ maxWidth: 900 }}
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-label={puzzle.label}
      >
        <div className="de-mhead">
          <div className="mt">
            <span className="typ">{ai ? 'AI 답 검증' : (TYPE_LABELS[puzzle.type] || puzzle.type)}</span>
            {puzzle.label}
          </div>
          <button className="de-x" onClick={onClose} aria-label="닫기"><X size={18} /></button>
        </div>

        <div className="de-mbody">
          {scene && <p className="de-scene">{scene}</p>}
          <p className="de-prompt">{puzzle.prompt}</p>
          {puzzle.fileName && (
            <div className="de-filetab de-mono">
              <FileCode size={13} />
              {puzzle.fileName}
            </div>
          )}
          <CodeBlock code={puzzle.code[language]} type={puzzle.type} />

          {ai && (
            <div className={`ai-panel${trustedWrong ? ' ai-refuted' : ''}`}>
              <div className="ai-head">
                <Bot size={15} />
                <span>AI CORE</span>
                <span className="ai-conf">확신도 {ai.confidence}%</span>
              </div>
              <p className="ai-claim">이 코드의 출력은 <b>{ai.claim}</b> 입니다.</p>
              <ol className="ai-reason">
                {ai.reasoning.map((r, i) => <li key={i}>{r}</li>)}
              </ol>
              {isSolved ? (
                <p className={`ai-verdict ${aiRight ? 'right' : 'wrong'}`}>
                  {aiRight
                    ? '검증 결과: AI 답이 맞았다.'
                    : `검증 결과: AI 답은 틀렸다. 실제 출력은 ${puzzle.answers[language][0]}.`}
                </p>
              ) : trustedWrong && (
                <p className="ai-verdict wrong">승인했다가 실패한 답 — 근거 어딘가에 오류가 있다.</p>
              )}
            </div>
          )}

          {isSolved ? (
            <div className="de-feedback ok">
              <Check size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>해결 완료. {solvedPrefix}<b>{puzzle.reward.digit}</b></span>
            </div>
          ) : (
            <>
              <input
                className="de-input de-mono"
                placeholder={ai ? '직접 검증한 출력값 입력…' : PLACEHOLDERS[`${puzzle.type}:${format}`]}
                value={input}
                onChange={e => { setInput(e.target.value); setFeedback(null); }}
                onKeyDown={e => e.key === 'Enter' && submit()}
                ref={inputRef}
              />
              {feedback && (
                <div className={`de-feedback ${feedback.type}`}>
                  {feedback.type === 'err'
                    ? <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                    : <Check size={16} style={{ flexShrink: 0, marginTop: 1 }} />}
                  <span>{feedback.msg}</span>
                </div>
              )}
            </>
          )}

          {currentHints > 0 && (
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
          {!isSolved && currentHints < hints.length && (
            <button
              className="de-btn de-btn-ghost"
              onClick={() => {
                sfx.hint();
                dispatch({ type: 'SHOW_HINT', id: puzzle.id, max: hints.length });
              }}
            >
              <Lightbulb size={15} />
              힌트 ({currentHints}/{hints.length})
            </button>
          )}
          <span className="grow" />
          {!isSolved && ai && !trustedWrong && (
            <button className="de-btn de-btn-ai" onClick={approve}>
              <Bot size={15} />
              AI 답 승인
            </button>
          )}
          {isSolved ? (
            <button className="de-btn de-btn-ghost" onClick={onClose}>닫기</button>
          ) : (
            <button className="de-btn de-btn-primary" style={{ width: 'auto' }} onClick={submit}>
              제출
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
