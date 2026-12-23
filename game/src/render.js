// Renderer: pseudo-3D lantern night-market road, huge bakso cart foreground,
// dense tidy HUD on all sides, title and results screens.
import { CAM_DEPTH, CAM_H, CARTS, COUNTS, MODES, PARTS, PART_SLOTS, ROAD_W, SEG_LEN, TRACKS } from './config.js';
import { fmtTime, partBonus, positionOf, standings } from './game.js';
import { isMuted } from './audio.js';

const W = 1280, H = 720;
export function createRenderer(canvas) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  return { draw: (g) => draw(ctx, g) };
}
function rr(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
function text(ctx, s, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align; ctx.fillStyle = 'rgba(40,16,4,.55)';
  ctx.fillText(s, x + 2, y + 2); ctx.fillStyle = color; ctx.fillText(s, x, y);
}
const poly = (ctx, pts, fill) => {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
};

function drawSky(ctx, g) {
  const t = TRACKS[g.trackIdx];
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, t.sky[0]); grad.addColorStop(0.75, t.sky[1]); grad.addColorStop(1, '#ffd98a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // moon + stars + ferris wheel silhouette + lantern strings
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(1120, 92, 42, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  for (let i = 0; i < 46; i++) ctx.fillRect((i * 173) % W, (i * 61) % 210, 2.4, 2.4);
  ctx.strokeStyle = 'rgba(255,220,150,.75)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(150, 190, 105, 0, 7); ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + g.time * 0.05;
    const x = 150 + Math.cos(a) * 105, y = 190 + Math.sin(a) * 105;
    ctx.fillStyle = ['#ff5d5d', '#ffd23c', '#6bf2c1', '#ff9de2'][i % 4];
    ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(150, 190); ctx.lineTo(x, y); ctx.stroke();
  }
  for (let s = 0; s < 3; s++) {
    ctx.strokeStyle = 'rgba(60,30,10,.6)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const y = 34 + s * 42 + Math.sin(x / W * Math.PI) * 30;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      if (x % 96 === 0) { ctx.fillStyle = ['#ff5d5d', '#ffd23c', '#ffb347', '#ff7bac'][(x / 96 + s) % 4];
        ctx.beginPath(); ctx.ellipse(x, y + 13, 9, 13, 0, 0, 7); ctx.fill(); }
    }
    ctx.stroke();
  }
}

function project(p, camX, camY, camZ) {
  const dz = Math.max(1, p.z - camZ);
  const scale = CAM_DEPTH / dz;
  return { x: W / 2 + scale * (p.x - camX) * W / 2, y: H / 2 - scale * (p.y - camY) * H / 2, w: scale * ROAD_W * W / 2, scale };
}

