// Track building: a loop of segments with curves and hills, seeded per track.
import { SEG_LEN } from './config.js';

function rng(seed) { let s = seed * 7919 + 13; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

export function buildTrack(track) {
  const rand = rng(track.seed);
  const segs = [];
  const add = (n, curve, y) => {
    const startY = segs.length ? segs[segs.length - 1].y2 : 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / n;
      segs.push({ curve, y1: startY + (y - startY) * (i / n), y2: startY + (y - startY) * t, sprites: [], items: [] });
    }
  };
  add(30, 0, 0); // start straight, grid + finish banner
  const pieces = 14;
  for (let p = 0; p < pieces; p++) {
    const curve = Math.round((rand() * 2 - 1) * 5);
    add(18 + Math.floor(rand() * 22), curve, Math.round((rand() * 2 - 1) * 900));
    add(12 + Math.floor(rand() * 16), 0, Math.round((rand() * 2 - 1) * 500));
  }
  // ease back to start height
  const lastY = segs[segs.length - 1].y2;
  add(24, 0, 0);
  segs.forEach((s, i) => { s.index = i; s.z = i * SEG_LEN; s.alt = Math.floor(i / 3) % 2; });
  // roadside dressing + item boxes
  const kinds = ['stall', 'lantern', 'ferris', 'banner', 'tree', 'stall', 'lantern', 'crowd'];
  segs.forEach((s, i) => {
    if (i % 4 === 0) s.sprites.push({ kind: kinds[i % kinds.length], side: -1, off: 1.6 + rand() * 1.4 });
    if (i % 4 === 2) s.sprites.push({ kind: kinds[(i + 3) % kinds.length], side: 1, off: 1.6 + rand() * 1.4 });
    if (i > 40 && i % 37 === 0) for (let k = -1; k <= 1; k++) s.items.push({ x: k * 0.55, taken: false });
  });
  return { segs, length: segs.length * SEG_LEN, count: segs.length };
}
export const segAt = (track, z) => track.segs[((Math.floor(z / SEG_LEN) % track.count) + track.count) % track.count];
