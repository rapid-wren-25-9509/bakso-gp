// WebAudio synth: engine hum, pickup blips, boost whoosh, finish fanfare. M mutes.
let ctx = null, master = null, engine = null, muted = false;
export function initAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 60;
    const eg = ctx.createGain(); eg.gain.value = 0.0;
    engine.connect(eg); eg.connect(master); engine.start(); engine._gain = eg;
  } catch { ctx = null; }
}
export function engineSound(speedRatio, racing) {
  if (!ctx || !engine) return;
  engine.frequency.value = 55 + speedRatio * 165;
  engine._gain.gain.value = muted || !racing ? 0 : 0.035 + speedRatio * 0.03;
}
function tone(freq, dur, type = 'square', vol = 0.12, slide = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + dur);
}
export const sfx = {
  pickup: () => { tone(880, 0.09); setTimeout(() => tone(1320, 0.12), 70); },
  boost: () => tone(220, 0.5, 'sawtooth', 0.14, 660),
  drift: () => tone(1400, 0.18, 'triangle', 0.05, -700),
  hit: () => tone(160, 0.35, 'square', 0.16, -90),
  count: (go) => tone(go ? 1046 : 523, go ? 0.45 : 0.18, 'square', 0.14),
  lap: () => { tone(784, 0.12); setTimeout(() => tone(1046, 0.18), 110); },
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.15), i * 140)),
};
export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;