function drawRoad(ctx, g) {
  const t = TRACKS[g.trackIdx], track = g.track, p = g.player;
  const baseIdx = Math.floor(Math.max(0, p.dist) / SEG_LEN) % track.count;
  const basePct = (Math.max(0, p.dist) % SEG_LEN) / SEG_LEN;
  const playerSeg = track.segs[baseIdx];
  const playerY = playerSeg.y1 + (playerSeg.y2 - playerSeg.y1) * basePct;
  let x = 0, dx = -(playerSeg.curve * basePct);
  const camZ = Math.max(0, p.dist) - SEG_LEN * 2.2;
  const drawn = [];
  let maxY = H;
  for (let n = 0; n < 90; n++) {
    const seg = track.segs[(baseIdx + n) % track.count];
    const looped = baseIdx + n >= track.count;
    const segZ = Math.floor(Math.max(0, p.dist) / track.length) * track.length + seg.z + (looped ? track.length : 0);
    const camX = p.x * ROAD_W - x;
    const p1 = project({ x: -ROAD_W, y: seg.y1, z: segZ }, camX, playerY + CAM_H, camZ - (looped ? 0 : 0));
    const p2 = project({ x: ROAD_W, y: seg.y2, z: segZ + SEG_LEN }, camX - dx, playerY + CAM_H, camZ);
    // simpler: recompute with road centre offsets
    const c1 = project({ x: 0, y: seg.y1, z: segZ }, camX, playerY + CAM_H, camZ);
    const c2 = project({ x: 0, y: seg.y2, z: segZ + SEG_LEN }, camX - dx, playerY + CAM_H, camZ);
    x += dx; dx += seg.curve;
    if (c1.y >= maxY || c2.y >= c1.y) { drawn.push(null); continue; }
    drawn.push({ seg, c1, c2, clip: maxY });
    maxY = c2.y;
  }
  // ground
  ctx.fillStyle = t.ground; ctx.fillRect(0, H * 0.42, W, H * 0.58);
  for (let n = drawn.length - 1; n >= 0; n--) {
    const d = drawn[n]; if (!d) continue;
    const { seg, c1, c2 } = d;
    const alt = seg.alt;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, d.clip); ctx.clip();
    // grass/market ground band + rumble + road + lane lines
    ctx.fillStyle = alt ? '#8a5526' : '#7c4a20'; ctx.fillRect(0, c2.y, W, c1.y - c2.y + 1);
    poly(ctx, [[c1.x - c1.w * 1.18, c1.y], [c1.x + c1.w * 1.18, c1.y], [c2.x + c2.w * 1.18, c2.y], [c2.x - c2.w * 1.18, c2.y]], alt ? '#e63946' : '#f4f1de');
    poly(ctx, [[c1.x - c1.w, c1.y], [c1.x + c1.w, c1.y], [c2.x + c2.w, c2.y], [c2.x - c2.w, c2.y]], alt ? t.road : '#66455a');
    if (!alt) for (const lane of [-0.34, 0.34])
      poly(ctx, [[c1.x + c1.w * lane - c1.w * 0.02, c1.y], [c1.x + c1.w * lane + c1.w * 0.02, c1.y],
        [c2.x + c2.w * lane + c2.w * 0.02, c2.y], [c2.x + c2.w * lane - c2.w * 0.02, c2.y]], '#ffe9a8');
    if (seg.index === 8) { // finish line
      for (let i = 0; i < 10; i++) {
        const fx1 = c1.x - c1.w + c1.w * 2 * i / 10, fx2 = c1.x - c1.w + c1.w * 2 * (i + 1) / 10;
        poly(ctx, [[fx1, c1.y], [fx2, c1.y], [fx2, c2.y], [fx1, c2.y]], i % 2 ? '#222' : '#fff');
      }
    }
    // item boxes
    for (const box of seg.items) if (!box.taken) {
      const bx = c1.x + c1.w * box.x, bs = Math.max(4, c1.w * 0.16);
      ctx.save(); ctx.translate(bx, c1.y - bs * 0.9); ctx.rotate(Math.sin(g.time * 4 + seg.index) * 0.25);
      rr(ctx, -bs / 2, -bs / 2, bs, bs, bs * 0.2, '#ffd23c', '#e63946');
      text(ctx, '?', 0, bs * 0.34, bs * 0.8, '#c1272d', 'center'); ctx.restore();
    }
    for (const sp of seg.sprites) drawSprite(ctx, sp, c1, g);
    ctx.restore();
  }
  // rivals (far to near)
  const rivals = g.racers.filter(r => !r.isPlayer)
    .map(r => ({ r, rel: ((r.dist - p.dist) % track.length + track.length) % track.length }))
    .filter(o => o.rel > 0 && o.rel < SEG_LEN * 70).sort((a, b) => b.rel - a.rel);
  for (const { r, rel } of rivals) {
    const seg = track.segs[((Math.floor(((p.dist + rel) % track.length) / SEG_LEN) % track.count) + track.count) % track.count];
    const c = project({ x: 0, y: seg.y1, z: Math.max(0, p.dist) + rel }, p.x * ROAD_W, playerY + CAM_H, camZ);
    const size = Math.min(215, c.w * 0.55);
    if (size > 6) drawCart(ctx, c.x + c.w * r.x, c.y, size, r.color, '#ffd23c', r.spin > 0 ? g.time * 14 : 0, r.name);
  }
}

