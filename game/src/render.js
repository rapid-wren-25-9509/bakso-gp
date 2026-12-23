// Canvas painter for BAKSO GP: a pseudo-3D lantern-lit night-market road,
// the player's bakso cart huge in the foreground, and a dense but tidy HUD
// framing all four sides. Title and results screens reuse the same sky,
// road and cart artwork.
import { CAM_DEPTH, CAM_H, CARTS, COUNTS, MODES, PARTS, PART_SLOTS, ROAD_W, SEG_LEN, TRACKS } from './config.js';
import { fmtTime, partBonus, positionOf, standings } from './game.js';
import { isMuted } from './audio.js';

const VIEW_W = 1280;
const VIEW_H = 720;
const CENTRE_X = VIEW_W / 2;
const SPEED_REF = 12400; // reference top speed for bounce/engine scaling
const GOLD = '#ffd23c';
const CREAM = '#ffe9a8';

export function makeRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');
  const pen = makePen(ctx);
  return { draw: (g) => paintFrame(pen, g) };
}

// Low-level drawing vocabulary shared by every screen.
function makePen(ctx) {
  const pen = {
    ctx,
    box(x, y, w, h, radius, fill, stroke) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
    },
    panel(x, y, w, h) {
      pen.box(x, y, w, h, 14, 'rgba(43,20,8,.82)', 'rgba(255,210,60,.65)');
    },
    label(text, x, y, size, color = '#fff', align = 'left', weight = 800) {
      ctx.font = `${weight} ${size}px system-ui, sans-serif`;
      ctx.textAlign = align;
      ctx.fillStyle = 'rgba(40,16,4,.55)';
      ctx.fillText(text, x + 2, y + 2);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    },
    quad(points, fill) {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    },
    disc(x, y, radius, fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 7);
      ctx.fill();
    },
    ellipse(x, y, rx, ry, fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, 7);
      ctx.fill();
    },
    rect(x, y, w, h, fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w, h);
    },
    line(x1, y1, x2, y2, stroke, width) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    },
  };
  return pen;
}

function paintSky(pen, g) {
  const { ctx } = pen;
  const course = TRACKS[g.trackIdx];
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  gradient.addColorStop(0, course.sky[0]);
  gradient.addColorStop(0.75, course.sky[1]);
  gradient.addColorStop(1, '#ffd98a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  pen.disc(1120, 92, 42, '#fff3c4'); // moon
  for (let i = 0; i < 46; i++) {
    pen.rect((i * 173) % VIEW_W, (i * 61) % 210, 2.4, 2.4, 'rgba(255,255,255,.8)');
  }

  // Ferris wheel turning slowly behind the market.
  ctx.strokeStyle = 'rgba(255,220,150,.75)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(150, 190, 105, 0, 7);
  ctx.stroke();
  const cabinColors = ['#ff5d5d', GOLD, '#6bf2c1', '#ff9de2'];
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + g.time * 0.05;
    const x = 150 + Math.cos(angle) * 105;
    const y = 190 + Math.sin(angle) * 105;
    pen.line(150, 190, x, y, 'rgba(255,220,150,.4)', 2);
    pen.disc(x, y, 11, cabinColors[i % 4]);
  }

  // Three sagging strings of paper lanterns across the top.
  const lanternColors = ['#ff5d5d', GOLD, '#ffb347', '#ff7bac'];
  for (let row = 0; row < 3; row++) {
    ctx.strokeStyle = 'rgba(60,30,10,.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 32) {
      const y = 34 + row * 42 + Math.sin((x / VIEW_W) * Math.PI) * 30;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      if (x % 96 === 0) pen.ellipse(x, y + 13, 9, 13, lanternColors[(x / 96 + row) % 4]);
    }
    ctx.stroke();
  }
}

