// Race simulation: grid start, player physics with drift-charged SAMBAL
// SURGE boosts, item boxes, and seven AI vendor rivals with light
// rubber-banding so the pack stays in sight.
import { CARTS, ITEMS, MAX_SPEED, MODES, RIVALS, SEG_LEN, TRACKS } from './config.js';
import { buildTrack, segAt } from './track.js';
import { sfx } from './audio.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const randomItem = () => ITEMS[Math.floor(Math.random() * ITEMS.length)];

export function createGame() {
  return {
    screen: 'title',
    trackIdx: 0,
    modeIdx: 0,
    cartIdx: 0,
    parts: [0, 0, 0, 0],
    partSlot: 0,
    track: buildTrack(TRACKS[0]),
    racers: [],
    player: null,
    laps: MODES[0].laps,
    countdown: 0,
    time: 0,
    callout: '',
    calloutT: 0,
    log: [],
    finished: false,
    coins: 0,
    bestLap: 0,
    muted: false,
  };
}

// Sum of the four fitted part tiers, 0..20; feeds the top-speed bonus.
export function partBonus(g) {
  return g.parts.reduce((total, tier) => total + tier, 0);
}

// Big centre-screen announcement, also kept in the short race log.
export function say(g, text) {
  g.callout = text;
  g.calloutT = 2.2;
  g.log = [text, ...g.log].slice(0, 6);
}

export function positionOf(g, racer) {
  return 1 + g.racers.filter((other) => other !== racer && other.dist > racer.dist).length;
}

export function standings(g) {
  return [...g.racers].sort((a, b) => b.dist - a.dist);
}

function makeRacer(name, color, isPlayer, gridSlot) {
  return {
    name,
    color,
    isPlayer,
    dist: -gridSlot * SEG_LEN * 2.2,
    x: gridSlot % 2 ? 0.45 : -0.45,
    speed: 0,
    lap: 1,
    finished: false,
    finishTime: 0,
    spin: 0,
    shield: 0,
    item: null,
    skill: 0.86 + Math.random() * 0.13,
    wob: Math.random() * 9,
  };
}

export function startRace(g) {
  g.track = buildTrack(TRACKS[g.trackIdx]);
  g.laps = MODES[g.modeIdx].laps;
  const player = makeRacer('YOU', CARTS[g.cartIdx].color, true, 7);
  Object.assign(player, { drift: 0, sambal: 0, boost: 0, lapStart: 0, lastLap: 0 });
  g.racers = [player, ...RIVALS.map((rival, i) => makeRacer(rival.name, rival.color, false, i))];
  g.player = player;
  g.time = 0;
  g.countdown = 3.6;
  g.finished = false;
  g.coins = 0;
  g.screen = 'race';
  g.log = ['GRID SET — ' + TRACKS[g.trackIdx].name];
  say(g, 'READY…');
}

function fireItem(g, racer) {
  if (!racer.item) return;
  const item = racer.item;
  racer.item = null;
  if (item.kind === 'boost') {
    racer.boost = 1.6;
    if (racer.isPlayer) {
      say(g, item.icon + ' ' + item.name + '!');
      sfx.boost();
    }
  } else if (item.kind === 'shield') {
    racer.shield = 6;
    if (racer.isPlayer) say(g, '🛡 KERUPUK SHIELD UP!');
  } else { // bomb / slip: spin the nearest racer ahead (or the leader)
    const order = standings(g);
    const target = order.filter((o) => o !== racer && o.dist > racer.dist).pop()
      || order.find((o) => o !== racer);
    if (target && target.shield <= 0) {
      target.spin = 1.1;
      target.speed *= 0.35;
    }
    if (racer.isPlayer) {
      say(g, item.icon + ' ' + item.name + ' → ' + (target ? target.name : ''));
      sfx.hit();
    }
  }
}

function stepCountdown(g, dt) {
  const shownBefore = Math.ceil(g.countdown);
  g.countdown -= dt;
  const shownAfter = Math.ceil(g.countdown);
  if (shownAfter !== shownBefore && shownAfter > 0) {
    say(g, String(shownAfter) + '…');
    sfx.count(false);
  }
  if (g.countdown <= 0) {
    say(g, 'GO! GAS POL! 🏁');
    sfx.count(true);
    g.player.lapStart = 0;
  }
}