function drawSprite(ctx, sp, c, g) {
  const x = c.x + sp.side * c.w * sp.off, s = Math.min(340, c.w * 0.9);
  if (s < 5) return;
  const y = c.y;
  if (sp.kind === 'lantern') {
    ctx.strokeStyle = '#4a2c14'; ctx.lineWidth = Math.max(2, s * 0.04);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 1.15); ctx.stroke();
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.ellipse(x, y - s * 1.28, s * 0.17, s * 0.24, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,80,.35)'; ctx.beginPath(); ctx.arc(x, y - s * 1.28, s * 0.4, 0, 7); ctx.fill();
  } else if (sp.kind === 'stall' || sp.kind === 'banner') {
    const cols = ['#e63946', '#2a9d8f', '#f77f00', '#4361ee'];
    const col = cols[Math.floor(Math.abs(x)) % 4];
    ctx.fillStyle = '#6b4226'; ctx.fillRect(x - s * 0.42, y - s * 0.52, s * 0.84, s * 0.52);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#fff3d6' : col;
      ctx.beginPath(); ctx.moveTo(x - s * 0.5 + i * s * 0.2, y - s * 0.52);
      ctx.lineTo(x - s * 0.4 + i * s * 0.2, y - s * 0.86); ctx.lineTo(x - s * 0.2 + i * s * 0.2, y - s * 0.52); ctx.fill(); }
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(x - s * 0.36, y - s * 0.46, s * 0.72, s * 0.16);
    if (s > 60) text(ctx, sp.kind === 'banner' ? 'BAKSO GP' : 'SATE • MIE • ES TEH', x, y - s * 0.58, s * 0.13, '#fff', 'center');
  } else if (sp.kind === 'crowd') {
    for (let i = 0; i < 4; i++) {
      const cx = x + (i - 1.5) * s * 0.2, bob = Math.sin(g.time * 6 + i * 2 + x) * s * 0.03;
      ctx.fillStyle = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2'][i];
      ctx.beginPath(); ctx.arc(cx, y - s * 0.34 + bob, s * 0.09, 0, 7); ctx.fill();
      ctx.fillRect(cx - s * 0.08, y - s * 0.26 + bob, s * 0.16, s * 0.26);
    }
  } else { // tree / ferris post
    ctx.fillStyle = '#4a2c14'; ctx.fillRect(x - s * 0.04, y - s * 0.7, s * 0.08, s * 0.7);
    ctx.fillStyle = '#2d6a4f'; ctx.beginPath(); ctx.arc(x, y - s * 0.95, s * 0.34, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23c';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.4) * s * 0.24, y - s * 0.95 + Math.cos(i * 1.9) * s * 0.2, s * 0.045, 0, 7); ctx.fill(); }
  }
}

// The bakso cart: canopy, steaming pot, driver, big wheels. size = width px.
export function drawCart(ctx, cx, baseY, size, color, canopy, spinAngle = 0, name = '') {
  const s = size;
  ctx.save(); ctx.translate(cx, baseY); if (spinAngle) ctx.rotate(Math.sin(spinAngle) * 0.5);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.52, s * 0.09, 0, 0, 7); ctx.fill();
  // wheels
  for (const wx of [-0.38, 0.38]) {
    ctx.fillStyle = '#26221f'; ctx.beginPath(); ctx.arc(s * wx, -s * 0.13, s * 0.14, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8e3d8'; ctx.beginPath(); ctx.arc(s * wx, -s * 0.13, s * 0.06, 0, 7); ctx.fill();
  }
  // cart body + glass case + pot
  rr(ctx, -s * 0.46, -s * 0.52, s * 0.92, s * 0.36, s * 0.05, color, '#3a1c08');
  rr(ctx, -s * 0.42, -s * 0.48, s * 0.4, s * 0.24, s * 0.03, 'rgba(190,235,255,.85)');
  ctx.fillStyle = '#c0c8d0'; ctx.beginPath(); ctx.ellipse(s * 0.24, -s * 0.52, s * 0.17, s * 0.07, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a939c'; ctx.fillRect(s * 0.08, -s * 0.52, s * 0.32, s * 0.14);
  // meatballs + steam
  ctx.fillStyle = '#a9714b';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(s * (0.13 + i * 0.08), -s * 0.55, s * 0.035, 0, 7); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = Math.max(2, s * 0.02);
  for (let i = 0; i < 3; i++) { ctx.beginPath();
    ctx.moveTo(s * (0.16 + i * 0.09), -s * 0.6);
    ctx.quadraticCurveTo(s * (0.12 + i * 0.09), -s * 0.74, s * (0.18 + i * 0.09), -s * 0.86); ctx.stroke(); }
  // driver
  ctx.fillStyle = '#f2c094'; ctx.beginPath(); ctx.arc(-s * 0.18, -s * 0.72, s * 0.11, 0, 7); ctx.fill();
  ctx.fillStyle = '#1d3557'; ctx.beginPath(); ctx.arc(-s * 0.18, -s * 0.78, s * 0.115, Math.PI, 0); ctx.fill();
  ctx.fillRect(-s * 0.3, -s * 0.79, s * 0.24, s * 0.035);
  ctx.fillStyle = '#e63946'; ctx.fillRect(-s * 0.27, -s * 0.62, s * 0.18, s * 0.14);
  // canopy on poles + banner
  ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = Math.max(2, s * 0.025);
  for (const px of [-0.44, 0.44]) { ctx.beginPath(); ctx.moveTo(s * px, -s * 0.5); ctx.lineTo(s * px, -s * 0.98); ctx.stroke(); }
  for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#fff3d6' : canopy;
    ctx.beginPath(); ctx.moveTo(-s * 0.54 + i * s * 0.18, -s * 0.96);
    ctx.lineTo(-s * 0.45 + i * s * 0.18, -s * 1.14); ctx.lineTo(-s * 0.36 + i * s * 0.18, -s * 0.96); ctx.fill(); }
  if (s > 90) text(ctx, 'BAKSO', 0, -s * 0.3, s * 0.15, '#fff', 'center', 900);
  ctx.restore();
  if (name && size > 46) text(ctx, name, cx, baseY - size * 1.24, Math.min(17, size * 0.13), '#fff', 'center');
}