// Project a world point (road-centred x, height y, distance z) to screen.
function project(worldX, worldY, worldZ, camX, camY, camZ) {
  const scale = CAM_DEPTH / Math.max(1, worldZ - camZ);
  return {
    x: CENTRE_X + scale * (worldX - camX) * CENTRE_X,
    y: VIEW_H / 2 - scale * (worldY - camY) * (VIEW_H / 2),
    w: scale * ROAD_W * CENTRE_X,
    scale,
  };
}

function paintRoad(pen, g) {
  const { ctx } = pen;
  const course = TRACKS[g.trackIdx];
  const track = g.track;
  const p = g.player;
  const travelled = Math.max(0, p.dist);
  const baseIndex = Math.floor(travelled / SEG_LEN) % track.count;
  const baseFraction = (travelled % SEG_LEN) / SEG_LEN;
  const playerSegment = track.segs[baseIndex];
  const playerY = playerSegment.y1 + (playerSegment.y2 - playerSegment.y1) * baseFraction;
  const camY = playerY + CAM_H;
  const camZ = travelled - SEG_LEN * 2.2;
  const lapBase = Math.floor(travelled / track.length) * track.length;

  // Walk ninety segments ahead, accumulating curve offset, and remember
  // the visible ones with their horizon clip height.
  const visible = [];
  let offsetX = 0;
  let offsetDx = -(playerSegment.curve * baseFraction);
  let horizon = VIEW_H;
  for (let n = 0; n < 90; n++) {
    const segment = track.segs[(baseIndex + n) % track.count];
    const looped = baseIndex + n >= track.count;
    const segmentZ = lapBase + segment.z + (looped ? track.length : 0);
    const near = project(0, segment.y1, segmentZ, p.x * ROAD_W - offsetX, camY, camZ);
    const far = project(0, segment.y2, segmentZ + SEG_LEN, p.x * ROAD_W - offsetX - offsetDx, camY, camZ);
    offsetX += offsetDx;
    offsetDx += segment.curve;
    if (near.y >= horizon || far.y >= near.y) {
      visible.push(null);
      continue;
    }
    visible.push({ segment, near, far, clip: horizon });
    horizon = far.y;
  }

  pen.rect(0, VIEW_H * 0.42, VIEW_W, VIEW_H * 0.58, course.ground);

  // Painter's algorithm: farthest segment first.
  for (let n = visible.length - 1; n >= 0; n--) {
    const entry = visible[n];
    if (!entry) continue;
    const { segment, near, far } = entry;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, entry.clip);
    ctx.clip();
    paintSegmentBand(pen, g, course, segment, near, far);
    ctx.restore();
  }

  paintRivals(pen, g, camY, camZ);
}

function paintSegmentBand(pen, g, course, segment, near, far) {
  const alt = segment.alt;
  pen.rect(0, far.y, VIEW_W, near.y - far.y + 1, alt ? '#8a5526' : '#7c4a20');
  const strip = (nearHalf, farHalf, fill) => pen.quad([
    [near.x - nearHalf, near.y], [near.x + nearHalf, near.y],
    [far.x + farHalf, far.y], [far.x - farHalf, far.y],
  ], fill);
  strip(near.w * 1.18, far.w * 1.18, alt ? '#e63946' : '#f4f1de'); // rumble edge
  strip(near.w, far.w, alt ? course.road : '#66455a');             // asphalt
  if (!alt) {
    for (const lane of [-0.34, 0.34]) {
      pen.quad([
        [near.x + near.w * lane - near.w * 0.02, near.y],
        [near.x + near.w * lane + near.w * 0.02, near.y],
        [far.x + far.w * lane + far.w * 0.02, far.y],
        [far.x + far.w * lane - far.w * 0.02, far.y],
      ], CREAM);
    }
  }
  if (segment.index === 8) { // chequered finish line
    for (let i = 0; i < 10; i++) {
      const left = near.x - near.w + (near.w * 2 * i) / 10;
      const right = near.x - near.w + (near.w * 2 * (i + 1)) / 10;
      pen.quad([[left, near.y], [right, near.y], [right, far.y], [left, far.y]], i % 2 ? '#222' : '#fff');
    }
  }
  for (const box of segment.items) {
    if (!box.taken) paintItemBox(pen, g, segment, near, box);
  }
  for (const sprite of segment.sprites) paintRoadside(pen, g, sprite, near);
}

