import { useState, useRef, useEffect } from 'react';
import { X, Check, AlertTriangle, Lightbulb, FileCode } from 'lucide-react';
import { isCorrect } from '../data/content.js';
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

export default function PuzzleModal({ puzzle, room, scene, language, solved, hintLevel, dispatch, onClose }) {
  const format = puzzle.answerFormat ?? DEFAULT_FORMAT[puzzle.type];
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState(null);
  const inputRef = useRef(null);

  // autoFocus는 입력칸이 보이도록 모달 본문을 맨 아래로 스크롤해 버린다.
  // 코드가 길면 파일명·첫 줄 주석(순서 단서)·프롬프트가 화면 밖으로 밀리므로 스크롤 없이 포커스만.
  useEffect(() => { inputRef.current?.focus({ preventScroll: true }); }, []);

  const isSolved = solved.has(puzzle.id);
  const hints = puzzle.hints || [];
  const currentHints = hintLevel[puzzle.id] || 0;
  const hidesOrder = room?.hidesOrder === true;

  const solvedPrefix = hidesOrder ? '얻은 숫자: ' : `전자패드 ${puzzle.reward.position}번째 자리: `;
  const solvedMsgPlain = `${solvedPrefix}${puzzle.reward.digit}`;

  const submit = () => {
    if (isCorrect(input, puzzle.answers[language])) {
      dispatch({ type: 'SOLVE_PUZZLE', puzzleId: puzzle.id });
      setFeedback({ type: 'ok', msg: `정답이다. ${solvedMsgPlain}` });
    } else {
      setFeedback({ type: 'err', msg: '코드가 시스템에 거부된다. 다시 확인하거나 힌트를 펼쳐라.' });
    }
  };

  return (
    <div className="de-overlay" onClick={onClose}>
      <div className="de-modal" style={{ maxWidth: 900 }} onClick={e => e.stopPropagation()}>
        <div className="de-mhead">
          <div className="mt">
            <span className="typ">{TYPE_LABELS[puzzle.type] || puzzle.type}</span>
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

          {isSolved ? (
            <div className="de-feedback ok">
              <Check size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>해결 완료. {solvedPrefix}<b>{puzzle.reward.digit}</b></span>
            </div>
          ) : (
            <>
              <input
                className="de-input de-mono"
                placeholder={PLACEHOLDERS[`${puzzle.type}:${format}`]}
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
              onClick={() => dispatch({ type: 'SHOW_HINT', id: puzzle.id, max: hints.length })}
            >
              <Lightbulb size={15} />
              힌트 ({currentHints}/{hints.length})
            </button>
          )}
          <span className="grow" />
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
