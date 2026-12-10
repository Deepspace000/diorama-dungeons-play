// Dungeon 14, area three: The Obsidian Spire. Black volcanic glass and gold: polished obsidian veined with gold, gold-leaf trim,
// amber and violet glass lanterns and windows. A great tower standing in a chasm, climbed from the bottom by long stairs.
// Notes for later: src/area3/d14.md. Pattern: d12.js and README.md.
import { makeCastle } from './gen3.js';
import { PIECES } from './pieces.js';

const cycle = (list, n, from = 0) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);
// This dungeon's own versions of two rooms: the plain ones, with more light. A gulf has tall windows of amber and violet glass set in
// the far wall, and gold lanterns hung on long chains over the bridges; a hall has a lancet window.
const ROOMS = {
  chasm(L, a, y, r, o) {
    const m = PIECES.chasm(L, a, y, r, o); if (!m) return m;
    const L0 = a + 4, R0 = a + m.w - 5, n = Math.max(2, Math.floor((R0 - L0) / 9));
    for (let k = 0; k < n; k++) L.feat('window', L0 + 2 + Math.round((k + 0.5) * (R0 - L0 - 4) / n) - 1, y + 2 + (k % 2) * 2, { w: 2, h: 7 + (k % 2), top: 'point' });
    for (let i = L0 + 4; i < R0 - 2; i += 8) L.feat('lamp', i, y + 13, { hang: 4.5 + r() * 2.5 });
    return m;
  },
  hall(L, a, y, r, o) {
    const m = PIECES.hall(L, a, y, r, o);
    if (m.w >= 7 && r() < 0.65) L.feat('window', a + Math.floor(m.w / 2) - 1, y + 1, { w: 2, h: 4, top: 'point' });
    for (const i of [a + 2, a + m.w - 3]) L.feat('lamp', i, y + 3, { hang: 0.6 });
    return m;
  },
};
// the green and blue washes that the bog and the tower throw over their walls do not suit black glass: drop them, keep the rest of those rooms
const plain = (name) => (L, a, y, r, o) => { const m = PIECES[name](L, a, y, r, o); if (m) L.feats = L.feats.filter((f) => f.kind !== 'swampwood' && f.kind !== 'tower'); return m; };
ROOMS.swamp = plain('swamp');
ROOMS.spire = (L, a, y, r, o) => {                                   // tall windows of glass behind the stair, one to each flight, so the tower glows from outside to top
  const m = plain('spire')(L, a, y, r, o); if (!m) return m;
  for (let h = y + 2; h < m.y - 2; h += 9) L.feat('window', a + Math.floor(m.w / 2) - 1, h, { w: 2, h: 5, top: 'point' });
  return m;
};
ROOMS.battlements = (L, a, y, r, o) => {                             // gold lanterns along the walls
  const m = PIECES.battlements(L, a, y, r, o); if (!m) return m;
  for (let i = a + 3; i < a + m.w - 3; i += 8) L.feat('lamp', i, y + 8, { hang: 1.2 });
  return m;
};
const UP = { want: 1 }, DOWN = { want: -1 };
// Rooms: hall, arcade, longstair, chasm, spire, battlements, atrium, cathedral, fountain, gaudi, swamp, labyrinth, trapped, pit
const FLOORS = [
  // 1. the foot of the spire: a first great ravine, a fountain court, the first long climb, an atrium on the way back
  { legs: [['hall', 'arcade', ['chasm', { variant: 'span' }], 'fountain', ['longstair', UP], 'battlements'], ['hall', 'arcade', 'atrium', ['longstair', DOWN], 'trapped']], creatures: 14, fountain: true, rest: false, chests: 4, gather: 2, secrets: 3 },
  // 2. the amber nave, a pillar in the chasm, bridges at two heights
  { legs: [['hall', 'cathedral', 'arcade', ['chasm', { variant: 'pillar' }], ['longstair', UP], 'trapped'], ['hall', ['chasm', { variant: 'double' }], 'arcade', 'atrium', ['longstair', DOWN]]], creatures: 15, fountain: false, rest: true, chests: 4, gather: 2, secrets: 3 },
  // 3. below the glass: the black bog and the lantern caves, then up
  { legs: [['hall', 'swamp', 'arcade', ['longstair', DOWN], 'gaudi', 'trapped'], ['hall', 'arcade', ['chasm', { variant: 'span' }], 'labyrinth', ['longstair', UP]], ['hall', 'fountain', 'battlements', ['longstair', DOWN]]], creatures: 16, fountain: true, rest: false, chests: 5, gather: 2, secrets: 4 },
  // 4. the bridges: three ravines, each crossed at its own height
  { legs: [['hall', ['chasm', { variant: 'double' }], ['chasm', { variant: 'pillar' }], 'atrium'], ['hall', 'trapped', ['chasm', { variant: 'span' }], 'atrium', ['longstair', DOWN]], ['hall', 'pit', 'cathedral']], creatures: 16, fountain: false, rest: true, chests: 5, gather: 2, secrets: 4 },
  // 5. the great climb: up the spire, along the battlements, and down the far side
  { legs: [['hall', 'arcade', ['chasm', { variant: 'pillar' }], 'spire', 'battlements', ['longstair', DOWN]], ['hall', 'atrium', ['chasm', { variant: 'double' }], 'battlements', ['longstair', DOWN]]], creatures: 15, fountain: true, rest: false, chests: 4, gather: 2, secrets: 3 },
  // 6. the crown: the last ravine, the last climb, and the gargoyle's hall at the top
  { legs: [['hall', 'arcade', ['chasm', { variant: 'span' }], 'fountain', ['longstair', DOWN]], ['hall', 'trapped', 'spire', 'battlements', 'cathedral']], creatures: 9, fountain: true, rest: false, chests: 3, gather: 2, secrets: 2, boss: true },
];