function paintItemBox(pen, g, segment, near, box) {
  const { ctx } = pen;
  const size = Math.max(4, near.w * 0.16);
  ctx.save();
  ctx.translate(near.x + near.w * box.x, near.y - size * 0.9);
  ctx.rotate(Math.sin(g.time * 4 + segment.index) * 0.25);
  pen.box(-size / 2, -size / 2, size, size, size * 0.2, GOLD, '#e63946');
  pen.label('?', 0, size * 0.34, size * 0.8, '#c1272d', 'center');
  ctx.restore();
}

function paintRivals(pen, g, camY, camZ) {
  const track = g.track;
  const p = g.player;
  const ahead = g.racers
    .filter((racer) => !racer.isPlayer)
    .map((racer) => ({
      racer,
      rel: (((racer.dist - p.dist) % track.length) + track.length) % track.length,
    }))
    .filter((entry) => entry.rel > 0 && entry.rel < SEG_LEN * 70)
    .sort((a, b) => b.rel - a.rel);
  for (const { racer, rel } of ahead) {
    const wrapped = ((Math.floor(((p.dist + rel) % track.length) / SEG_LEN) % track.count) + track.count) % track.count;
    const segment = track.segs[wrapped];
    const spot = project(0, segment.y1, Math.max(0, p.dist) + rel, p.x * ROAD_W, camY, camZ);
    const size = Math.min(215, spot.w * 0.55);
    if (size > 6) {
      paintCart(pen, spot.x + spot.w * racer.x, spot.y, size, racer.color, GOLD,
        racer.spin > 0 ? g.time * 14 : 0, racer.name);
    }
  }
}

function paintRoadside(pen, g, sprite, near) {
  const { ctx } = pen;
  const x = near.x + sprite.side * near.w * sprite.off;
  const s = Math.min(340, near.w * 0.9);
  if (s < 5) return;
  const y = near.y;

  if (sprite.kind === 'lantern') {
    pen.line(x, y, x, y - s * 1.15, '#4a2c14', Math.max(2, s * 0.04));
    pen.ellipse(x, y - s * 1.28, s * 0.17, s * 0.24, '#ffb347');
    pen.disc(x, y - s * 1.28, s * 0.4, 'rgba(255,180,80,.35)');
    return;
  }

  if (sprite.kind === 'stall' || sprite.kind === 'banner') {
    const awning = ['#e63946', '#2a9d8f', '#f77f00', '#4361ee'][Math.floor(Math.abs(x)) % 4];
    pen.rect(x - s * 0.42, y - s * 0.52, s * 0.84, s * 0.52, '#6b4226');
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#fff3d6' : awning;
      ctx.beginPath();
      ctx.moveTo(x - s * 0.5 + i * s * 0.2, y - s * 0.52);
      ctx.lineTo(x - s * 0.4 + i * s * 0.2, y - s * 0.86);
      ctx.lineTo(x - s * 0.2 + i * s * 0.2, y - s * 0.52);
      ctx.fill();
    }
    pen.rect(x - s * 0.36, y - s * 0.46, s * 0.72, s * 0.16, '#ffd98a');
    if (s > 60) {
      pen.label(sprite.kind === 'banner' ? 'BAKSO GP' : 'SATE • MIE • ES TEH',
        x, y - s * 0.58, s * 0.13, '#fff', 'center');
    }
    return;
  }

  if (sprite.kind === 'crowd') {
    const shirts = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2'];
    for (let i = 0; i < 4; i++) {
      const cx = x + (i - 1.5) * s * 0.2;
      const bob = Math.sin(g.time * 6 + i * 2 + x) * s * 0.03;
      pen.disc(cx, y - s * 0.34 + bob, s * 0.09, shirts[i]);
      pen.rect(cx - s * 0.08, y - s * 0.26 + bob, s * 0.16, s * 0.26, shirts[i]);
    }
    return;
  }

  // Tree strung with little lanterns.
  pen.rect(x - s * 0.04, y - s * 0.7, s * 0.08, s * 0.7, '#4a2c14');
  pen.disc(x, y - s * 0.95, s * 0.34, '#2d6a4f');
  for (let i = 0; i < 5; i++) {
    pen.disc(x + Math.sin(i * 2.4) * s * 0.24, y - s * 0.95 + Math.cos(i * 1.9) * s * 0.2, s * 0.045, GOLD);
  }
}

