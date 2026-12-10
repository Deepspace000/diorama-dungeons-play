// Dungeon 20, the last of area four: The Star Reaches. Asteroids hanging in the dark, trails of stars to walk along,
// small planets to climb over, black holes that carry you up or down, and at the end a great star ship: its last two
// floors are a maze of halls inside the ship (rooms of area three, in a theme of their own, `ship`).
// Outside, the scenery is drawn by space4.js and the land floats (`floating`, world.js), as in the Cloud Fields.
import { makeCastle } from '../area3/gen3.js';
import { SPACE } from './pieces4.js';
import { PIECES } from '../area3/pieces.js';

const cycle = (list, n, from = 0) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);
const OUT = ['moonmite', 'starmoth', 'starjelly', 'voideye', 'moonmite', 'starmoth', 'starjelly', 'moonmite', 'voideye', 'starmoth'];
const IN = ['drone', 'voideye', 'drone', 'starjelly', 'moonmite', 'drone', 'voideye', 'drone', 'starjelly'];
const MINDS = { moonmite: 'beetle', starjelly: 'wasp', voideye: 'wisp', drone: 'golem', starmoth: 'bat' };
const lift = ['rocklift', { want: 1 }], sink = ['rocklift', { want: -1 }], rise = ['startrail', { want: 1 }], dip = ['startrail', { want: -1 }], level = 'startrail', rocks = 'asteroids', hole = 'blackhole', well = 'glade', UP = { want: 1 }, DOWN = { want: -1 };
// Inside the ship the rooms are area three's, with more glass and more lamps (as the Obsidian Spire does, d14.js)
const SHIP = {
  hall(L, a, y, r, o) { const m = PIECES.hall(L, a, y, r, o); if (m.w >= 7 && r() < 0.8) L.feat('window', a + Math.floor(m.w / 2) - 1, y + 1, { w: 2, h: 4, top: 'point' }); for (const i of [a + 2, a + m.w - 3]) L.feat('lamp', i, y + 3, { hang: 0.6 }); return m; },
  chasm(L, a, y, r, o) {
    const m = PIECES.chasm(L, a, y, r, o); if (!m) return m;
    const L0 = a + 4, R0 = a + m.w - 5, n = Math.max(2, Math.floor((R0 - L0) / 9));
    for (let k = 0; k < n; k++) L.feat('window', L0 + 2 + Math.round((k + 0.5) * (R0 - L0 - 4) / n) - 1, y + 2 + (k % 2) * 2, { w: 2, h: 7 + (k % 2), top: 'point' });
    for (let i = L0 + 4; i < R0 - 2; i += 8) L.feat('lamp', i, y + 13, { hang: 4.5 + r() * 2.5 });
    return m;
  },
};
const span = ['chasm', { variant: 'span' }], pillar = ['chasm', { variant: 'pillar' }], twin = ['chasm', { variant: 'double' }];
// Rooms outside: trail (a walk along an asteroid), asteroids (leaps), startrail, planet, blackhole, drift (a long fall), glade (a well of star water), cliff
const FLOORS = [
  // the first rocks: a trail of stars, a first small planet, a first black hole
  { legs: [['trail', level, 'planet', rocks, 'trail'], ['trail', hole, rise, well, rocks], ['trail', lift, 'planet', dip, 'trail']], creatures: 30, fountain: true, rest: false, chests: 5, gather: 4 },
  // through the belt
  { legs: [['trail', rocks, rise, rocks, 'drift'], ['trail', 'planet', hole, level, well], ['trail', rocks, lift, 'planet', sink, 'trail']], creatures: 34, fountain: true, rest: true, chests: 5, gather: 4, mini: { kind: 'moonmite', name: 'Old Craterback', mini: 1.5 } },
  // the planets
  { legs: [['trail', 'planet', level, 'planet', hole], ['trail', rocks, 'drift', lift, well, rise], ['trail', 'planet', rocks, 'trail']], creatures: 36, fountain: true, rest: true, chests: 6, gather: 4, mini: { kind: 'starjelly', name: 'The Drifting Queen', mini: 1.5 } },
  // black holes, one after another
  { legs: [['trail', hole, rocks, hole, level], ['trail', 'drift', 'planet', hole, rocks], ['trail', sink, well, hole, lift, 'trail']], creatures: 38, fountain: true, rest: false, chests: 6, gather: 4, mini: { kind: 'voideye', name: 'The Watcher in the Dark', mini: 1.5 } },
  // the last of the road: the ship comes into sight
  { legs: [['trail', level, lift, 'planet', rocks, 'drift'], ['trail', rise, hole, rocks, 'planet'], ['trail', well, level, 'trail']], creatures: 40, fountain: true, rest: true, chests: 6, gather: 4, shipAhead: true, mini: { kind: 'moonmite', name: 'The Gate Mite', mini: 1.6 } },
  // inside the ship: decks, shafts and a maze of halls
  { ship: true, legs: [['hall', 'arcade', span, ['longstair', DOWN], 'trapped', 'atrium'], ['hall', 'pit', 'arcade', 'cathedral', ['longstair', UP]], ['hall', 'atrium', 'trapped', twin, ['longstair', DOWN], 'arcade'], ['hall', 'fountain', 'arcade', pillar, 'trapped'], ['hall', 'arcade', 'pit', 'cathedral']], creatures: 36, fountain: true, rest: true, chests: 7, gather: 3, secrets: 5, mini: { kind: 'drone', name: 'The Quartermaster', mini: 1.5 } },
  // the bridge of the ship, where its Warden stands
  { ship: true, legs: [['hall', 'arcade', span, ['longstair', UP], 'atrium'], ['hall', 'trapped', 'arcade', twin, 'fountain'], ['hall', 'arcade', 'cathedral']], creatures: 18, fountain: true, rest: true, chests: 4, gather: 2, secrets: 3, boss: true },
];