function stepPlayer(g, dt, input) {
  const p = g.player;
  const cart = CARTS[g.cartIdx];
  const topSpeed = MAX_SPEED * cart.speed * (1 + partBonus(g) * 0.004) * (p.boost > 0 ? 1.45 : 1);

  if (p.spin > 0) {
    p.spin -= dt;
    p.speed = Math.max(0, p.speed - MAX_SPEED * dt * 1.4);
  } else {
    p.speed += MAX_SPEED * (input.up ? 0.8 : -0.16) * dt;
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
      if (p.drift > 0.22) { // releasing a charged drift fires the surge
        p.boost = 0.7 + p.drift * 1.3;
        p.sambal = Math.max(0, p.sambal - 45);
        say(g, '🌶 SAMBAL SURGE!');
        sfx.boost();
      }
      p.drift = 0;
      p.x += steer * dt * 2.1 * cart.grip * (0.4 + speedRatio);
    }

    const here = segAt(g.track, p.dist);
    p.x -= here.curve * speedRatio * dt * 0.55; // centrifugal push in bends
    if (Math.abs(p.x) > 1.05) p.speed -= MAX_SPEED * 0.55 * dt; // off-road drag
    p.x = clamp(p.x, -1.7, 1.7);
  }

  if (p.boost > 0) p.boost -= dt;
  if (p.shield > 0) p.shield -= dt;
  p.speed = clamp(p.speed, 0, topSpeed);

  const lapsBefore = Math.floor(p.dist / g.track.length);
  p.dist += p.speed * dt;
  collectItemBox(g);
  if (input.item) {
    fireItem(g, p);
    input.item = false;
  }
  checkLapCrossing(g, lapsBefore);
}

function collectItemBox(g) {
  const p = g.player;
  for (const box of segAt(g.track, p.dist).items) {
    if (!box.taken && Math.abs(box.x - p.x) < 0.42 && !p.item) {
      box.taken = true;
      p.item = randomItem();
      say(g, '🎁 ' + p.item.name + ' — press E');
      sfx.pickup();
      setTimeout(() => { box.taken = false; }, 9000);
    }
  }
}

function checkLapCrossing(g, lapsBefore) {
  const p = g.player;
  const lapsNow = Math.floor(p.dist / g.track.length);
  if (lapsNow <= lapsBefore || p.dist <= 0) return;
  p.lastLap = g.time - p.lapStart;
  p.lapStart = g.time;
  if (!g.bestLap || p.lastLap < g.bestLap) g.bestLap = p.lastLap;
  p.lap = lapsNow + 1;
  if (p.lap > g.laps) {
    finishRace(g);
  } else {
    say(g, 'LAP ' + p.lap + '/' + g.laps + ' — ' + fmtTime(p.lastLap));
    sfx.lap();
  }
}

function stepRival(g, rival, dt) {
  if (rival.spin > 0) {
    rival.spin -= dt;
    rival.speed = Math.max(0, rival.speed - MAX_SPEED * dt);
  } else {
    const gap = g.player.dist - rival.dist;
    const rubberBand = 1 + clamp(gap / (g.track.length * 2.2), -0.06, 0.09);
    const target = MAX_SPEED * rival.skill * rubberBand * (rival.boost > 0 ? 1.4 : 1);
    rival.speed += Math.sign(target - rival.speed) * MAX_SPEED * 0.3 * dt;
    rival.wob += dt;
    rival.x = clamp(rival.x + Math.sin(rival.wob * 0.7) * dt * 0.55, -0.85, 0.85);
    if (!rival.item && Math.random() < dt * 0.05) rival.item = randomItem();
    else if (rival.item && Math.random() < dt * 0.25) fireItem(g, rival);
  }
  if (rival.boost > 0) rival.boost -= dt;
  if (rival.shield > 0) rival.shield -= dt;
  rival.dist += rival.speed * dt;
  rival.lap = Math.min(g.laps, Math.floor(rival.dist / g.track.length) + 1);
  if (rival.dist >= g.track.length * g.laps && !rival.finished) {
    rival.finished = true;
    rival.finishTime = g.time;
  }
}

function finishRace(g) {
  const p = g.player;
  p.finished = true;
  p.finishTime = g.time;
  g.finished = true;
  // Project the rest of the field home so the results table is complete.
  for (const racer of g.racers) {
    if (!racer.finished) {
      racer.finished = true;
      racer.finishTime = g.time + Math.max(0, g.track.length * g.laps - racer.dist) / MAX_SPEED;
    }
  }
  g.screen = 'results';
  const place = positionOf(g, p);
  say(g, place === 1 ? '🏆 JUARA! BAKSO GP CHAMPION!' : 'FINISH P' + place);
  sfx.fanfare();
}

export function update(g, dt, input) {
  if (g.screen !== 'race') return;
  if (g.calloutT > 0) g.calloutT -= dt;
  if (g.countdown > 0) {
    stepCountdown(g, dt);
    return;
  }
  g.time += dt;
  stepPlayer(g, dt, input);
  for (const racer of g.racers) {
    if (!racer.isPlayer && !racer.finished) stepRival(g, racer, dt);
  }
  g.coins = Math.floor(g.player.dist / SEG_LEN / 8);
}

export function fmtTime(t) {
  if (!t) return '--:--.-';
  const minutes = Math.floor(t / 60);
  const seconds = t - minutes * 60;
  return minutes + ':' + seconds.toFixed(1).padStart(4, '0');
}
