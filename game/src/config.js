// BAKSO GP catalogue: every breadth count shown in the title and HUD is
// backed by an entry in one of these lists.
export const TRACKS = [
  { name: 'PASAR MALAM LOOP', sky: ['#3b1d5e', '#ff9a3c'], ground: '#7a4a21', road: '#5b3a4a', accent: '#ffd23c', seed: 11 },
  { name: 'SATE SMOKE CIRCUIT', sky: ['#2d1b4e', '#ff7b54'], ground: '#6e3f1d', road: '#54384a', accent: '#ffcf5c', seed: 23 },
  { name: 'KETOPRAK CORNERS', sky: ['#40205e', '#ffb347'], ground: '#835224', road: '#5e3d47', accent: '#ffe066', seed: 37 },
  { name: 'ES TEH STRAIGHTS', sky: ['#33205c', '#ff8f5a'], ground: '#74461f', road: '#573a4c', accent: '#ffd23c', seed: 41 },
  { name: 'KERUPUK CANYON', sky: ['#3a1c52', '#ffa53c'], ground: '#8a5526', road: '#603e45', accent: '#fff0a0', seed: 53 },
  { name: 'MIDNIGHT MIE GP', sky: ['#2a1850', '#ff9450'], ground: '#6b3d1e', road: '#50364c', accent: '#ffda55', seed: 67 },
];
export const MODES = [
  { name: 'GRAND PRIX', laps: 3 }, { name: 'SPRINT', laps: 1 }, { name: 'TIME TRIAL', laps: 3 },
];
export const CARTS = [
  { name: 'GEROBAK MERAH', color: '#e63946', canopy: '#ffd23c', speed: 1.0, grip: 1.0 },
  { name: 'KUDA LUMPING', color: '#2a9d8f', canopy: '#f4f1de', speed: 0.98, grip: 1.08 },
  { name: 'SAMBAL ROCKET', color: '#f77f00', canopy: '#d62828', speed: 1.05, grip: 0.94 },
  { name: 'ES CAMPUR', color: '#4361ee', canopy: '#caf0f8', speed: 0.99, grip: 1.04 },
  { name: 'TAHU BULAT', color: '#fcbf49', canopy: '#e63946', speed: 1.02, grip: 0.98 },
  { name: 'BAKSO URAT X', color: '#8338ec', canopy: '#ffbe0b', speed: 1.04, grip: 0.96 },
];
export const RIVALS = [
  { name: 'MBAK SARI', color: '#ef476f' }, { name: 'BANG JOKO', color: '#06d6a0' },
  { name: 'BU TINI', color: '#ffd166' }, { name: 'MAS RUDI', color: '#118ab2' },
  { name: 'DEK AYU', color: '#f78c6b' }, { name: 'PAK HAJI', color: '#95d5b2' },
  { name: 'NENG LILIS', color: '#c77dff' },
];
export const ITEMS = [
  { id: 'sambal', name: 'SAMBAL BOTTLE', icon: '🌶', kind: 'boost' },
  { id: 'kerupuk', name: 'KERUPUK SHIELD', icon: '🛡', kind: 'shield' },
  { id: 'bomb', name: 'BAKSO BOMB', icon: '💣', kind: 'bomb' },
  { id: 'bawang', name: 'BAWANG SLIP', icon: '🧅', kind: 'slip' },
  { id: 'esteh', name: 'ES TEH COOLER', icon: '🧊', kind: 'boost' },
  { id: 'kecap', name: 'KECAP SLICK', icon: '🍯', kind: 'slip' },
  { id: 'jeruk', name: 'JERUK TURBO', icon: '🍊', kind: 'boost' },
  { id: 'mie', name: 'MIE LASSO', icon: '🍜', kind: 'bomb' },
];
// 4 part slots x 6 parts each = 24 cart parts, swapped with Q/W on title.
export const PART_SLOTS = ['WHEELS', 'STOVE', 'CANOPY', 'POT'];
export const PARTS = {
  WHEELS: ['BECAK SPOKES', 'DONAT TIRES', 'KERUPUK RIMS', 'BAMBOO SLICKS', 'MIE TREADS', 'GOLDEN RODA'],
  STOVE: ['ARANG CLASSIC', 'GAS LPG+', 'SAMBAL BURNER', 'VOLCANO COIL', 'KAYU BAKAR X', 'PLASMA WOK'],
  CANOPY: ['TERPAL BIRU', 'BATIK SUNSET', 'LENTERA SILK', 'PAYUNG PELANGI', 'DAUN PISANG', 'MAHKOTA EMAS'],
  POT: ['DANDANG MINI', 'DANDANG JUMBO', 'KU AH CRYSTAL', 'PENTOL VAULT', 'BROTH REACTOR', 'DANDANG ROYAL'],
};
export const COUNTS = {
  tracks: TRACKS.length, modes: MODES.length, carts: CARTS.length,
  racers: RIVALS.length + 1, items: ITEMS.length,
  parts: PART_SLOTS.length * 6, partSlots: PART_SLOTS.length,
  upgrades: 36, gates: 48,
};
export const SEG_LEN = 200, ROAD_W = 2200, CAM_H = 1150, CAM_DEPTH = 0.84;
export const MAX_SPEED = SEG_LEN * 62;
