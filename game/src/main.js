// Boot, input, loop, and ?shot= staging for screenshots.
import { CARTS, MODES, PARTS, PART_SLOTS, TRACKS } from './config.js';
import { createGame, positionOf, say, startRace, update } from './game.js';
import { createRenderer } from './render.js';
import { engineSound, initAudio, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const g = createGame();
const renderer = createRenderer(canvas);
const input = { up: false, down: false, left: false, right: false, drift: false, item: false };
const keys = {};
addEventListener('keydown', (e) => {
  initAudio();
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  if (e.code === 'KeyM') { g.muted = toggleMute(); }
  if (g.screen === 'title') {
    if (e.code === 'ArrowRight') g.trackIdx = (g.trackIdx + 1) % TRACKS.length;
    if (e.code === 'ArrowLeft') g.trackIdx = (g.trackIdx + TRACKS.length - 1) % TRACKS.length;
    if (e.code === 'ArrowDown') g.modeIdx = (g.modeIdx + 1) % MODES.length;
    if (e.code === 'ArrowUp') g.modeIdx = (g.modeIdx + MODES.length - 1) % MODES.length;
    if (e.code === 'KeyD') g.cartIdx = (g.cartIdx + 1) % CARTS.length;
    if (e.code === 'KeyA') g.cartIdx = (g.cartIdx + CARTS.length - 1) % CARTS.length;
    if (e.code === 'KeyQ') g.partSlot = (g.partSlot + PART_SLOTS.length - 1) % PART_SLOTS.length;
    if (e.code === 'KeyW') g.partSlot = (g.partSlot + 1) % PART_SLOTS.length;
    if (e.code === 'KeyE') { const slot = PART_SLOTS[g.partSlot]; g.parts[g.partSlot] = (g.parts[g.partSlot] + 1) % PARTS[slot].length; }
    if (e.code === 'Enter' || e.code === 'Space') startRace(g);
  } else if (g.screen === 'race') {
    if (e.code === 'KeyE' || e.code === 'Space') input.item = true;
    if (e.code === 'KeyR') startRace(g);
    if (e.code === 'KeyT') g.screen = 'title';
  } else if (g.screen === 'results') {
    if (e.code === 'Enter') startRace(g);
    if (e.code === 'KeyT') g.screen = 'title';
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', () => {
  initAudio();
  if (g.screen === 'title') startRace(g);
  else if (g.screen === 'race') input.item = true;
  else if (g.screen === 'results') startRace(g);
});
function readInput() {
  input.up = !!(keys.KeyW || keys.ArrowUp) && g.screen === 'race';
  input.down = !!(keys.KeyS || keys.ArrowDown) && g.screen === 'race';
  input.left = !!(keys.KeyA || keys.ArrowLeft) && g.screen === 'race';
  input.right = !!(keys.KeyD || keys.ArrowRight) && g.screen === 'race';
  input.drift = !!(keys.ShiftLeft || keys.ShiftRight);
}

// Screenshot staging: real game state, frozen at a photogenic moment.
const shot = new URLSearchParams(location.search).get('shot');
function stageShot(name) {
  if (name === 'title') { g.parts = [4, 3, 2, 5]; return; }
  g.parts = [4, 3, 2, 5];
  startRace(g);
  g.countdown = 0; g.time = 74.2;
  const p = g.player;
  const trackLen = g.track.length;
  if (name === 'cover') {
    p.dist = trackLen * 1.42; p.speed = 11800; p.x = -0.15; p.lap = 2; p.sambal = 72;
    p.item = { id: 'sambal', name: 'SAMBAL BOTTLE', icon: '🌶', kind: 'boost' };
    g.racers.forEach((r, i) => { if (!r.isPlayer) { r.dist = p.dist + [-14000,-10000,-6500,5400,9200,13800,19000][i-1]; r.x = [-0.55, 0.4, -0.2, 0.62, -0.7, 0.15, 0.8][i - 1]; r.speed = 10500; } });
    say(g, '🌶 SAMBAL SURGE!');
  } else if (name === 'drift') {
    p.dist = trackLen * 2.61; p.speed = 11200; p.x = 0.3; p.lap = 3; p.drift = 0.85; p.sambal = 94; p.boost = 0;
    p.item = { id: 'bomb', name: 'BAKSO BOMB', icon: '💣', kind: 'bomb' };
    g.racers.forEach((r, i) => { if (!r.isPlayer) { r.dist = p.dist + [-12000,-8000,-4500,4800,8600,13000,18000][i-1]; r.x = [0.5, -0.6, 0.1, -0.35, 0.7, -0.8, 0.25][i - 1]; r.speed = 10800; } });
    say(g, '🔥 DRIFT! SAMBAL CHARGING…');
  } else if (name === 'results') {
    p.dist = trackLen * 3; p.speed = 9000; p.lap = 3;
    g.racers.forEach((r, i) => { r.finished = true; r.finishTime = 168.4 + i * 3.7; if (!r.isPlayer) r.dist = p.dist - i * 4200; });
    p.finishTime = 168.4; g.finished = true; g.bestLap = 54.1; g.screen = 'results';
    say(g, '🏆 JUARA BAKSO GP!');
  }
  g.calloutT = 9;
}
window.__game = g;
window.__startRace = () => startRace(g);
if (shot) {
  stageShot(shot);
  let painted = 0;
  const paint = () => { renderer.draw(g); if (++painted < 3) requestAnimationFrame(paint); else window.__shotReady = true; };
  requestAnimationFrame(paint);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    readInput();
    update(g, dt, input);
    engineSound(g.player ? g.player.speed / 12400 : 0, g.screen === 'race' && g.countdown <= 0);
    renderer.draw(g);
    if (g.screen === 'race') status.textContent = 'Position ' + positionOf(g, g.player) + ' of 8, lap ' + Math.min(g.player.lap, g.laps) + ' of ' + g.laps;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
