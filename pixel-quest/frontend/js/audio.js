// Sound effects and optional music, synthesised with the Web Audio API (no audio files needed).
// Sound effects can be muted; background music is OFF by default.

const SFX_KEY = 'pq_sfx';
let ctx = null;
let sfxOn = readSetting(SFX_KEY, true);
let musicOn = false;
let musicTimer = null;
let step = 0;

function readSetting(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === '1';
  } catch (e) {
    return fallback;
  }
}

function writeSetting(key, value) {
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch (e) {
    /* storage unavailable: ignore */
  }
}

// Browsers only allow audio after a user click, so the context is created lazily.
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'square', vol = 0.07, delay = 0, slide = 0 } = {}) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.linearRampToValueAtTime(slide, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const SOUNDS = {
  click: () => tone(660, 0.05),
  pause: () => tone(440, 0.07),
  coin: () => {
    tone(988, 0.08);
    tone(1319, 0.16, { delay: 0.07 });
  },
  attack: () => tone(520, 0.08, { type: 'sawtooth', vol: 0.04, slide: 180 }),
  dash: () => tone(260, 0.14, { type: 'triangle', vol: 0.08, slide: 720 }),
  enemyHit: () => tone(180, 0.1, { vol: 0.08, slide: 90 }),
  defeat: () => [330, 262, 165].forEach((f, i) => tone(f, 0.09, { delay: i * 0.06 })),
  talk: () => [520, 620].forEach((f, i) => tone(f, 0.04, { delay: i * 0.05, vol: 0.05 })),
  connect: () => [523, 784, 1047, 1568].forEach((f, i) => tone(f, 0.1, { type: 'triangle', delay: i * 0.06 })),
  switch: () => [392, 587].forEach((f, i) => tone(f, 0.08, { delay: i * 0.07 })),
  door: () => tone(90, 0.5, { type: 'sawtooth', vol: 0.09, slide: 160 }),
  warn: () => [880, 880].forEach((f, i) => tone(f, 0.07, { delay: i * 0.12, vol: 0.05 })),
  zap: () => tone(900, 0.2, { type: 'sawtooth', vol: 0.06, slide: 120 }),
  shield: () => tone(300, 0.15, { type: 'triangle', vol: 0.08, slide: 420 }),
  wrong: () => tone(220, 0.2, { type: 'triangle', vol: 0.09, slide: 150 }),
  hit: () => tone(200, 0.3, { type: 'sawtooth', vol: 0.1, slide: 60 }),
  start: () => [262, 330, 392, 523].forEach((f, i) => tone(f, 0.1, { delay: i * 0.07 })),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.16, { delay: i * 0.12 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.09, delay: i * 0.2 })),
};

export function play(name) {
  if (!sfxOn || !SOUNDS[name]) return;
  SOUNDS[name]();
}

export const isSfxOn = () => sfxOn;
export const isMusicOn = () => musicOn;

export function setSfx(on) {
  sfxOn = on;
  writeSetting(SFX_KEY, on);
}

const MELODY = [262, 330, 392, 330, 294, 349, 440, 349, 262, 330, 392, 523, 392, 330, 294, 196];

export function setMusic(on) {
  musicOn = on;
  if (on && !musicTimer) {
    if (!audio()) return;
    musicTimer = setInterval(() => {
      const note = MELODY[step % MELODY.length];
      tone(note, 0.16, { type: 'triangle', vol: 0.05 });
      if (step % 4 === 0) tone(note / 2, 0.35, { vol: 0.025 });
      step++;
    }, 200);
  } else if (!on && musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}
