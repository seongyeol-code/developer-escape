import { useState } from 'react';

const MAX_LEVEL = 3; // theme.css에 준비된 단계 수. 틀린 AI 답이 더 많아져도 마지막 단계에서 멈춘다

/**
 * AI 코어의 불안정한 빛. 배경 그림의 코어 위에 색·어둠·번쩍임 층을 겹친다.
 * - caught: 플레이어가 바로잡은 'AI의 틀린 답' 수. 많을수록 붉고 불규칙해진다.
 * - paused: 모달이 열려 있는 동안 번쩍임을 미뤄, 모달을 닫고 방을 볼 때 재생되게 한다.
 * 층을 감싸는 요소를 두지 않는다: 쌓임 맥락이 생기면 mix-blend-mode가 배경 그림과 섞이지 않는다.
 */
export default function CoreLight({ pos, caught, paused }) {
  const [initial] = useState(caught); // 이어하기로 들어왔을 때는 번쩍임 없이 그 단계로 시작
  const level = Math.min(caught, MAX_LEVEL);
  if (level === 0) return null;

  const at = { '--cx': pos.left, '--cy': pos.top };
  return (
    <>
      <span className={`core-fx core-tint core-lv${level}`} style={at} aria-hidden="true" />
      <span className={`core-fx core-spill core-lv${level}`} style={at} aria-hidden="true" />
      <span className={`core-fx core-dim core-lv${level}`} style={at} aria-hidden="true" />
      {caught > initial && (
        <span
          key={caught}
          className="core-fx core-surge"
          style={{ ...at, animationPlayState: paused ? 'paused' : 'running' }}
          aria-hidden="true"
        />
      )}
    </>
  );
}