export default {
  dungeon: {
    id: 20, area: 4, level: 9, name: 'The Star Reaches', dangers: ['fall', 'trap', 'dark'], goldStack: 580, walk: 70, par: 4600, clearXp: 380, power: [52, 78], pop: 10600, armour: 8, tough: 8.8, theme: 'space',
    sprites: ['moonmite', 'starjelly', 'voideye', 'starmoth', 'drone', 'bossWarden'],
    blurb: 'The far reaches of space, among the stars. The adventurer walks along asteroids and leaps between them, crosses trails of stars, climbs over small planets, and steps into black holes that carry them up or down. At the end is a great star ship, and the last two floors are a maze of halls inside it. The Warden of the ship waits on its bridge.',
    build: () => FLOORS.map((F, i) => {
      const creatures = cycle(F.ship ? IN : OUT, F.creatures, i * 3);
      if (F.mini) creatures[Math.floor(creatures.length * 0.6)] = F.mini;
      const shared = { seed: 20100 + i * 977, legs: F.legs, minds: MINDS, creatures, gather: F.gather, chests: F.chests, chestGold: 76 + i * 6, fountain: F.fountain, rest: F.rest, cocoon: false,
        boss: F.boss ? { kind: 'bossWarden', name: 'The Warden of the Ship', gold: 3000, materials: { 'crystal shard': 18, 'lamp glass': 9 } } : null };
      return F.ship
        ? makeCastle({ ...shared, rooms: SHIP, theme: 'ship', traps: ['spikes', 'dart', 'blade', 'flame'], pit: 'spikes', widest: 300, tallest: 200, secrets: F.secrets + 2, lamps: 60, glow: ['amber', 'cyan', 'amber', 'violet'], gems: ['cyan', 'violet'] })
        : makeCastle({ ...shared, rooms: SPACE, outdoor: true, openAir: true, dim: 0.8, shipAhead: F.shipAhead, traps: ['dart'], pit: 'water', widest: 900, tallest: 300, secrets: 3, glow: ['cyan', 'violet', 'pink'], gems: ['cyan', 'violet'] });
    }),
  },
  // dark violet rock under the stars
  theme: {
    tex: 'star', bond: 'slabs', mix: [0.62, 0.92], pattern: (x, y) => (x * 7 + y * 3) % 61 === 0,
    washes: [0xe8e4ff, 0xd0e0ff, 0xf0e8ff, 0xd8d0ff], ambient: 0x9890c8, fill: 0xe8e4ff,
    statues: 0, dress: { pillars: 0, banners: 0, cloth: [0x8a50d0], trim: 0xc0b0ff, lamps: 0, lampColors: ['cyan'], ledge: 'stone' },
    water: 'aqua', waterTint: 0x70e0ff,
    area4: {
      biome: 'space', floating: 3, bob: 0.3, far: 'none', clouds: 0, glowSet: ['cyan', 'violet', 'pink', 'ice', 'gold'],
      sky: [0x02010a, 0x070418, 0x120a2c], sun: 0xe8e4ff, wash: 30, gulf: 0x8a70ff,
    },
    mist: { color: 0xa890ff, opacity: 0.03 }, motes: [0xffffff, 0xc0d8ff, 0xffd8f0],
  },
  // inside the star ship: plates of steel, lights of cyan and violet, glass that looks out on the dark
  themes: {
    ship: {
      tex: 'hull', bond: 'slabs', mix: [0.86, 0.97], pattern: (x, y) => (x * 5 + y * 3) % 41 === 0,
      washes: [0xfff0d8, 0xd0f0ff, 0xffe8c8, 0xb8c8ff], ambient: 0x3c4a64, fill: 0xe4f0ff,
      statues: 0, dress: { pillars: 0, banners: 0, cloth: [0x2a6a9a, 0x5a3a9a], trim: 0x80e8ff, lamps: 0, lampColors: ['cyan'], ledge: 'stone' },
      area3: { glass: [0x40d8ff, 0x8a60ff, 0x20a0e0, 0xb090ff, 0x60ffe0], candle: 0xffc070, water: 0x40c8ff, gulf: 0x6a50ff },
      mist: { color: 0x80c8ff, opacity: 0.05 }, motes: [0xa0e8ff, 0xc0a8ff, 0xffffff],
      beams: { count: 2, color: 0xffe8c0, power: 12, always: true },
    },
  },
  mouth: { glow: '#b8a0ff' },
};