// The bakso cart itself: striped canopy, steaming pot, driver, big wheels.
// `size` is the cart width in pixels; baseY is where the wheels touch.
function paintCart(pen, centreX, baseY, size, bodyColor, canopyColor, spinAngle = 0, name = '') {
  const { ctx } = pen;
  const s = size;
  ctx.save();
  ctx.translate(centreX, baseY);
  if (spinAngle) ctx.rotate(Math.sin(spinAngle) * 0.5);

  pen.ellipse(0, 0, s * 0.52, s * 0.09, 'rgba(0,0,0,.35)'); // shadow
  for (const wheelX of [-0.38, 0.38]) {
    pen.disc(s * wheelX, -s * 0.13, s * 0.14, '#26221f');
    pen.disc(s * wheelX, -s * 0.13, s * 0.06, '#e8e3d8');
  }

  pen.box(-s * 0.46, -s * 0.52, s * 0.92, s * 0.36, s * 0.05, bodyColor, '#3a1c08');
  pen.box(-s * 0.42, -s * 0.48, s * 0.4, s * 0.24, s * 0.03, 'rgba(190,235,255,.85)'); // glass case
  pen.ellipse(s * 0.24, -s * 0.52, s * 0.17, s * 0.07, '#c0c8d0');                    // pot rim
  pen.rect(s * 0.08, -s * 0.52, s * 0.32, s * 0.14, '#8a939c');                       // pot body
  for (let i = 0; i < 4; i++) {
    pen.disc(s * (0.13 + i * 0.08), -s * 0.55, s * 0.035, '#a9714b');                 // meatballs
  }
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = Math.max(2, s * 0.02);
  for (let i = 0; i < 3; i++) {                                                        // steam curls
    ctx.beginPath();
    ctx.moveTo(s * (0.16 + i * 0.09), -s * 0.6);
    ctx.quadraticCurveTo(s * (0.12 + i * 0.09), -s * 0.74, s * (0.18 + i * 0.09), -s * 0.86);
    ctx.stroke();
  }

  pen.disc(-s * 0.18, -s * 0.72, s * 0.11, '#f2c094');                                 // driver head
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.arc(-s * 0.18, -s * 0.78, s * 0.115, Math.PI, 0);                               // cap
  ctx.fill();
  pen.rect(-s * 0.3, -s * 0.79, s * 0.24, s * 0.035, '#1d3557');
  pen.rect(-s * 0.27, -s * 0.62, s * 0.18, s * 0.14, '#e63946');                       // shirt

  for (const poleX of [-0.44, 0.44]) {
    pen.line(s * poleX, -s * 0.5, s * poleX, -s * 0.98, '#5a3a1a', Math.max(2, s * 0.025));
  }
  for (let i = 0; i < 6; i++) {                                                        // canopy stripes
    ctx.fillStyle = i % 2 ? '#fff3d6' : canopyColor;
    ctx.beginPath();
    ctx.moveTo(-s * 0.54 + i * s * 0.18, -s * 0.96);
    ctx.lineTo(-s * 0.45 + i * s * 0.18, -s * 1.14);
    ctx.lineTo(-s * 0.36 + i * s * 0.18, -s * 0.96);
    ctx.fill();
  }
  if (s > 90) pen.label('BAKSO', 0, -s * 0.3, s * 0.15, '#fff', 'center', 900);
  ctx.restore();

  if (name && size > 46) {
    pen.label(name, centreX, baseY - size * 1.24, Math.min(17, size * 0.13), '#fff', 'center');
  }
}

