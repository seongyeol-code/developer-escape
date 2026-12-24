/**
 * 방별 배경음 — 음원 파일 없이 Web Audio API로 실시간 합성한다.
 * 어떤 방이 어떤 소리를 쓰는지는 content.js의 room.ambience가 정한다(AMBIENCES의 키).
 * 노트북 스피커는 100Hz 아래를 거의 못 내므로, 낮은 음마다 들리는 대역의 배음을 함께 깐다.
 */
import { audioContext } from './sfx.js';

const VOLUME = 1.5; // 배경음 전체 크기. 크거나 작으면 이 값만 바꾼다
const FADE_IN = 3;
const FADE_OUT = 0.8;

function noiseBuffer(ctx) {
  const len = ctx.sampleRate * 6;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  // 브라운 노이즈: 화이트 노이즈보다 어둡고 낮게 깔린다
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  // 반복 이음매에서 '틱' 소리가 나지 않게 끝부분을 시작점으로 이어지도록 보정
  const gap = d[len - 1] - d[0];
  for (let i = 0; i < len; i++) d[i] -= gap * (i / (len - 1));
  return buf;
}

// 방 하나의 소리를 쌓는 도구. 만든 소스는 전부 sources에 모아 한 번에 멈춘다.
function makeKit(ctx, out) {
  const sources = [];
  const start = node => { node.start(); sources.push(node); return node; };
  const gainTo = (dest, value) => {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(dest);
    return g;
  };
  // 값(음량·주파수)을 천천히 흔든다
  const sway = (param, freq, depth) => {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = freq;
    lfo.connect(gainTo(param, depth));
    start(lfo);
  };
  const drone = ({ freq, type = 'sine', gain, swayFreq, swayDepth = 0, detuneSway }) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = gainTo(out, gain);
    osc.connect(g);
    if (swayFreq) sway(g.gain, swayFreq, gain * swayDepth);
    if (detuneSway) sway(osc.detune, detuneSway.freq, detuneSway.cents);
    start(osc);
  };
  const noise = ({ filter = 'lowpass', freq, q = 0.7, gain, swayFreq, swayDepth = 0 }) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = gainTo(out, gain);
    src.connect(f);
    f.connect(g);
    if (swayFreq) sway(g.gain, swayFreq, gain * swayDepth);
    start(src);
  };
  // 가끔 들리는 짧은 소리. at은 ctx 시각(초)
  const ping = (at, { freq, endFreq = freq, type = 'sine', gain, attack = 0.01, duration }) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(endFreq, at + duration);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(g);
    g.connect(out);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  };
  return { drone, noise, ping, stop: () => sources.forEach(s => s.stop()) };
}

/**
 * build: 계속 깔리는 소리. event: 가끔 들리는 소리 한 번. every: event 간격 [최소, 최대]초
 */
export const AMBIENCES = {
  // Room 1: 모두 퇴근한 밤의 사무실. 창밖 바람과 낮은 울림, 드문 나무 삐걱임
  nightOffice: {
    build({ drone, noise }) {
      noise({ freq: 320, gain: 0.05, swayFreq: 0.07, swayDepth: 0.55 });
      drone({ freq: 55, gain: 0.03 });
      drone({ freq: 110, gain: 0.014, swayFreq: 0.05, swayDepth: 0.5 });
      drone({ freq: 164.8, gain: 0.007, swayFreq: 0.083, swayDepth: 0.8 });
    },
    every: [11, 24],
    event({ ping }, at) {
      ping(at, { freq: 190, endFreq: 120, type: 'triangle', gain: 0.014, attack: 0.05, duration: 0.45 });
    },
  },
  // Room 2: 팬이 멈춘 서버실. 전원 험과 빈 공간의 울림, 멀리서 깜빡이는 경고음
  deadServer: {
    build({ drone, noise }) {
      drone({ freq: 60, gain: 0.024 });
      drone({ freq: 120, gain: 0.016, swayFreq: 0.11, swayDepth: 0.35 });
      drone({ freq: 240.7, gain: 0.005, swayFreq: 0.17, swayDepth: 0.7 });
      noise({ filter: 'bandpass', freq: 520, q: 2.5, gain: 0.05, swayFreq: 0.06, swayDepth: 0.6 });
    },
    every: [7, 16],
    event({ ping }, at) {
      ping(at, { freq: 1245, gain: 0.006, duration: 0.16 });
      ping(at + 0.34, { freq: 1245, gain: 0.003, duration: 0.16 });
    },
  },
  // Room 3: 맥동하는 AI 코어. 살짝 어긋난 두 음이 부딪히며 숨 쉬듯 커졌다 작아진다
  aiCore: {
    build({ drone, noise }) {
      drone({ freq: 73.4, gain: 0.026, swayFreq: 0.25, swayDepth: 0.6 });
      drone({ freq: 146.8, gain: 0.013, swayFreq: 0.25, swayDepth: 0.7 });
      drone({ freq: 155.6, gain: 0.008, swayFreq: 0.25, swayDepth: 0.7 });
      drone({ freq: 587.3, gain: 0.0022, swayFreq: 0.09, swayDepth: 0.9, detuneSway: { freq: 0.13, cents: 18 } });
      noise({ freq: 220, gain: 0.03, swayFreq: 0.25, swayDepth: 0.5 });
    },
    every: [13, 27],
    event({ ping }, at) {
      ping(at, { freq: 440, endFreq: 415.3, gain: 0.006, attack: 0.9, duration: 3.2 });
    },
  },
};

/** 배경음을 시작하고, 부르면 서서히 꺼지는 정지 함수를 돌려준다. */
export function startAmbience(id) {
  const def = AMBIENCES[id];
  const ctx = def && audioContext();
  if (!ctx) return () => {};

  const master = ctx.createGain();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + FADE_IN);
  master.connect(ctx.destination);
  const kit = makeKit(ctx, master);
  def.build(kit);

  let timer = null;
  const scheduleEvent = () => {
    const [min, max] = def.every;
    timer = setTimeout(() => {
      if (!document.hidden) def.event(kit, ctx.currentTime + 0.05);
      scheduleEvent();
    }, (min + Math.random() * (max - min)) * 1000);
  };
  scheduleEvent();

  // 다른 탭을 보는 동안에는 소리를 멈춘다
  const onVisibility = () => {
    (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
  };
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibility);
    const now = ctx.currentTime;
    // 페이드인 도중에 꺼도 음량이 튀지 않게 현재 값에서 이어서 줄인다
    const level = master.gain.value;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(level, now);
    master.gain.linearRampToValueAtTime(0, now + FADE_OUT);
    setTimeout(() => { kit.stop(); master.disconnect(); }, (FADE_OUT + 0.1) * 1000);
  };
}