export default {
  dungeon: {
    id: 14, area: 3, level: 5, name: 'The Obsidian Spire', dangers: ['trap', 'fall', 'fire'], goldStack: 320, walk: 70, par: 2400, clearXp: 130, power: [24, 35], pop: 4800, armour: 5, tough: 5.4, theme: 'obsidian',
    blurb: 'A tower of black glass standing in a deep chasm, veined with gold. Long rope bridges cross the gulf at many heights, and stairs wind up inside the tower to its battlements.',
    build: () => FLOORS.map((F, i) => makeCastle({
      seed: 14100 + i * 983, legs: F.legs, traps: ['spikes', 'dart', 'blade', 'rock', 'flame'], pit: i % 2 ? 'embers' : 'spikes',
      creatures: F.boss ? cycle(['golem', 'salamander', 'wisp', 'mimic', 'bat'], F.creatures, i) : cycle(['golem', 'salamander', 'bat', 'wisp', 'mimic', 'golem', 'spider', 'salamander', 'wisp', 'wasp'], F.creatures, i * 3),
      gather: F.gather, chests: F.chests, chestGold: 48 + i * 5, fountain: F.fountain, rest: F.rest, cocoon: i === 1 || i === 3, secrets: F.secrets + 2,
      boss: F.boss ? { kind: 'bossGargoyle', name: 'The Obsidian Gargoyle', gold: 1700, materials: { 'crystal shard': 12, 'lamp glass': 6 } } : null,
      rooms: ROOMS, lamps: 44, glow: ['lemon', 'violet', 'amber'], gems: ['violet', 'amber'],
    })),
  },
  // black glass in tall upright blocks; panes of amber and violet (with a little rose and green); gold candlelight
  theme: {
    tex: 'obsidian', bond: 'upright', mix: [0.88, 0.97], pattern: (x, y) => (x * 3 + y * 5) % 37 === 0,
    washes: [0xffc060, 0xb080ff, 0xffd890, 0x9a70f0], ambient: 0xc0a888, fill: 0xfff4dc,
    statues: 3, dress: { pillars: 0, banners: 5, cloth: [0x5a2a8a, 0xb07818, 0x3a2a6a], trim: 0xffd060, lamps: 0, lampColors: ['lemon'], ledge: 'stone' },
    area3: { glass: [0xffa820, 0x9a50f0, 0xffc860, 0xc070ff, 0xff8a18], candle: 0xffb850, water: 0x40d8c0, gulf: 0xffa030 },
    mist: { color: 0xb8a0e8, opacity: 0.06 }, motes: [0xffd070, 0xc090ff, 0xffe8a0, 0xffa030],
    beams: { count: 2, color: 0xffe0a0, power: 13, always: true },
  },
  mouth: { stone: [0.9, 0.85, 1.0], glass: 0xffa820, glow: '#ffc050', ground: '#a898c0', leaf: ['#7a6aa0', '#a090c8'], other: '#c070ff' },
};
