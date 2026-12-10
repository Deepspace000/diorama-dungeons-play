// Dungeon 19, the third of area four: The Cloud Fields. The land is cloud, floating, with sky under it as well as over.
// The way runs along the clouds, over bridges of rainbow, up on whirlwinds, and down in long falls onto deep cloud.
// The lower floors lie inside a thunderstorm. The scenery is drawn by cloud4.js; the land floats by `floating` (world.js).
import { makeCastle } from '../area3/gen3.js';
import { CLOUD } from './pieces4.js';

const cycle = (list, n, from = 0) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);
const KINDS = ['puffling', 'skyray', 'spark', 'puffling', 'hailman', 'skyray', 'puffling', 'spark', 'hailman', 'skyray'];
const MINDS = { puffling: 'beetle', skyray: 'bat', spark: 'wisp', hailman: 'golem' };
const down = ['cliff', { want: -1 }], up = ['cliff', { want: 1 }], bow = 'rainbow', hop = 'cloudhop', fall = 'skyfall', wind = 'tornado', storm = 'stormcell', pool = 'glade';
// Rooms: trail (a walk along a cloud), glade (a pool of rain under a rainbow), cliff, stream, rainbow, cloudhop, skyfall, tornado, stormcell
const FLOORS = [
  // the bright fields: the first leaps, the first rainbow, the first long fall
  { legs: [['trail', hop, 'trail', bow, pool], ['trail', wind, hop, 'trail', fall], ['trail', bow, 'stream', hop, 'trail']], creatures: 18, fountain: true, rest: false, chests: 5, gather: 4, secrets: 0 },
  // up on the wind and down again
  { legs: [['trail', wind, bow, hop, fall], ['trail', pool, hop, storm, down], ['trail', wind, hop, bow, 'trail']], creatures: 22, fountain: true, rest: true, chests: 5, gather: 4, secrets: 0, mini: { kind: 'puffling', name: 'Old Nimbus', mini: 1.9 } },
  // the first thunderheads
  { legs: [['trail', hop, storm, fall, 'trail'], ['trail', bow, wind, storm, hop], ['trail', fall, pool, bow, 'trail']], creatures: 22, fountain: true, rest: true, chests: 6, gather: 4, secrets: 0, mini: { kind: 'skyray', name: 'The Night Glider', mini: 1.8 } },
  // the long way down
  { legs: [['trail', fall, hop, fall, 'trail'], ['trail', storm, bow, fall, hop], ['trail', wind, pool, fall, 'trail']], creatures: 24, fountain: true, rest: false, chests: 6, gather: 4, secrets: 0, mini: { kind: 'hailman', name: 'The Hail King', mini: 1.5 } },
  // inside the storm
  { legs: [['trail', storm, hop, wind, bow], ['trail', fall, storm, hop, up], ['trail', bow, storm, fall, 'trail']], storm: true, creatures: 24, fountain: true, rest: true, chests: 6, gather: 4, secrets: 0, mini: { kind: 'spark', name: 'Ball Lightning', mini: 1.9 } },
  // the heart of the storm
  { legs: [['trail', hop, wind, hop, fall], ['trail', bow, fall, hop, wind], ['trail', hop, bow, fall, 'trail']], storm: true, creatures: 26, fountain: true, rest: true, chests: 6, gather: 4, secrets: 0, mini: { kind: 'skyray', name: 'The Storm Rider', mini: 2 } },
  // the roc's nest, above the storm
  { legs: [['trail', wind, hop, bow], ['trail', wind, pool, 'trail']], creatures: 14, fountain: true, rest: true, chests: 4, gather: 2, secrets: 0, boss: true },
];

export default {
  dungeon: {
    id: 19, area: 4, level: 8, name: 'The Cloud Fields', dangers: ['fall', 'trap', 'wet'], goldStack: 520, walk: 70, par: 4600, clearXp: 340, power: [46, 70], pop: 9400, armour: 7, tough: 8.4, theme: 'cloud',
    sprites: ['puffling', 'skyray', 'spark', 'hailman', 'bossRoc'],
    blurb: 'A country of clouds, high in the sky. The adventurer walks along the clouds, leaps from one to the next, crosses bridges of rainbow, rides whirlwinds up, and falls a long way down onto soft cloud. The lower floors are inside a thunderstorm, with rain and lightning. The Thunder Roc waits in its nest at the end.',
    build: () => FLOORS.map((F, i) => {
      const creatures = cycle(KINDS, F.creatures, i * 3);
      if (F.mini) creatures[Math.floor(creatures.length * 0.6)] = F.mini;
      return makeCastle({
        seed: 19100 + i * 977, legs: F.legs, rooms: CLOUD, minds: MINDS, outdoor: true, openAir: true, storm: F.storm, dim: 0.5, traps: ['dart'], pit: 'water', widest: 900, tallest: 300,
        creatures, gather: F.gather, chests: F.chests, chestGold: 68 + i * 6, fountain: F.fountain, rest: F.rest, cocoon: false, secrets: F.secrets,
        boss: F.boss ? { kind: 'bossRoc', hangs: true, name: 'The Thunder Roc', gold: 2600, materials: { 'crystal shard': 16, 'lamp glass': 8 } } : null,
        glow: ['gold', 'pink', 'cyan'], gems: ['gold', 'cyan'],
      });
    }),
  },
  theme: {
    tex: 'cloud', bond: 'slabs', mix: [0.62, 0.9], pattern: () => false,
    washes: [0xffffff, 0xfff4e8, 0xf0f6ff, 0xfff0f4], ambient: 0xd8e4f8, fill: 0xffffff,
    statues: 0, dress: { pillars: 0, banners: 0, cloth: [0xff8ab8], trim: 0xffe07a, lamps: 0, lampColors: ['gold'], ledge: 'stone' },
    water: 'aqua', waterTint: 0x60c8ff,
    area4: {
      biome: 'cloud', floating: 3, far: 'none', clouds: 0, glowSet: ['gold', 'pink', 'cyan', 'violet', 'ice'],
      sky: [0x2a66d8, 0x78b8f4, 0xffe8d0], stormSky: [0x0c0e22, 0x23284a, 0x4a4868], sun: 0xfff4d0, wash: 36, gulf: 0xa0d8ff,
    },
    mist: { color: 0xffffff, opacity: 0.04 }, motes: [0xffffff, 0xffe8f0, 0xe0f0ff],
  },
  mouth: { glow: '#c8e8ff' },
};
