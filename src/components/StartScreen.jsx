import { AlertTriangle, ChevronRight, Lock } from 'lucide-react';
import { GAME } from '../data/content.js';

const LANGUAGES = [
  { id: 'python', label: 'Python', available: true },
  { id: 'c',      label: 'C',      available: false },
  { id: 'cpp',    label: 'C++',    available: false },
  { id: 'java',   label: 'Java',   available: false },
];

export default function StartScreen({ language, dispatch }) {
  return (
    <div className="de-start">
      <div className="de-eyebrow">
        <AlertTriangle size={14} /> EMERGENCY · SYSTEM CORRUPTED
      </div>
      <h1 className="de-title">
        개발자의 <span className="glitch">방탈출</span>
      </h1>
      <div className="de-sub de-mono">{GAME.subtitle} — buggy AI containment</div>

      <div className="de-story">
        검증 한 번 없이 AI에 모든 걸 맡긴 개발자. AI가 뱉은{' '}
        <span className="warn">잘못된 정보</span>가 방 안의 모든 시스템에 버그를 심었고,
        문이 잠겼다. <b>퇴근도 잠도 없다.</b> 과거의 내가 미래의 나를 위해 단서를 문제로
        숨겨뒀다는 것만 기억난다 — 무엇을, 어디에 숨겼는지는 전혀 기억나지 않는다.{' '}
        방을 뒤지고 추론해서 코드를 디버깅하라.
      </div>

      <div className="de-langwrap">
        <div className="de-langhead">주력 언어 선택</div>
        <div className="de-langs">
          {LANGUAGES.map(l => (
            <div
              key={l.id}
              className={`de-lang${language === l.id ? ' sel' : ''}${l.available ? '' : ' off'}`}
              onClick={() => l.available && dispatch({ type: 'SET_LANGUAGE', language: l.id })}
              role="button"
              tabIndex={l.available ? 0 : -1}
            >
              {l.label}
              {!l.available && (
                <span className="soon"><Lock size={10} /> 곧 추가</span>
              )}
            </div>
          ))}
        </div>
      </div>

      <button
        className="de-btn de-btn-primary"
        onClick={() => dispatch({ type: 'SET_SCREEN', screen: 'room' })}
      >
        탈출 시작 <ChevronRight size={18} />
      </button>
    </div>
  );
}
