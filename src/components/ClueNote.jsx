import { digitsCollected } from '../state/gameReducer.js';

export default function ClueNote({ room, state }) {
  const digits = digitsCollected(room, state);

  return (
    <div className="de-note">
      <span className="lbl">단서 노트</span>
      <div className="de-slots">
        {digits.map((d, i) => (
          <div key={i} className={`de-slot${d ? ' has' : ''}`}>
            {d ?? '•'}
          </div>
        ))}
      </div>
      <span className="de-hintnote">
        자물쇠를 풀어 코드 파일에 접근하면 자리 숫자가 드러난다.
      </span>
    </div>
  );
}
