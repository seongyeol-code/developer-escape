#!/usr/bin/env node
/**
 * content.js(SSOT) 무결성 + hotspot 겹침 정량 검사.   실행: npm run check
 *
 * 좌표계: 모든 hotspot의 left/top(%)은 방 배경 원본 이미지(theme.css의 --img-w × --img-h) 기준이고,
 * hit 지름도 원본 px(--hit-native)로 고정 비율이다. 그래서 겹침은 이 좌표계 하나에서만 재면 된다
 * (화면 해상도와 무관). 단, 이미지 hotspot(키패드)은 CSS에서 고정 px라 원본 폭(1376) 기준 수치다.
 *
 * ERROR(종료 코드 1): 참조 깨짐, 자리 번호 중복/누락, 정답 누락, 배경 해상도 불일치 등
 * WARN: hit 겹침, 잘림 안전 구간 밖 좌표 — 의도된 경우가 있어 실패 처리하지 않는다.
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { GAME, ROOMS, escapeCodeOf, escapeHotspotFor, aiSuggestedCodeOf, isCorrect } from '../src/data/content.js';
import { AMBIENCES } from '../src/audio/ambience.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const warns = [];
const err = (room, msg) => errors.push(`[${room}] ${msg}`);
const warn = (room, msg) => warns.push(`[${room}] ${msg}`);

// ── theme.css 토큰 (좌표계 상수의 단일 소스) ────────────────────────────────
const css = readFileSync(join(ROOT, 'src/styles/theme.css'), 'utf8');
const token = name => {
  const m = css.match(new RegExp(`--${name}:\\s*([\\d.]+)`));
  if (!m) throw new Error(`theme.css에 --${name} 토큰이 없다`);
  return Number(m[1]);
};
const IMG_W = token('img-w');
const IMG_H = token('img-h');
const HIT = token('hit-native');
const MAX_RATIO = token('stage-max-ratio');
// 가장 넓은 창에서 위아래로 잘리는 비율(한쪽). 좌표 중심이 이 안쪽이어야 항상 보인다.
const CROP = (1 - (IMG_W / IMG_H) / MAX_RATIO) / 2;

// ── 이미지 크기 읽기 (의존성 없이 JPEG SOF / PNG IHDR 파싱) ────────────────
function imageSize(file) {
  const b = readFileSync(file);
  if (b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG') {
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  }
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const marker = b[i + 1];
    const len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  throw new Error(`이미지 크기를 읽을 수 없다: ${file}`);
}

const pct = s => {
  const m = /^(-?[\d.]+)%$/.exec(s ?? '');
  return m ? Number(m[1]) / 100 : NaN;
};

const availableLangs = GAME.languages.filter(l => l.available).map(l => l.id);

// ── 전역: 탈출 인터페이스 종류 · 엔딩 ─────────────────────────────────────
const TERMINAL_FIELDS = ['title', 'command', 'intro', 'tag', 'prompt', 'listLabel', 'gated', 'success'];
for (const [k, def] of Object.entries(GAME.escapeKinds)) {
  if (!def.label || !def.renderAs || !def.slotLabel) err('GAME', `escapeKinds.${k}: label·renderAs·slotLabel 필수`);
  if (def.terminal) {
    TERMINAL_FIELDS.filter(f => !def.terminal[f]).forEach(f => err('GAME', `escapeKinds.${k}.terminal.${f} 없음`));
  }
}
if (!GAME.ending?.verdicts?.some(v => v.min === 0)) err('GAME', 'ending.verdicts에 min: 0 구간이 없다 (맹신 0회일 때 문구 없음)');

for (const v of GAME.ending?.verdicts ?? []) {
  if (!v.title || !v.text) err('GAME', `ending.verdicts(min: ${v.min}): title·text 필수`);
}
for (const [k, tokens] of [['body', ['{codes}']], ['bodySkipped', ['{codes}', '{left}']]]) {
  tokens.filter(t => !GAME.ending?.[k]?.includes(t)).forEach(t => err('GAME', `ending.${k}에 ${t} 자리가 없다`));
}

for (const room of ROOMS) {
  const R = room.id;
  if (room.puzzles.length === 0) {
    warn(R, '퍼즐 0개 — 미구현 방으로 보고 나머지 검사를 건너뛴다');
    continue;
  }

  if (!AMBIENCES[room.ambience]) err(R, `ambience '${room.ambience}'가 audio/ambience.js에 없다`);

  // ── id 유일성 ──
  const ids = [...room.objects, ...room.locks, ...room.puzzles].map(x => x.id);
  ids.filter((id, i) => ids.indexOf(id) !== i).forEach(id => err(R, `id 중복: ${id}`));

  // ── 퍼즐: 자리 번호 1..n, 한 자리 숫자, 정답 ──
  const positions = room.puzzles.map(p => p.reward?.position).sort((a, b) => a - b);
  const expected = room.puzzles.map((_, i) => i + 1);
  if (positions.join() !== expected.join()) {
    err(R, `reward.position이 1..${room.puzzles.length}이 아님: [${positions}]`);
  }
  for (const p of room.puzzles) {
    if (!/^\d$/.test(p.reward?.digit ?? '')) err(R, `${p.id}: reward.digit이 한 자리 숫자가 아님`);
    for (const lang of availableLangs) {
      if (!p.answers?.[lang]?.length) err(R, `${p.id}: ${lang} 정답 없음`);
      if (!p.code?.[lang]) err(R, `${p.id}: ${lang} 코드 없음`);
    }
    if ((p.hints?.length ?? 0) < 3) warn(R, `${p.id}: 단계형 힌트가 3개 미만 (${p.hints?.length ?? 0}개)`);
    if (p.type === 'blank' && !p.code?.python?.includes('____')) err(R, `${p.id}: blank인데 코드에 ____ 없음`);
    if (p.answerFormat && !['code', 'output'].includes(p.answerFormat)) err(R, `${p.id}: answerFormat 값 이상`);
  }
  for (const x of [...room.objects, ...room.locks]) {
    if ('icon' in x) warn(R, `${x.id}: 사용하지 않는 유물 필드 icon이 남아 있음`);
  }

  // ── 참조: 모든 퍼즐이 정확히 한 경로(자물쇠 또는 사물)로 열리는가 ──
  const puzzleIds = new Set(room.puzzles.map(p => p.id));
  const objectIds = new Set(room.objects.map(o => o.id));
  const openers = {};
  const addOpener = (pid, by) => { (openers[pid] ??= []).push(by); };
  for (const o of room.objects) {
    if (o.directPuzzleId) {
      if (!puzzleIds.has(o.directPuzzleId)) err(R, `${o.id}.directPuzzleId → 없는 퍼즐 ${o.directPuzzleId}`);
      addOpener(o.directPuzzleId, o.id);
    }
  }
  if (room.hasLocks === false && room.locks.length) err(R, 'hasLocks:false인데 locks가 있다');
  if (room.hasLocks !== false) {
    for (const l of room.locks) {
      if (!puzzleIds.has(l.reveals)) err(R, `${l.id}.reveals → 없는 퍼즐 ${l.reveals}`);
      addOpener(l.reveals, l.id);
      (l.needsClues ?? []).forEach(c => objectIds.has(c) || err(R, `${l.id}.needsClues → 없는 사물 ${c}`));
    }
  }
  for (const p of room.puzzles) {
    const by = openers[p.id] ?? [];
    if (by.length === 0) err(R, `${p.id}: 여는 사물/자물쇠가 없다 (도달 불가)`);
    if (by.length > 1) err(R, `${p.id}: 여는 경로가 여러 개 (${by.join(', ')})`);
  }
  (room.orderHintObjects ?? []).forEach(id => objectIds.has(id) || err(R, `orderHintObjects → 없는 사물 ${id}`));

  // ── AI 검증 퍼즐 ──
  const aiPuzzles = room.puzzles.filter(p => p.ai);
  for (const p of aiPuzzles) {
    if (typeof p.ai.claim !== 'string' || !p.ai.claim) err(R, `${p.id}: ai.claim 없음`);
    if (!(p.ai.confidence >= 0 && p.ai.confidence <= 100)) err(R, `${p.id}: ai.confidence는 0~100`);
    if (!Array.isArray(p.ai.reasoning) || !p.ai.reasoning.length) err(R, `${p.id}: ai.reasoning 없음`);
  }
  if (aiPuzzles.length) {
    const wrong = aiPuzzles.filter(p => !isCorrect(p.ai.claim, p.answers.python)).length;
    if (wrong === 0 || wrong === aiPuzzles.length) {
      warn(R, `AI 답이 전부 ${wrong ? '틀림' : '맞음'} — '다 믿기/다 의심하기'로 통과돼 검증 의미가 약해진다`);
    }
  }
  if (room.escape?.aiSuggestion) {
    const kindDef = GAME.escapeKinds[room.escape.kind ?? GAME.defaultEscapeKind];
    if (!kindDef?.terminal?.suggestion) err(R, 'aiSuggestion인데 탈출 인터페이스 terminal.suggestion 문구가 없다');
    room.puzzles.filter(p => !p.ai).forEach(p => warn(R, `${p.id}: ai 없음 — AI 제안 코드에 정답 숫자가 그대로 들어간다`));
    room.puzzles.filter(p => p.ai && !/^\d$/.test(p.ai.claim)).forEach(p => err(R, `${p.id}: aiSuggestion 방의 ai.claim은 한 자리 숫자여야 한다`));
    if (aiSuggestedCodeOf(room) === escapeCodeOf(room)) err(R, 'AI 제안 코드가 정답과 같다 — 함정이 문을 열어 버린다');
  }
  if (room.artPlaceholder) warn(R, '임시 배경 사용 중 — 최종 배경으로 교체하고 좌표를 다시 튜닝한 뒤 artPlaceholder를 지울 것');

  // ── 탈출 인터페이스 ──
  const kind = room.escape?.kind ?? GAME.defaultEscapeKind;
  if (!GAME.escapeKinds[kind]) { err(R, `escape.kind '${kind}'가 GAME.escapeKinds에 없다`); continue; }
  const esc = escapeHotspotFor(room);
  // 이스터에그: 정답과 겹치면 정답을 흘리고, 자릿수가 다르면 영영 안 나온다
  for (const egg of Object.keys(GAME.escapeKinds[kind].easterEggs ?? {})) {
    if (egg === escapeCodeOf(room)) err(R, `이스터에그 ${egg}가 탈출 코드와 같다`);
    if (!/^\d+$/.test(egg) || egg.length !== escapeCodeOf(room).length) err(R, `이스터에그 ${egg}: 탈출 코드와 자릿수가 달라 입력할 수 없다`);
  }
  if (!esc.pos) err(R, `탈출 인터페이스 위치 없음 (escape.pos도, ${kind}.defaultPos도 없음)`);
  const lo = room.escape?.lockout;
  if (lo && !(lo.maxFailures >= 1 && Array.isArray(lo.seconds) && lo.seconds.length && lo.seconds.every(s => s > 0))) {
    err(R, 'escape.lockout 형식 이상 { maxFailures>=1, seconds:[양수…] }');
  }

  // ── 배경 이미지 ──
  const bg = join(ROOT, 'public/assets/rooms', `room-${R}.jpg`);
  if (!existsSync(bg)) err(R, `배경 없음: public/assets/rooms/room-${R}.jpg`);
  else {
    const { w, h } = imageSize(bg);
    if (w !== IMG_W || h !== IMG_H) err(R, `배경 해상도 ${w}x${h} ≠ 좌표계 ${IMG_W}x${IMG_H} (theme.css --img-w/--img-h)`);
  }

  // ── hotspot 겹침 (원본 이미지 px 좌표계) ──
  const spots = [];
  const addCircle = (id, pos) => spots.push({ id, x: pct(pos.left) * IMG_W, y: pct(pos.top) * IMG_H, r: HIT / 2 });
  room.objects.forEach(o => addCircle(o.id, o.pos));
  if (room.hasLocks !== false) room.locks.forEach(l => addCircle(l.id, l.pos));
  if (esc.pos) {
    if (esc.renderAs === 'image') {
      // CSS에서 폭 130px 고정(theme.css .de-hotspot-image). 높이는 PNG 비율.
      const img = imageSize(join(ROOT, 'public', esc.image));
      const bw = 130, bh = 130 * img.h / img.w;
      spots.push({ id: esc.id, x: pct(esc.pos.left) * IMG_W, y: pct(esc.pos.top) * IMG_H, box: [bw, bh] });
    } else addCircle(esc.id, esc.pos);
  }
  for (const s of spots) {
    if (Number.isNaN(s.x) || Number.isNaN(s.y)) { err(R, `${s.id}: 좌표가 'NN%' 형식이 아님`); continue; }
    const topPct = s.y / IMG_H;
    if (topPct < CROP || topPct > 1 - CROP) {
      warn(R, `${s.id}: top ${(topPct * 100).toFixed(1)}% — 초광폭 창에서 잘릴 수 있음 (안전 구간 ${(CROP * 100).toFixed(1)}~${(100 - CROP * 100).toFixed(1)}%)`);
    }
  }
  const gap = (a, b) => {
    if (a.box && b.box) return -1; // 이미지끼리는 없음
    const [c, q] = a.box ? [b, a] : [a, b];
    if (!q.box) return Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
    const dx = Math.max(Math.abs(c.x - q.x) - q.box[0] / 2, 0);
    const dy = Math.max(Math.abs(c.y - q.y) - q.box[1] / 2, 0);
    return Math.hypot(dx, dy) - c.r;
  };
  for (let i = 0; i < spots.length; i++) {
    for (let j = i + 1; j < spots.length; j++) {
      const g = gap(spots[i], spots[j]);
      if (g < 0) warn(R, `hit 겹침 ${spots[i].id} ↔ ${spots[j].id}: ${(-g).toFixed(0)}px 파고듦 (원본 이미지 px)`);
    }
  }

  console.log(`✓ ${R}: 퍼즐 ${room.puzzles.length}, 사물 ${room.objects.length}, 자물쇠 ${room.hasLocks === false ? 0 : room.locks.length}, 탈출 ${kind} · 코드 ${escapeCodeOf(room).length}자리`);
}

// 화면 문구에는 긴 줄표(—)를 쓰지 않는다
const findDash = (v, path) => {
  if (typeof v === 'string') { if (v.includes('—')) warn('문구', `${path}: 긴 줄표(—) 사용`); }
  else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => findDash(x, `${path}.${k}`));
};
findDash(GAME, 'GAME');
ROOMS.forEach(r => findDash(r, r.id));

for (const w of warns) console.log(`⚠ ${w}`);
for (const e of errors) console.log(`✗ ${e}`);
console.log(`\n오류 ${errors.length} · 경고 ${warns.length}`);
process.exit(errors.length ? 1 : 0);
