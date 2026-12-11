# Room 3 · AI 코어 배경 — Nano Banana 프롬프트

현재 `public/assets/rooms/room-aicore.jpg`는 레이아웃 확인용 **임시 배경**이다(이미지에 PLACEHOLDER 표기).
아래 프롬프트로 최종 배경을 만든 뒤 교체한다.

## 만드는 법

1. Room 2 배경(`room-serverroom.jpg`)을 **스타일 참조로 첨부**한다 (Room 1 → Room 2와 같은 방식).
2. 아래 프롬프트를 그대로 넣는다. 장치 위치(%)는 지금 `content.js`의 임시 좌표와 맞춰 두었다.
   그림이 이 배치를 따르면 좌표 재튜닝이 적어진다.
3. 결과를 **1376x768 JPG**로 저장한다 (다르면 `npm run check`가 오류를 낸다).

```
Use the attached server room image as the style reference: same crisp semi-realistic
digital painting, same dark oppressive lighting, same camera height and lens.

Scene: the AI core chamber, the final room of an escape game about a developer who
trusted an AI blindly. A dark, high-ceilinged chamber. In the exact center, slightly
above the middle of the frame (about 50% from left, 40% from top), a large spherical
AI core hangs from thick cables: a glowing violet-magenta orb with thin cyan orbital
rings, casting purple light across the room. Thick black cable bundles run from the
floor and walls into the core.

Around the core, five separate terminal stations, each a distinct object with its own
small glowing screen (cyan text lines) and a small violet status LED:
1. upper-left: a wall-mounted latency monitor (about 14% from left, 28% from top)
2. lower-left: a floor-standing cache node cabinet (about 24% from left, 72% from top)
3. upper-right: a wall-mounted job-queue scheduler panel (about 86% from left, 28% from top)
4. lower-right: a grid-scanner console whose map screen is partly dark (about 76% from left, 72% from top)
5. bottom-center, below the core: a module-tree explorer desk console (about 50% from left, 82% from top)
Left of center, lower (about 36% from left, 58% from top): a small old monitor with a
yellow sticky note on its bezel.

Mood: eerie and calm; the AI feels friendly but wrong. Violet core light dominant, cyan
accents from screens, deep shadows, faint haze. No people, no logos, no readable text
(only tiny unreadable screen glyphs).

Composition: 16:9 aspect ratio. Keep every station clearly separated by dark space —
they are click targets in a game. Keep important objects between 10% and 90% of the
height (the top and bottom edges may be cropped on wide screens).
```

## 교체한 뒤

1. `public/assets/rooms/room-aicore.jpg`를 덮어쓴다.
2. `npm run dev` → 주소에 `?debug` → Room 3에서 링이 실제 장치 위에 오도록 `content.js` aicore 좌표를 눈으로 튜닝한다.
   코어 링(`escape.pos`)은 가운데가 비어 있으니 그림 속 코어 중심에 맞춘다.
3. aicore의 `artPlaceholder: true` 줄을 지운다.
4. `npm run check` 오류 0 확인 후 커밋.
