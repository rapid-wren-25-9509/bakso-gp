// Procedural circuit builder. Each course seed produces the same loop of
// road segments every time: a start straight, fourteen curve/straight
// pieces with rolling hills, then a flat run back to the start height so
// the loop closes seamlessly. Roadside props and item boxes are sprinkled
// on afterwards.
import { SEG_LEN } from './config.js';

// Small deterministic generator (Lehmer-style) so a seed always rebuilds
// the identical circuit.
function makeRandom(seed) {
  let state = seed * 7919 + 13;
  return function next() {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const ROADSIDE_KINDS = ['stall', 'lantern', 'ferris', 'banner', 'tree', 'stall', 'lantern', 'crowd'];

export function buildTrack(courseDef) {
  const rand = makeRandom(courseDef.seed);
  const segments = [];

  // Append a run of segments that eases from the current height to
  // targetY while holding a constant curve.
  function appendRun(count, curve, targetY) {
    const fromY = segments.length === 0 ? 0 : segments[segments.length - 1].y2;
    for (let step = 0; step < count; step++) {
      const near = step / count;
      const far = (step + 1) / count;
      segments.push({
        curve,
        y1: fromY + (targetY - fromY) * near,
        y2: fromY + (targetY - fromY) * far,
        sprites: [],
        items: [],
      });
    }
  }

  const signed = (scale) => Math.round((rand() * 2 - 1) * scale);

  appendRun(30, 0, 0); // start straight: grid slots and the finish line
  for (let piece = 0; piece < 14; piece++) {
    const bend = signed(5);
    appendRun(18 + Math.floor(rand() * 22), bend, signed(900));
    appendRun(12 + Math.floor(rand() * 16), 0, signed(500));
  }
  appendRun(24, 0, 0); // settle back to start height

  segments.forEach((segment, index) => {
    segment.index = index;
    segment.z = index * SEG_LEN;
    segment.alt = Math.floor(index / 3) % 2;
  });

  // Dress the roadside: alternate left/right props every few segments,
  // and drop a row of three item boxes at regular intervals.
  for (const segment of segments) {
    const i = segment.index;
    if (i % 4 === 0) {
      segment.sprites.push({ kind: ROADSIDE_KINDS[i % ROADSIDE_KINDS.length], side: -1, off: 1.6 + rand() * 1.4 });
    }
    if (i % 4 === 2) {
      segment.sprites.push({ kind: ROADSIDE_KINDS[(i + 3) % ROADSIDE_KINDS.length], side: 1, off: 1.6 + rand() * 1.4 });
    }
    if (i > 40 && i % 37 === 0) {
      for (const lane of [-1, 0, 1]) segment.items.push({ x: lane * 0.55, taken: false });
    }
  }

  return { segs: segments, length: segments.length * SEG_LEN, count: segments.length };
}

// Segment containing a given distance along the loop, wrapping both ways
// (the grid starts behind the line, so negative distances occur).
export function segAt(track, z) {
  const raw = Math.floor(z / SEG_LEN);
  const wrapped = ((raw % track.count) + track.count) % track.count;
  return track.segs[wrapped];
}