function paintHud(pen, g) {
  const { ctx } = pen;
  const p = g.player;
  const place = positionOf(g, p);

  pen.panel(340, 12, 600, 58);
  pen.label('🏮 ' + TRACKS[g.trackIdx].name + ' · ' + MODES[g.modeIdx].name, CENTRE_X, 38, 21, GOLD, 'center');
  pen.label(`${COUNTS.tracks} tracks · ${COUNTS.racers} racers · ${COUNTS.items} items · ${COUNTS.parts} parts · ${COUNTS.upgrades} upgrades`,
    CENTRE_X, 60, 14, CREAM, 'center', 700);

  pen.panel(14, 84, 196, 252);
  pen.label('STANDINGS', 28, 110, 16, GOLD);
  standings(g).forEach((racer, i) => {
    const y = 136 + i * 24;
    pen.disc(34, y - 5, 7, racer.color);
    pen.label(`${i + 1} ${racer.name.slice(0, 15)}`, 48, y, 14,
      racer.isPlayer ? GOLD : '#fff', 'left', racer.isPlayer ? 900 : 700);
  });

  pen.panel(1052, 84, 214, 196);
  pen.label('🔧 CART PARTS +' + partBonus(g), 1066, 110, 15, GOLD);
  PART_SLOTS.forEach((slot, i) => {
    pen.label(slot, 1066, 136 + i * 36, 12, '#ffb347', 'left', 700);
    pen.label(PARTS[slot][g.parts[i]], 1066, 154 + i * 36, 14, '#fff', 'left', 800);
  });

  pen.panel(1052, 292, 214, 150);
  pen.label('TRACK MAP', 1066, 316, 13, GOLD);
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(1159, 384, 74, 42, 0, 0, 7);
  ctx.stroke();
  for (const racer of g.racers) {
    const angle = (racer.dist / g.track.length) * Math.PI * 2 - Math.PI / 2;
    pen.disc(1159 + Math.cos(angle) * 74, 384 + Math.sin(angle) * 42,
      racer.isPlayer ? 7 : 5, racer.isPlayer ? GOLD : racer.color);
  }

  pen.panel(14, 540, 230, 162);
  pen.label('P' + place, 30, 612, 64, place === 1 ? GOLD : '#fff', 'left', 900);
  pen.label('/ ' + COUNTS.racers, 128, 612, 26, CREAM);
  pen.label(`LAP ${Math.min(p.lap, g.laps)}/${g.laps}`, 30, 648, 26, '#fff', 'left', 900);
  pen.label(`TIME ${fmtTime(g.time)}  BEST ${fmtTime(g.bestLap)}`, 30, 678, 15, CREAM, 'left', 700);

  pen.panel(400, 606, 480, 100);
  const kmh = Math.round((p.speed / SEG_LEN) * 3.6);
  pen.label(kmh + ' km/h', CENTRE_X, 646, 34, p.boost > 0 ? '#ff5d5d' : '#fff', 'center', 900);
  pen.box(440, 658, 400, 16, 8, 'rgba(255,255,255,.22)');
  pen.box(440, 658, 400 * Math.min(1, p.sambal / 100), 16, 8, p.drift > 0.22 ? '#ff2e2e' : '#ff8c42');
  pen.label('🌶 SAMBAL SURGE — drift SHIFT, release to boost', CENTRE_X, 694, 14, CREAM, 'center', 700);

  pen.panel(896, 540, 150, 162);
  pen.label('ITEM [E]', 971, 568, 14, GOLD, 'center');
  if (p.item) {
    pen.label(p.item.icon, 971, 632, 54, '#fff', 'center');
    pen.label(p.item.name, 971, 664, 13, '#fff', 'center', 800);
  } else {
    pen.label('— empty —', 971, 630, 16, '#cbb', 'center', 700);
  }
  if (p.shield > 0) pen.label('🛡 SHIELD', 971, 692, 14, '#6bf2c1', 'center');

  g.log.slice(0, 3).forEach((entry, i) =>
    pen.label(entry, 1266, 676 - i * 20, 13, 'rgba(255,240,210,.92)', 'right', 700));
  pen.label(isMuted() ? 'M: sound off' : 'M: sound on', 1266, 34, 13, CREAM, 'right', 700);

  if (g.calloutT > 0 && g.callout) {
    ctx.font = '900 52px system-ui, sans-serif';
    const width = ctx.measureText(g.callout).width + 56;
    pen.box(CENTRE_X - width / 2, 86, width, 72, 36, 'rgba(198,39,45,.92)', GOLD);
    pen.label(g.callout, CENTRE_X, 136, 46, '#fff', 'center', 900);
  }
  if (g.countdown > 0) {
    pen.label(String(Math.ceil(g.countdown)), CENTRE_X, 330, 150, GOLD, 'center', 900);
  }
}

