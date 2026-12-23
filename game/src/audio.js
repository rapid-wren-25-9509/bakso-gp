// All sound is synthesised with WebAudio: a sawtooth engine hum whose
// pitch follows the cart, plus short blips for pickups, boosts, drift,
// hits, the countdown, lap crossings and the finish fanfare. M mutes.

const audio = {
  ctx: null,      // AudioContext, created on the first user gesture
  master: null,   // shared output gain
  engine: null,   // looping oscillator for the engine hum
  engineGain: null,
  muted: false,
};

export function initAudio() {
  if (audio.ctx) {
    // Browsers may park the context in "suspended" until a user gesture;
    // every key press / tap retries the resume so sound reliably starts.
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctor();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);

    audio.engine = audio.ctx.createOscillator();
    audio.engine.type = 'sawtooth';
    audio.engine.frequency.value = 60;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engine.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engine.start();
  } catch {
    audio.ctx = null; // no audio available; the game runs silent
  }
}

export function engineSound(speedRatio, racing) {
  if (!audio.ctx || !audio.engine) return;
  audio.engine.frequency.value = 55 + speedRatio * 165;
  audio.engineGain.gain.value = audio.muted || !racing ? 0 : 0.035 + speedRatio * 0.03;
}

// One short enveloped note, optionally sliding in pitch.
function blip(freq, seconds, { type = 'square', volume = 0.12, slide = 0 } = {}) {
  if (!audio.ctx || audio.muted) return;
  const now = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + seconds);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start();
  osc.stop(now + seconds);
}

const later = (ms, fn) => setTimeout(fn, ms);

export const sfx = {
  pickup() {
    blip(880, 0.09);
    later(70, () => blip(1320, 0.12));
  },
  boost() {
    blip(220, 0.5, { type: 'sawtooth', volume: 0.14, slide: 660 });
  },
  drift() {
    blip(1400, 0.18, { type: 'triangle', volume: 0.05, slide: -700 });
  },
  hit() {
    blip(160, 0.35, { volume: 0.16, slide: -90 });
  },
  count(go) {
    blip(go ? 1046 : 523, go ? 0.45 : 0.18, { volume: 0.14 });
  },
  lap() {
    blip(784, 0.12);
    later(110, () => blip(1046, 0.18));
  },
  fanfare() {
    [523, 659, 784, 1046].forEach((freq, i) =>
      later(i * 140, () => blip(freq, 0.32, { type: 'triangle', volume: 0.15 })));
  },
};

export function toggleMute() {
  audio.muted = !audio.muted;
  return audio.muted;
}

export const isMuted = () => audio.muted;
