// Race state and simulation: grid start, AI rivals, items, drift + SAMBAL SURGE.
import { CARTS, ITEMS, MAX_SPEED, MODES, RIVALS, SEG_LEN, TRACKS } from './config.js';
import { buildTrack, segAt } from './track.js';
import { sfx } from './audio.js';

export function createGame() {
  return {
    screen: 'title', trackIdx: 0, modeIdx: 0, cartIdx: 0,
    parts: [0, 0, 0, 0], partSlot: 0,
    track: buildTrack(TRACKS[0]), racers: [], player: null,
    countdown: 0, time: 0, callout: '', calloutT: 0, log: [], finished: false,
    coins: 0, bestLap: 0, muted: false,
  };
}
export function partBonus(g) { return g.parts.reduce((a, p) => a + p, 0); } // 0..20
export function startRace(g) {
  g.track = buildTrack(TRACKS[g.trackIdx]);
  const laps = MODES[g.modeIdx].laps;
  const mk = (name, color, isPlayer, grid) => ({
    name, color, isPlayer, dist: -grid * SEG_LEN * 2.2, x: (grid % 2 ? 0.45 : -0.45),
    speed: 0, lap: 1, finished: false, finishTime: 0, spin: 0, shield: 0,
    item: null, skill: 0.86 + Math.random() * 0.13, wob: Math.random() * 9,
  });
  g.racers = [mk('YOU', CARTS[g.cartIdx].color, true, 7),
    ...RIVALS.map((r, i) => mk(r.name, r.color, false, i))];
  g.player = g.racers[0];
  Object.assign(g.player, { drift: 0, sambal: 0, boost: 0, lapStart: 0, lastLap: 0 });
  g.laps = laps; g.time = 0; g.countdown = 3.6; g.finished = false; g.coins = 0;
  g.screen = 'race'; g.log = ['GRID SET — ' + TRACKS[g.trackIdx].name];
  say(g, 'READY…');
}
export function say(g, text) { g.callout = text; g.calloutT = 2.2; g.log.unshift(text); g.log = g.log.slice(0, 6); }
export const positionOf = (g, r) => 1 + g.racers.filter(o => o !== r && o.dist > r.dist).length;
export const standings = (g) => [...g.racers].sort((a, b) => b.dist - a.dist);

function useItem(g, r) {
  if (!r.item) return;
  const item = r.item; r.item = null;
  if (item.kind === 'boost') { r.boost = 1.6; if (r.isPlayer) { say(g, item.icon + ' ' + item.name + '!'); sfx.boost(); } }
  if (item.kind === 'shield') { r.shield = 6; if (r.isPlayer) say(g, '🛡 KERUPUK SHIELD UP!'); }
  if (item.kind === 'bomb' || item.kind === 'slip') {
    const ahead = standings(g).filter(o => o !== r && o.dist > r.dist).pop()
      || standings(g).find(o => o !== r);
    if (ahead && ahead.shield <= 0) { ahead.spin = 1.1; ahead.speed *= 0.35; }
    if (r.isPlayer) { say(g, item.icon + ' ' + item.name + ' → ' + (ahead ? ahead.name : '')); sfx.hit(); }
  }
}