function paintTitle(pen, g) {
  paintSky(pen, g);
  pen.rect(0, 0, VIEW_W, VIEW_H, 'rgba(43,20,8,.45)');

  pen.panel(290, 26, 700, 150);
  pen.label('🍜 BAKSO GP', CENTRE_X, 104, 84, GOLD, 'center', 900);
  pen.label('PASAR MALAM GRAND PRIX', CENTRE_X, 142, 28, '#fff', 'center', 900);
  pen.label(`${COUNTS.tracks} tracks · ${COUNTS.modes} modes · ${COUNTS.carts} carts · ${COUNTS.racers} racers · ${COUNTS.items} items · ${COUNTS.parts} parts · ${COUNTS.upgrades} upgrades · ${COUNTS.gates} lantern gates`,
    CENTRE_X, 168, 16, CREAM, 'center', 700);

  paintCart(pen, CENTRE_X, 504, 282, CARTS[g.cartIdx].color, CARTS[g.cartIdx].canopy);

  pen.panel(24, 196, 300, 300);
  pen.label('🏁 TRACK  ←/→', 42, 230, 17, GOLD);
  TRACKS.forEach((course, i) => {
    const chosen = i === g.trackIdx;
    pen.label((chosen ? '▶ ' : '  ') + course.name, 42, 260 + i * 28, 16,
      chosen ? '#fff' : '#d8c9a8', 'left', chosen ? 900 : 700);
  });
  pen.label(`MODE  ↑/↓ : ${MODES[g.modeIdx].name} (${MODES[g.modeIdx].laps} laps)`, 42, 452, 16, '#fff', 'left', 800);

  pen.panel(956, 196, 300, 300);
  pen.label('🛒 CART  A/D', 974, 230, 17, GOLD);
  CARTS.forEach((cartDef, i) => {
    const chosen = i === g.cartIdx;
    pen.disc(988, 254 + i * 28, 8, cartDef.color);
    pen.label((chosen ? '▶ ' : '  ') + cartDef.name, 1004, 260 + i * 28, 16,
      chosen ? '#fff' : '#d8c9a8', 'left', chosen ? 900 : 700);
  });
  pen.label('PARTS Q/W slot, E swap', 974, 452, 15, CREAM, 'left', 800);

  pen.panel(340, 500, 600, 196);
  pen.label(`🔧 CART PARTS  (bonus +${partBonus(g)})`, CENTRE_X, 532, 18, GOLD, 'center');
  PART_SLOTS.forEach((slot, i) => {
    const x = 376 + (i % 2) * 300;
    const y = 566 + Math.floor(i / 2) * 52;
    pen.label((i === g.partSlot ? '▶ ' : '') + slot, x, y, 13, '#ffb347', 'left', 800);
    pen.label(PARTS[slot][g.parts[i]], x, y + 24, 17, '#fff', 'left', 900);
  });

  pen.box(490, 648, 300, 52, 26, '#e63946', GOLD);
  pen.label('▶ START RACE  [ENTER]', CENTRE_X, 683, 24, '#fff', 'center', 900);
  pen.label('WASD/arrows drive · SHIFT drift → SAMBAL SURGE · E item · M mute',
    CENTRE_X, 714, 15, CREAM, 'center', 700);
}