function panel(ctx, x, y, w, h) { rr(ctx, x, y, w, h, 14, 'rgba(43,20,8,.82)', 'rgba(255,210,60,.65)'); }

function drawHUD(ctx, g) {
  const p = g.player, pos = positionOf(g, p);
  // top banner
  panel(ctx, 340, 12, 600, 58);
  text(ctx, '🏮 ' + TRACKS[g.trackIdx].name + ' · ' + MODES[g.modeIdx].name, 640, 38, 21, '#ffd23c', 'center');
  text(ctx, COUNTS.tracks + ' tracks · ' + COUNTS.racers + ' racers · ' + COUNTS.items + ' items · ' + COUNTS.parts + ' parts · ' + COUNTS.upgrades + ' upgrades', 640, 60, 14, '#ffe9a8', 'center', 700);
  // left standings
  panel(ctx, 14, 84, 196, 252);
  text(ctx, 'STANDINGS', 28, 110, 16, '#ffd23c');
  standings(g).forEach((r, i) => {
    const y = 136 + i * 24;
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(34, y - 5, 7, 0, 7); ctx.fill();
    text(ctx, (i + 1) + ' ' + r.name.slice(0, 15), 48, y, 14, r.isPlayer ? '#ffd23c' : '#fff', 'left', r.isPlayer ? 900 : 700);
  });
  // right parts panel
  panel(ctx, 1052, 84, 214, 196);
  text(ctx, '🔧 CART PARTS +' + partBonus(g), 1066, 110, 15, '#ffd23c');
  PART_SLOTS.forEach((slot, i) => {
    text(ctx, slot, 1066, 136 + i * 36, 12, '#ffb347', 'left', 700);
    text(ctx, PARTS[slot][g.parts[i]], 1066, 154 + i * 36, 14, '#fff', 'left', 800);
  });
  // minimap right below parts
  panel(ctx, 1052, 292, 214, 150);
  text(ctx, 'TRACK MAP', 1066, 316, 13, '#ffd23c');
  ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(1159, 384, 74, 42, 0, 0, 7); ctx.stroke();
  for (const r of g.racers) {
    const a = (r.dist / g.track.length) * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = r.isPlayer ? '#ffd23c' : r.color;
    ctx.beginPath(); ctx.arc(1159 + Math.cos(a) * 74, 384 + Math.sin(a) * 42, r.isPlayer ? 7 : 5, 0, 7); ctx.fill();
  }
  // position + lap big left-bottom
  panel(ctx, 14, 540, 230, 162);
  text(ctx, 'P' + pos, 30, 612, 64, pos === 1 ? '#ffd23c' : '#fff', 'left', 900);
  text(ctx, '/ ' + COUNTS.racers, 128, 612, 26, '#ffe9a8');
  text(ctx, 'LAP ' + Math.min(p.lap, g.laps) + '/' + g.laps, 30, 648, 26, '#fff', 'left', 900);
  text(ctx, 'TIME ' + fmtTime(g.time) + '  BEST ' + fmtTime(g.bestLap), 30, 678, 15, '#ffe9a8', 'left', 700);
  // bottom centre gauges: speed + sambal meter + item
  panel(ctx, 400, 606, 480, 100);
  const kmh = Math.round(p.speed / SEG_LEN * 3.6);
  text(ctx, kmh + ' km/h', 640, 646, 34, p.boost > 0 ? '#ff5d5d' : '#fff', 'center', 900);
  rr(ctx, 440, 658, 400, 16, 8, 'rgba(255,255,255,.22)');
  rr(ctx, 440, 658, 400 * Math.min(1, p.sambal / 100), 16, 8, p.drift > 0.22 ? '#ff2e2e' : '#ff8c42');
  text(ctx, '🌶 SAMBAL SURGE — drift SHIFT, release to boost', 640, 694, 14, '#ffe9a8', 'center', 700);
  panel(ctx, 896, 540, 150, 162);
  text(ctx, 'ITEM [E]', 971, 568, 14, '#ffd23c', 'center');
  if (p.item) { text(ctx, p.item.icon, 971, 632, 54, '#fff', 'center');
    text(ctx, p.item.name, 971, 664, 13, '#fff', 'center', 800); }
  else text(ctx, '— empty —', 971, 630, 16, '#cbb', 'center', 700);
  if (p.shield > 0) text(ctx, '🛡 SHIELD', 971, 692, 14, '#6bf2c1', 'center');
  // race log bottom-right small
  g.log.slice(0, 3).forEach((l, i) => text(ctx, l, 1266, 676 - i * 20, 13, 'rgba(255,240,210,.92)', 'right', 700));
  text(ctx, isMuted() ? 'M: sound off' : 'M: sound on', 1266, 34, 13, '#ffe9a8', 'right', 700);
  // giant callout
  if (g.calloutT > 0 && g.callout) {
    ctx.font = '900 52px system-ui, sans-serif';
    const w = ctx.measureText(g.callout).width + 56;
    rr(ctx, 640 - w / 2, 86, w, 72, 36, 'rgba(198,39,45,.92)', '#ffd23c');
    text(ctx, g.callout, 640, 136, 46, '#fff', 'center', 900);
  }
  if (g.countdown > 0) text(ctx, String(Math.ceil(g.countdown)), 640, 330, 150, '#ffd23c', 'center', 900);
}

