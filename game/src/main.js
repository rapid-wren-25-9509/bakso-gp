// Entry point: wires keyboard/pointer input to the simulation, runs the
// animation loop, and supports ?shot=cover|title|drift|results staging so
// screenshots capture real game state frozen at a photogenic moment.
import { CARTS, MODES, PARTS, PART_SLOTS, TRACKS } from './config.js';
import { createGame, positionOf, say, startRace, update } from './game.js';
import { makeRenderer } from './render.js';
import { engineSound, initAudio, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const game = createGame();
const renderer = makeRenderer(canvas);
const held = {}; // KeyboardEvent.code -> currently down
const controls = { up: false, down: false, left: false, right: false, drift: false, item: false };

const cycle = (value, delta, length) => (value + delta + length) % length;

// One-shot key actions per screen; continuous driving keys are polled
// separately each frame from `held`.
const keyActions = {
  title: {
    ArrowRight: () => { game.trackIdx = cycle(game.trackIdx, 1, TRACKS.length); },
    ArrowLeft: () => { game.trackIdx = cycle(game.trackIdx, -1, TRACKS.length); },
    ArrowDown: () => { game.modeIdx = cycle(game.modeIdx, 1, MODES.length); },
    ArrowUp: () => { game.modeIdx = cycle(game.modeIdx, -1, MODES.length); },
    KeyD: () => { game.cartIdx = cycle(game.cartIdx, 1, CARTS.length); },
    KeyA: () => { game.cartIdx = cycle(game.cartIdx, -1, CARTS.length); },
    KeyQ: () => { game.partSlot = cycle(game.partSlot, -1, PART_SLOTS.length); },
    KeyW: () => { game.partSlot = cycle(game.partSlot, 1, PART_SLOTS.length); },
    KeyE: () => {
      const slot = PART_SLOTS[game.partSlot];
      game.parts[game.partSlot] = cycle(game.parts[game.partSlot], 1, PARTS[slot].length);
    },
    Enter: () => startRace(game),
    Space: () => startRace(game),
  },
  race: {
    KeyE: () => { controls.item = true; },
    Space: () => { controls.item = true; },
    KeyR: () => startRace(game),
    KeyT: () => { game.screen = 'title'; },
  },
  results: {
    Enter: () => startRace(game),
    KeyT: () => { game.screen = 'title'; },
  },
};

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

addEventListener('keydown', (event) => {
  initAudio();
  held[event.code] = true;
  if (event.repeat) return;
  if (event.code === 'KeyM') game.muted = toggleMute();
  const action = keyActions[game.screen]?.[event.code];
  if (action) action();
  if (SCROLL_KEYS.has(event.code)) event.preventDefault();
});
addEventListener('keyup', (event) => { held[event.code] = false; });

canvas.addEventListener('pointerdown', () => {
  initAudio();
  if (game.screen === 'race') controls.item = true;
  else startRace(game); // title and results both start on tap/click
});

function pollControls() {
  const racing = game.screen === 'race';
  controls.up = racing && !!(held.KeyW || held.ArrowUp);
  controls.down = racing && !!(held.KeyS || held.ArrowDown);
  controls.left = racing && !!(held.KeyA || held.ArrowLeft);
  controls.right = racing && !!(held.KeyD || held.ArrowRight);
  controls.drift = !!(held.ShiftLeft || held.ShiftRight);
}

// --- Screenshot staging -------------------------------------------------
// Each scene seeds genuine race state (positions, items, callouts) and
// then holds still, so the cover shows the real renderer at work.
const SHOWCASE_PARTS = [4, 3, 2, 5];

function placeRivals(player, offsets, lanes, speed) {
  game.racers.forEach((racer, i) => {
    if (racer.isPlayer) return;
    racer.dist = player.dist + offsets[i - 1];
    racer.x = lanes[i - 1];
    racer.speed = speed;
  });
}

const scenes = {
  title() {
    game.parts = [...SHOWCASE_PARTS];
  },
  cover() {
    const p = game.player;
    p.dist = game.track.length * 1.42;
    p.speed = 11800;
    p.x = -0.15;
    p.lap = 2;
    p.sambal = 72;
    p.item = { id: 'sambal', name: 'SAMBAL BOTTLE', icon: '🌶', kind: 'boost' };
    placeRivals(p,
      [-14000, -10000, -6500, 5400, 9200, 13800, 19000],
      [-0.55, 0.4, -0.2, 0.62, -0.7, 0.15, 0.8],
      10500);
    say(game, '🌶 SAMBAL SURGE!');
  },
  drift() {
    const p = game.player;
    p.dist = game.track.length * 2.61;
    p.speed = 11200;
    p.x = 0.3;
    p.lap = 3;
    p.drift = 0.85;
    p.sambal = 94;
    p.boost = 0;
    p.item = { id: 'bomb', name: 'BAKSO BOMB', icon: '💣', kind: 'bomb' };
    placeRivals(p,
      [-12000, -8000, -4500, 4800, 8600, 13000, 18000],
      [0.5, -0.6, 0.1, -0.35, 0.7, -0.8, 0.25],
      10800);
    say(game, '🔥 DRIFT! SAMBAL CHARGING…');
  },
  results() {
    const p = game.player;
    p.dist = game.track.length * 3;
    p.speed = 9000;
    p.lap = 3;
    game.racers.forEach((racer, i) => {
      racer.finished = true;
      racer.finishTime = 168.4 + i * 3.7;
      if (!racer.isPlayer) racer.dist = p.dist - i * 4200;
    });
    p.finishTime = 168.4;
    game.finished = true;
    game.bestLap = 54.1;
    game.screen = 'results';
    say(game, '🏆 JUARA BAKSO GP!');
  },
};

function stageScene(name) {
  if (name === 'title') {
    scenes.title();
    return;
  }
  game.parts = [...SHOWCASE_PARTS];
  startRace(game);
  game.countdown = 0;
  game.time = 74.2;
  scenes[name]?.();
  game.calloutT = 9;
}

window.__game = game;
window.__startRace = () => startRace(game);

const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) {
  stageScene(shotName);
  let framesPainted = 0;
  const paintStill = () => {
    renderer.draw(game);
    framesPainted++;
    if (framesPainted < 3) requestAnimationFrame(paintStill);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paintStill);
} else {
  let previous = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    pollControls();
    update(game, dt, controls);
    engineSound(
      game.player ? game.player.speed / 12400 : 0,
      game.screen === 'race' && game.countdown <= 0,
    );
    renderer.draw(game);
    if (game.screen === 'race') {
      statusLine.textContent =
        `Position ${positionOf(game, game.player)} of 8, lap ${Math.min(game.player.lap, game.laps)} of ${game.laps}`;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
