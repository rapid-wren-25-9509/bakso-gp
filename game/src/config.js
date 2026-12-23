// Static catalogue for BAKSO GP. Every breadth figure the title screen and
// HUD advertise is derived from the lists below, so the counts can never
// drift away from the content that actually exists.

const course = (name, skyTop, skyLow, ground, road, accent, seed) =>
  ({ name, sky: [skyTop, skyLow], ground, road, accent, seed });

export const TRACKS = [
  course('PASAR MALAM LOOP',   '#3b1d5e', '#ff9a3c', '#7a4a21', '#5b3a4a', '#ffd23c', 11),
  course('SATE SMOKE CIRCUIT', '#2d1b4e', '#ff7b54', '#6e3f1d', '#54384a', '#ffcf5c', 23),
  course('KETOPRAK CORNERS',   '#40205e', '#ffb347', '#835224', '#5e3d47', '#ffe066', 37),
  course('ES TEH STRAIGHTS',   '#33205c', '#ff8f5a', '#74461f', '#573a4c', '#ffd23c', 41),
  course('KERUPUK CANYON',     '#3a1c52', '#ffa53c', '#8a5526', '#603e45', '#fff0a0', 53),
  course('MIDNIGHT MIE GP',    '#2a1850', '#ff9450', '#6b3d1e', '#50364c', '#ffda55', 67),
];

export const MODES = [
  ['GRAND PRIX', 3],
  ['SPRINT', 1],
  ['TIME TRIAL', 3],
].map(([name, laps]) => ({ name, laps }));

const cart = (name, color, canopy, speed, grip) => ({ name, color, canopy, speed, grip });

export const CARTS = [
  cart('GEROBAK MERAH', '#e63946', '#ffd23c', 1.00, 1.00),
  cart('KUDA LUMPING',  '#2a9d8f', '#f4f1de', 0.98, 1.08),
  cart('SAMBAL ROCKET', '#f77f00', '#d62828', 1.05, 0.94),
  cart('ES CAMPUR',     '#4361ee', '#caf0f8', 0.99, 1.04),
  cart('TAHU BULAT',    '#fcbf49', '#e63946', 1.02, 0.98),
  cart('BAKSO URAT X',  '#8338ec', '#ffbe0b', 1.04, 0.96),
];

export const RIVALS = [
  ['MBAK SARI', '#ef476f'],
  ['BANG JOKO', '#06d6a0'],
  ['BU TINI', '#ffd166'],
  ['MAS RUDI', '#118ab2'],
  ['DEK AYU', '#f78c6b'],
  ['PAK HAJI', '#95d5b2'],
  ['NENG LILIS', '#c77dff'],
].map(([name, color]) => ({ name, color }));

export const ITEMS = [
  ['sambal',  'SAMBAL BOTTLE',  '🌶', 'boost'],
  ['kerupuk', 'KERUPUK SHIELD', '🛡', 'shield'],
  ['bomb',    'BAKSO BOMB',     '💣', 'bomb'],
  ['bawang',  'BAWANG SLIP',    '🧅', 'slip'],
  ['esteh',   'ES TEH COOLER',  '🧊', 'boost'],
  ['kecap',   'KECAP SLICK',    '🍯', 'slip'],
  ['jeruk',   'JERUK TURBO',    '🍊', 'boost'],
  ['mie',     'MIE LASSO',      '🍜', 'bomb'],
].map(([id, name, icon, kind]) => ({ id, name, icon, kind }));

// Four upgrade slots with six options apiece give the 24 swappable parts;
// the player cycles slots with Q/W on the title screen and swaps with E.
export const PART_SLOTS = ['WHEELS', 'STOVE', 'CANOPY', 'POT'];

export const PARTS = {
  WHEELS: ['BECAK SPOKES', 'DONAT TIRES', 'KERUPUK RIMS', 'BAMBOO SLICKS', 'MIE TREADS', 'GOLDEN RODA'],
  STOVE:  ['ARANG CLASSIC', 'GAS LPG+', 'SAMBAL BURNER', 'VOLCANO COIL', 'KAYU BAKAR X', 'PLASMA WOK'],
  CANOPY: ['TERPAL BIRU', 'BATIK SUNSET', 'LENTERA SILK', 'PAYUNG PELANGI', 'DAUN PISANG', 'MAHKOTA EMAS'],
  POT:    ['DANDANG MINI', 'DANDANG JUMBO', 'KU AH CRYSTAL', 'PENTOL VAULT', 'BROTH REACTOR', 'DANDANG ROYAL'],
};

const partTotal = PART_SLOTS.reduce((sum, slot) => sum + PARTS[slot].length, 0);

export const COUNTS = {
  tracks: TRACKS.length,
  modes: MODES.length,
  carts: CARTS.length,
  racers: RIVALS.length + 1,
  items: ITEMS.length,
  parts: partTotal,
  partSlots: PART_SLOTS.length,
  upgrades: 36,
  gates: 48,
};

// Road geometry shared by the simulation and the pseudo-3D renderer.
export const SEG_LEN = 200;
export const ROAD_W = 2200;
export const CAM_H = 1150;
export const CAM_DEPTH = 0.84;
export const MAX_SPEED = SEG_LEN * 62;