function drawTitle(ctx, g) {
  drawSky(ctx, g);
  ctx.fillStyle = 'rgba(43,20,8,.45)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 26, 700, 150);
  text(ctx, '🍜 BAKSO GP', 640, 104, 84, '#ffd23c', 'center', 900);
  text(ctx, 'PASAR MALAM GRAND PRIX', 640, 142, 28, '#fff', 'center', 900);
  text(ctx, COUNTS.tracks + ' tracks · ' + COUNTS.modes + ' modes · ' + COUNTS.carts + ' carts · ' + COUNTS.racers + ' racers · ' + COUNTS.items + ' items · ' + COUNTS.parts + ' parts · ' + COUNTS.upgrades + ' upgrades · ' + COUNTS.gates + ' lantern gates', 640, 168, 16, '#ffe9a8', 'center', 700);
  drawCart(ctx, 640, 504, 282, CARTS[g.cartIdx].color, CARTS[g.cartIdx].canopy);
  panel(ctx, 24, 196, 300, 300);
  text(ctx, '🏁 TRACK  ←/→', 42, 230, 17, '#ffd23c');
  TRACKS.forEach((t, i) => text(ctx, (i === g.trackIdx ? '▶ ' : '  ') + t.name, 42, 260 + i * 28, 16, i === g.trackIdx ? '#fff' : '#d8c9a8', 'left', i === g.trackIdx ? 900 : 700));
  text(ctx, 'MODE  ↑/↓ : ' + MODES[g.modeIdx].name + ' (' + MODES[g.modeIdx].laps + ' laps)', 42, 452, 16, '#fff', 'left', 800);
  panel(ctx, 956, 196, 300, 300);
  text(ctx, '🛒 CART  A/D', 974, 230, 17, '#ffd23c');
  CARTS.forEach((c, i) => { ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(988, 254 + i * 28, 8, 0, 7); ctx.fill();
    text(ctx, (i === g.cartIdx ? '▶ ' : '  ') + c.name, 1004, 260 + i * 28, 16, i === g.cartIdx ? '#fff' : '#d8c9a8', 'left', i === g.cartIdx ? 900 : 700); });
  text(ctx, 'PARTS Q/W slot, E swap', 974, 452, 15, '#ffe9a8', 'left', 800);
  panel(ctx, 340, 500, 600, 196);
  text(ctx, '🔧 CART PARTS  (bonus +' + partBonus(g) + ')', 640, 532, 18, '#ffd23c', 'center');
  PART_SLOTS.forEach((slot, i) => {
    const x = 376 + (i % 2) * 300, y = 566 + Math.floor(i / 2) * 52;
    text(ctx, (i === g.partSlot ? '▶ ' : '') + slot, x, y, 13, '#ffb347', 'left', 800);
    text(ctx, PARTS[slot][g.parts[i]], x, y + 24, 17, '#fff', 'left', 900);
  });
  rr(ctx, 490, 648, 300, 52, 26, '#e63946', '#ffd23c');
  text(ctx, '▶ START RACE  [ENTER]', 640, 683, 24, '#fff', 'center', 900);
  text(ctx, 'WASD/arrows drive · SHIFT drift → SAMBAL SURGE · E item · M mute', 640, 714, 15, '#ffe9a8', 'center', 700);
}