export function update(g, dt, input) {
  if (g.screen !== 'race') return;
  const p = g.player;
  if (g.calloutT > 0) g.calloutT -= dt;
  if (g.countdown > 0) {
    const before = Math.ceil(g.countdown);
    g.countdown -= dt;
    const after = Math.ceil(g.countdown);
    if (after !== before && after > 0) { say(g, String(after) + '…'); sfx.count(false); }
    if (g.countdown <= 0) { say(g, 'GO! GAS POL! 🏁'); sfx.count(true); p.lapStart = 0; }
    return;
  }
  g.time += dt;
  const cart = CARTS[g.cartIdx];
  const topSpeed = MAX_SPEED * cart.speed * (1 + partBonus(g) * 0.004) * (p.boost > 0 ? 1.45 : 1);
  // player physics
  if (p.spin > 0) { p.spin -= dt; p.speed = Math.max(0, p.speed - MAX_SPEED * dt * 1.4); }
  else {
    if (input.up) p.speed += MAX_SPEED * 0.8 * dt;
    else p.speed -= MAX_SPEED * 0.16 * dt;
    if (input.down) p.speed -= MAX_SPEED * 0.7 * dt;
    const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    const speedRatio = p.speed / MAX_SPEED;
    const drifting = input.drift && steer !== 0 && speedRatio > 0.35;
    if (drifting) {
      p.drift = Math.min(1, p.drift + dt * 1.7);
      p.sambal = Math.min(100, p.sambal + dt * 95);
      p.x += steer * dt * 2.5 * cart.grip;
      if (Math.random() < dt * 4) sfx.drift();
    } else {
      if (p.drift > 0.22) { // release: SAMBAL SURGE
        p.boost = 0.7 + p.drift * 1.3; p.sambal = Math.max(0, p.sambal - 45);
        say(g, '🌶 SAMBAL SURGE!'); sfx.boost();
      }
      p.drift = 0;
      p.x += steer * dt * 2.1 * cart.grip * (0.4 + speedRatio);
    }
    const seg = segAt(g.track, p.dist);
    p.x -= seg.curve * speedRatio * dt * 0.55; // centrifugal push
    if (Math.abs(p.x) > 1.05) p.speed -= MAX_SPEED * 0.55 * dt; // off-road stalls
    p.x = Math.max(-1.7, Math.min(1.7, p.x));
  }
  if (p.boost > 0) p.boost -= dt;
  if (p.shield > 0) p.shield -= dt;
  p.speed = Math.max(0, Math.min(topSpeed, p.speed));
  const prevLapDist = Math.floor(p.dist / g.track.length);
  p.dist += p.speed * dt;
  // item boxes
  const seg = segAt(g.track, p.dist);
  for (const box of seg.items) {
    if (!box.taken && Math.abs(box.x - p.x) < 0.42 && !p.item) {
      box.taken = true;
      p.item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
      say(g, '🎁 ' + p.item.name + ' — press E'); sfx.pickup();
      setTimeout(() => { box.taken = false; }, 9000);
    }
  }
  if (input.item) { useItem(g, p); input.item = false; }
  const lapDist = Math.floor(p.dist / g.track.length);
  if (lapDist > prevLapDist && p.dist > 0) {
    p.lastLap = g.time - p.lapStart; p.lapStart = g.time;
    if (!g.bestLap || p.lastLap < g.bestLap) g.bestLap = p.lastLap;
    p.lap = lapDist + 1;
    if (p.lap > g.laps) { finishRace(g); }
    else { say(g, 'LAP ' + p.lap + '/' + g.laps + ' — ' + fmtTime(p.lastLap)); sfx.lap(); }
  }
  // AI rivals
  for (const r of g.racers) {
    if (r.isPlayer || r.finished) continue;
    if (r.spin > 0) { r.spin -= dt; r.speed = Math.max(0, r.speed - MAX_SPEED * dt); }
    else {
      const rubber = 1 + Math.max(-0.06, Math.min(0.09, (p.dist - r.dist) / (g.track.length * 2.2)));
      const target = MAX_SPEED * r.skill * rubber * (r.boost > 0 ? 1.4 : 1);
      r.speed += Math.sign(target - r.speed) * MAX_SPEED * 0.3 * dt;
      r.wob += dt;
      r.x += Math.sin(r.wob * 0.7) * dt * 0.55;
      r.x = Math.max(-0.85, Math.min(0.85, r.x));
      if (!r.item && Math.random() < dt * 0.05) r.item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
      else if (r.item && Math.random() < dt * 0.25) useItem(g, r);
    }
    if (r.boost > 0) r.boost -= dt;
    if (r.shield > 0) r.shield -= dt;
    r.dist += r.speed * dt;
    r.lap = Math.min(g.laps, Math.floor(r.dist / g.track.length) + 1);
    if (r.dist >= g.track.length * g.laps && !r.finished) { r.finished = true; r.finishTime = g.time; }
  }
  g.coins = Math.floor(p.dist / SEG_LEN / 8);
}
function finishRace(g) {
  const p = g.player;
  p.finished = true; p.finishTime = g.time; g.finished = true;
  for (const r of g.racers) if (!r.finished) { r.finished = true; r.finishTime = g.time + Math.max(0, (g.track.length * g.laps - r.dist)) / MAX_SPEED; }
  g.screen = 'results';
  say(g, positionOf(g, p) === 1 ? '🏆 JUARA! BAKSO GP CHAMPION!' : 'FINISH P' + positionOf(g, p));
  sfx.fanfare();
}
export const fmtTime = (t) => {
  if (!t) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + s.toFixed(1).padStart(4, '0');
};