function paintResults(pen, g) {
  paintSky(pen, g);
  paintRoad(pen, g);
  pen.rect(0, 0, VIEW_W, VIEW_H, 'rgba(43,20,8,.55)');
  const place = positionOf(g, g.player);
  const order = standings(g);

  pen.panel(340, 36, 600, 128);
  pen.label(place === 1 ? '🏆 JUARA BAKSO GP!' : '🏁 FINISH P' + place, CENTRE_X, 102, 56, GOLD, 'center', 900);
  pen.label(`${TRACKS[g.trackIdx].name} · ${MODES[g.modeIdx].name} · ${fmtTime(g.player.finishTime)} · best lap ${fmtTime(g.bestLap)}`,
    CENTRE_X, 140, 18, '#fff', 'center', 800);

  pen.panel(390, 184, 500, 330);
  pen.label('FINAL STANDINGS', CENTRE_X, 220, 20, GOLD, 'center');
  const medals = ['🥇', '🥈', '🥉'];
  order.forEach((racer, i) => {
    const y = 254 + i * 32;
    pen.label(medals[i] || `${i + 1}.`, 430, y, 20, '#fff', 'left', 900);
    pen.disc(486, y - 7, 9, racer.color);
    pen.label(racer.name, 506, y, 18, racer.isPlayer ? GOLD : '#fff', 'left', racer.isPlayer ? 900 : 700);
    pen.label(fmtTime(racer.finishTime), 856, y, 17, CREAM, 'right', 800);
  });

  paintCart(pen, 190, 560, 300, CARTS[g.cartIdx].color, CARTS[g.cartIdx].canopy);
  paintCart(pen, 1090, 560, 300, order[0].color, GOLD);

  pen.panel(390, 532, 500, 92);
  pen.label(`${COUNTS.tracks} tracks · ${COUNTS.racers} racers · ${COUNTS.items} items · ${COUNTS.parts} parts`,
    CENTRE_X, 570, 18, CREAM, 'center', 800);
  pen.label('ENTER: race again · T: title', CENTRE_X, 602, 18, '#fff', 'center', 900);
}

function paintFrame(pen, g) {
  const { ctx } = pen;
  if (g.screen === 'title') {
    paintTitle(pen, g);
    return;
  }
  paintSky(pen, g);
  paintRoad(pen, g);
  const p = g.player;
  const cartDef = CARTS[g.cartIdx];

  if (p.boost > 0) { // speed lines streaking past during a boost
    for (let i = 0; i < 14; i++) {
      const y = (i * 97 + g.time * 900) % VIEW_H;
      if (i % 2) pen.line(0, y, 190, y + 26, 'rgba(255,220,150,.7)', 4);
      else pen.line(VIEW_W, y, VIEW_W - 190, y + 26, 'rgba(255,220,150,.7)', 4);
    }
  }

  const bounce = Math.sin(g.time * 18) * Math.min(6, (p.speed / SPEED_REF) * 6);
  const lean = (p.drift > 0 ? 0.16 : 0) * (p.x > 0 ? -1 : 1);
  ctx.save();
  ctx.translate(CENTRE_X, 706 + bounce);
  ctx.rotate(lean);
  ctx.translate(-CENTRE_X, -706);
  paintCart(pen, CENTRE_X, 714 + bounce, 405, cartDef.color, cartDef.canopy,
    p.spin > 0 ? g.time * 12 : 0);
  ctx.restore();

  if (p.drift > 0) { // sambal-coloured drift smoke
    for (let i = 0; i < 10; i++) {
      pen.disc(430 + i * 44 + Math.sin(g.time * 9 + i) * 16, 690 - (i % 3) * 16,
        17 + i * 2, 'rgba(255,90,40,.55)');
    }
  }

  if (g.screen === 'results') paintResults(pen, g);
  else paintHud(pen, g);
}