function drawResults(ctx, g) {
  drawSky(ctx, g); drawRoad(ctx, g);
  ctx.fillStyle = 'rgba(43,20,8,.55)'; ctx.fillRect(0, 0, W, H);
  const pos = positionOf(g, g.player);
  panel(ctx, 340, 36, 600, 128);
  text(ctx, pos === 1 ? '🏆 JUARA BAKSO GP!' : '🏁 FINISH P' + pos, 640, 102, 56, '#ffd23c', 'center', 900);
  text(ctx, TRACKS[g.trackIdx].name + ' · ' + MODES[g.modeIdx].name + ' · ' + fmtTime(g.player.finishTime) + ' · best lap ' + fmtTime(g.bestLap), 640, 140, 18, '#fff', 'center', 800);
  panel(ctx, 390, 184, 500, 330);
  text(ctx, 'FINAL STANDINGS', 640, 220, 20, '#ffd23c', 'center');
  standings(g).forEach((r, i) => {
    const y = 254 + i * 32;
    text(ctx, ['🥇', '🥈', '🥉'][i] || (i + 1) + '.', 430, y, 20, '#fff', 'left', 900);
    ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(486, y - 7, 9, 0, 7); ctx.fill();
    text(ctx, r.name, 506, y, 18, r.isPlayer ? '#ffd23c' : '#fff', 'left', r.isPlayer ? 900 : 700);
    text(ctx, fmtTime(r.finishTime), 856, y, 17, '#ffe9a8', 'right', 800);
  });
  drawCart(ctx, 190, 560, 300, CARTS[g.cartIdx].color, CARTS[g.cartIdx].canopy);
  drawCart(ctx, 1090, 560, 300, standings(g)[0].color, '#ffd23c');
  panel(ctx, 390, 532, 500, 92);
  text(ctx, COUNTS.tracks + ' tracks · ' + COUNTS.racers + ' racers · ' + COUNTS.items + ' items · ' + COUNTS.parts + ' parts', 640, 570, 18, '#ffe9a8', 'center', 800);
  text(ctx, 'ENTER: race again · T: title', 640, 602, 18, '#fff', 'center', 900);
}

function draw(ctx, g) {
  if (g.screen === 'title') return drawTitle(ctx, g);
  drawSky(ctx, g);
  drawRoad(ctx, g);
  const p = g.player, cart = CARTS[g.cartIdx];
  // speed lines + boost flames
  if (p.boost > 0) {
    ctx.strokeStyle = 'rgba(255,220,150,.7)'; ctx.lineWidth = 4;
    for (let i = 0; i < 14; i++) { const y = (i * 97 + g.time * 900) % H;
      ctx.beginPath(); ctx.moveTo(i % 2 ? 0 : W, y); ctx.lineTo(i % 2 ? 190 : W - 190, y + 26); ctx.stroke(); }
  }
  const bounce = Math.sin(g.time * 18) * Math.min(6, p.speed / MAX_SPEED_REF * 6);
  const lean = (p.drift > 0 ? 0.16 : 0) * (p.x > 0 ? -1 : 1);
  ctx.save(); ctx.translate(640, 706 + bounce); ctx.rotate(lean); ctx.translate(-640, -706);
  drawCart(ctx, 640, 714 + bounce, 405, cart.color, cart.canopy, p.spin > 0 ? g.time * 12 : 0);
  ctx.restore();
  if (p.drift > 0) { // sambal smoke
    ctx.fillStyle = 'rgba(255,90,40,.55)';
    for (let i = 0; i < 10; i++) { ctx.beginPath();
      ctx.arc(430 + i * 44 + Math.sin(g.time * 9 + i) * 16, 690 - (i % 3) * 16, 17 + i * 2, 0, 7); ctx.fill(); }
  }
  if (g.screen === 'results') return drawResults(ctx, g);
  drawHUD(ctx, g);
}
const MAX_SPEED_REF = 12400;
