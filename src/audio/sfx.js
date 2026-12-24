/**
 * 외부 오디오 파일 없이 Web Audio API로 합성하는 경량 효과음 모듈.
 * - 브라우저 자동재생 정책을 지키기 위해 첫 사용자 입력 시점에 AudioContext를 연다.
 * - 음소거 설정은 localStorage('de:muted')에 유지한다.
 */

const MUTE_KEY = 'de:muted';

let ctx = null;
let muted = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
})();

/** 효과음과 배경음이 함께 쓰는 AudioContext. 지원하지 않는 환경이면 null */
export function audioContext() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

const getCtx = () => (muted ? null : audioContext());

function tone({ freq = 440, endFreq, type = 'sine', gain = 0.06, duration = 0.08, delay = 0 }) {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);

  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  osc.connect(g);
  g.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.015);
}

export function isMuted() {
  return muted;
}

export function setMuted(next) {
  muted = Boolean(next);
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // storage 비활성 환경 무시
  }
  return muted;
}

export const sfx = {
  click() {
    tone({ freq: 520, endFreq: 380, type: 'triangle', gain: 0.035, duration: 0.04 });
  },
  discover() {
    tone({ freq: 587.33, type: 'sine', gain: 0.05, duration: 0.09 });
    tone({ freq: 880, type: 'sine', gain: 0.05, duration: 0.14, delay: 0.06 });
  },
  key() {
    tone({ freq: 740, endFreq: 520, type: 'square', gain: 0.022, duration: 0.035 });
  },
  hint() {
    tone({ freq: 659.25, endFreq: 783.99, type: 'sine', gain: 0.045, duration: 0.11 });
  },
  unlock() {
    tone({ freq: 330, type: 'triangle', gain: 0.055, duration: 0.07 });
    tone({ freq: 523.25, type: 'sine', gain: 0.06, duration: 0.11, delay: 0.06 });
    tone({ freq: 659.25, type: 'sine', gain: 0.06, duration: 0.16, delay: 0.12 });
  },
  solve() {
    tone({ freq: 523.25, type: 'sine', gain: 0.055, duration: 0.09 });
    tone({ freq: 659.25, type: 'sine', gain: 0.055, duration: 0.10, delay: 0.07 });
    tone({ freq: 783.99, type: 'sine', gain: 0.06, duration: 0.18, delay: 0.14 });
  },
  error() {
    tone({ freq: 185, endFreq: 140, type: 'sawtooth', gain: 0.045, duration: 0.09 });
    tone({ freq: 155, endFreq: 115, type: 'sawtooth', gain: 0.045, duration: 0.12, delay: 0.09 });
  },
  escape() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone({ freq: f, type: 'sine', gain: 0.06, duration: 0.2, delay: i * 0.08 });
    });
  },
};
