// Every dungeon the game knows. Each has a level (how strong an adventurer it is meant for),
// a rough length, and a recipe for its floors. Layouts are fixed: the recipes never change, so
// a dungeon is the same every time it is entered.
import { level1 } from './level1.js';
import { makeFloor } from './sim/gen.js';
import { makeRooms } from './sim/rooms.js';
import { DUNGEONS3 } from './area3/index.js';
import { DUNGEONS4 } from './area4/index.js';

// A dungeon of several floors: ordinary floors ending in a ladder down, then the boss's floor.
function floors(seed, count, shape, boss) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const lastOne = i === count - 1, s = shape(i, lastOne);
    list.push(makeFloor({ seed: seed + i * 977, boss: lastOne ? boss : null, ...s }));
  }
  return list;
}
// The same for the dungeons of the Painted Hills, whose floors are strings of rooms.
function roomFloors(seed, count, shape, boss) {
  return Array.from({ length: count }, (_, i) => makeRooms({ seed: seed + i * 977, flip: i % 2 === 1, boss: i === count - 1 ? boss : null, ...shape(i, i === count - 1) }));
}
const cycle = (list, n, from = 0) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);

// armour: the tier of armour the boss calls for (1 plain to 5 citrine; see armourOf in src/sim/gear.js)
// pop: how many monsters live there: about ten trips' worth. Each kill lowers it; at none the dungeon is settled.
// power: [least, comfortable]. Below the first number an adventurer will almost surely be carried
// home; at the second they should get through. tough: how much hardier the creatures here are
// than the plain kind. Both are set from tools/calibrate.mjs, not by guesswork.
// walk: seconds on the trail between the dungeon's mouth and the gold pot in town
// dangers: what hurts there besides teeth and claws, for choosing cloaks and boots (HARM_NAMES in src/sim/gear.js)
// area: 1 is the island the town stands on, 2 the Painted Hills, over the bridge at the end of the road
export const AREAS = { 1: 'Around the town', 2: 'The Painted Hills', 3: 'The High Crags', 4: 'The Far Wilds' };
export const DUNGEONS = {
  1: {
    id: 1, level: 1, name: 'Glowcap Hollow', walk: 29, par: 75, clearXp: 0, power: [5, 7], pop: 200, armour: 1, tough: 1.9, theme: 'glowcap',
    blurb: 'A cave mouth that breathes cool, damp air. Pale lights drift somewhere inside.',
    build: level1,
  },
  // Long, low and level: a tunnel worn smooth by shells. In from the right, and from the middle.
  2: {
    id: 2, level: 1, name: 'Mossback Burrow', walk: 26, par: 125, clearXp: 3, power: [6, 8], pop: 720, armour: 1, tough: 1.75, theme: 'burrow',
    blurb: 'A low tunnel scraped smooth by something with a hard shell. The moss is worn in tracks.',
    build: () => floors(2100, 2, (i, last) => ({
      shape: 'zigzag', bands: 1, length: last ? 46 : 50, entry: last ? 0 : 0.42, flip: !last ? false : true, roof: 0,
      creatures: last ? ['slime', 'beetle', 'slime', 'beetle'] : ['slime', 'beetle', 'bat', 'slime', 'beetle'],
      gather: 1, chests: last ? 0 : 1, fountain: last, secret: !last, glow: ['amber', 'teal', 'gold'], gems: ['amber', 'gold'],
    }), { kind: 'bossBeetle', name: 'Old Ironshell', gold: 80, materials: { glowcap: 2, 'beetle shell': 2 } }),
  },
  // Straight down: one long ladder with ledges off to either side.
  3: {
    id: 3, level: 1, name: 'Dusk Depths', walk: 32, par: 300, clearXp: 6, power: [7, 9], pop: 1160, armour: 2, tough: 2.0, theme: 'gallery',
    blurb: 'Tall, narrow halls. The roof is too dark to see, and it rustles.',
    build: () => floors(3100, 4, (i, last) => ({
      shape: 'shaft', ledges: last ? 4 : 6 + (i % 2), reach: 8 + (i % 2), gap: 5, flip: i % 2 === 1,
      creatures: cycle(['bat', 'slime', 'bat', 'spider', 'beetle', 'bat'], last ? 4 : 5 + (i % 2), i * 2),
      gather: 1 + (i % 2), chests: 1, fountain: i === 1 || last, rest: i === 2, cocoon: i === 1, secret: i === 2, glow: ['violet', 'ice', 'cyan'], gems: ['ice', 'violet'],
    }), { kind: 'bossBat', hangs: true, name: 'The Dusk Mother', gold: 150, materials: { 'crystal shard': 3, 'bat wing': 2 } }),
  },
  // Round and round: loops with a room at the heart, hung with web, and now and then a funnel.
  4: {
    id: 4, level: 1, name: "Spinner's Deep", walk: 36, par: 600, clearXp: 12, power: [8, 10], pop: 2200, armour: 2, tough: 1.9, theme: 'web',
    blurb: 'Threads across the entrance, thick as rope. Deep inside, something plucks them.',
    build: () => floors(4100, 8, (i, last) => ({
      ...(i % 3 === 2 && !last ? { shape: 'zigzag', lengths: i === 2 ? [28, 20, 12] : [12, 20, 28], entry: i === 2 ? 0 : 0.5 } : { shape: 'ring' }), flip: i % 2 === 1,
      creatures: cycle(['spider', 'slime', 'beetle', 'spider', 'bat', 'sporeling', 'spider'], last ? 4 : 5 + (i % 3 === 0 ? 1 : 0), i * 3),
      gather: 1 + (i % 2), chests: 1, webs: 2 + (i % 3), fountain: i % 3 === 1 || last, rest: i % 3 === 2, cocoon: i === 2 || i === 4, secret: i === 3, glow: ['pink', 'magenta', 'violet'], gems: ['magenta', 'pink'],
    }), { kind: 'bossSpider', hangs: true, name: 'The Broodweaver', gold: 260, materials: { 'crystal shard': 4, 'spider silk': 3 } }),
  },
  // Always downhill: long stairs and sheer drops, first one way and then the other, with the odd shaft and hall between.
  5: {
    id: 5, dangers: ['spores'], level: 1, name: 'Sporefall', walk: 40, par: 900, clearXp: 20, power: [8, 11], pop: 3800, armour: 2, tough: 2.45, theme: 'spore',
    blurb: 'A crack in the hillside, breathing out slow green dust. It goes down a very long way.',
    build: () => floors(5100, 12, (i, last) => ({
      ...(i % 4 === 2 ? { shape: 'zigzag', lengths: [36, 28], entry: 0.5 } : i % 4 === 3 && !last ? { shape: 'shaft', ledges: 6, reach: 9 } : { shape: 'stair', length: last ? 52 : 48 + (i % 3) * 4, fall: 8 + (i % 3) * 2, drops: i % 2 ? 0.45 : 0.15 }), flip: i % 2 === 1,
      creatures: cycle(['sporeling', 'slime', 'bat', 'sporeling', 'beetle', 'spider', 'sporeling', 'bat'], last ? 4 : 6 + (i % 3 === 1 ? 1 : 0), i * 3),
      gather: 1 + (i % 2), chests: 1, fountain: i % 3 === 1 || last, rest: i % 3 === 2 || i === 6, cocoon: i === 3 || i === 8, secret: i === 2 || i === 7, glow: ['lime', 'teal', 'gold'], gems: ['lime', 'teal'],
    }), { kind: 'bossSpore', name: 'The Bloom', gold: 380, materials: { glowcap: 6, 'spore cap': 3 } }),
  },

  // ───────── the Painted Hills ─────────
  // Each is cut from stone of its own colour, in bricks of its own size, with lamps in colours
  // close to the stone and one from across the colour wheel.
  // Rose and blush, lit with mint. Cellars under cellars, wasps in the roof.
  6: {
    id: 6, area: 2, dangers: ['trap', 'sting'], goldStack: 60, level: 2, name: 'Rosestone Cellars', walk: 58, par: 330, clearXp: 14, power: [9, 12], pop: 960, armour: 3, tough: 2.2, theme: 'rose',
    blurb: 'Old wine cellars cut in pink stone. The barrels are gone. Wasps have moved in, and somebody left spikes in the floor.',
    build: () => roomFloors(6100, 3, (i, last) => ({
      storeys: last ? [30, 18] : [40, 36], rooms: { hall: 2, cellar: 4, balcony: 2, pit: 3, stairs: 2, trapped: 3, climb: 2, platforms: 3, stones: 1 }, traps: ['spikes', 'spikes', 'dart'], pit: 'spikes',
      creatures: last ? ['wasp', 'beetle', 'wasp', 'slime'] : cycle(['wasp', 'slime', 'wasp', 'beetle', 'mimic', 'wasp', 'bat'], 6 + i, i * 3),
      gather: 2, chests: 2, chestGold: 16, fountain: i > 0, rest: i === 1, cocoon: i === 0, secrets: 2, glow: ['rose', 'blush', 'mint'], gems: ['rose', 'mint'],
    }), { kind: 'bossWasp', hangs: true, name: 'The Rose Queen', gold: 240, materials: { 'crystal shard': 3, 'wasp wing': 3 } }),
  },
  // Peach and apricot, lit with sky blue. Up ledges and down drops, frogs on the landings.
  7: {
    id: 7, area: 2, dangers: ['trap', 'fall', 'sting'], goldStack: 70, level: 2, name: 'Peachstone Steps', walk: 55, par: 480, clearXp: 20, power: [10, 13], pop: 1200, armour: 3, tough: 2.3, theme: 'peach',
    blurb: 'Huge peach-coloured blocks, stacked like steps for a giant. There is a lot of climbing, and more jumping.',
    build: () => roomFloors(7100, 4, (i, last) => ({
      storeys: last ? [26, 16] : [28, 26, 26], rooms: { climb: 4, drop: 3, stairs: 1, platforms: 3, stones: 2, hall: 1, trapped: 2, balcony: 1 }, traps: ['rock', 'rock', 'spikes'], pit: 'spikes',
      creatures: last ? ['frog', 'frog', 'bat', 'frog'] : cycle(['frog', 'bat', 'frog', 'slime', 'mimic', 'frog', 'spider'], 6 + (i % 2), i * 3),
      gather: 2, chests: 2, chestGold: 18, fountain: i % 2 === 1 || last, rest: i === 2, cocoon: i === 1, secrets: 2, glow: ['peach', 'coral', 'sky'], gems: ['sky', 'peach'],
    }), { kind: 'bossFrog', name: 'Old Gulper', gold: 320, materials: { glowcap: 5, 'frog skin': 3 } }),
  },
  // Turquoise and sea green, lit with coral. Water under everything, crabs, long jumps.
  8: {
    id: 8, area: 2, dangers: ['trap', 'sting'], goldStack: 85, level: 2, name: 'Turquoise Cistern', walk: 72, par: 660, clearXp: 28, power: [11, 14], pop: 1720, armour: 3, tough: 2.5, theme: 'cistern',
    blurb: 'Deep water tanks lined with narrow turquoise tiles. The walkways are broken, so the way across is by platform.',
    build: () => roomFloors(8100, 5, (i, last) => ({
      storeys: last ? [34, 16] : [46, 42], rooms: { platforms: 5, stones: 3, bridge: 3, pit: 2, hall: 2, cellar: 1, balcony: 2, trapped: 2 }, traps: ['dart', 'blade', 'spikes'], pit: 'water',
      creatures: last ? ['crab', 'frog', 'crab', 'wasp'] : cycle(['crab', 'frog', 'crab', 'bat', 'mimic', 'crab', 'slime', 'wasp'], 7 + (i % 2), i * 3),
      gather: 2, chests: 2, chestGold: 20, fountain: i % 2 === 1 || last, rest: i === 2, cocoon: i === 3, secrets: 3, glow: ['aqua', 'teal', 'coral'], gems: ['aqua', 'coral'],
    }), { kind: 'bossCrab', name: 'The Cistern King', gold: 420, materials: { 'crystal shard': 5, 'crab claw': 3 } }),
  },
  // Burnt orange and amber, lit with deep blue. Fire from the floor, lizards that spit it.
  9: {
    id: 9, area: 2, dangers: ['fire', 'trap'], goldStack: 105, level: 3, name: 'Orange Kilns', walk: 72, par: 840, clearXp: 38, power: [12, 15], pop: 1880, armour: 4, tough: 2.75, theme: 'kiln',
    blurb: 'Brick kilns built in long rows, and still hot. Flames come up through the floor every few seconds.',
    build: () => roomFloors(9100, 6, (i, last) => ({
      storeys: last ? [28, 16] : [36, 34, 28], rooms: { trapped: 5, pit: 3, tunnel: 2, hall: 2, stones: 2, stairs: 1, cellar: 2, climb: 2, platforms: 4, drop: 1 }, traps: ['flame', 'flame', 'rock', 'dart'], pit: 'embers',
      creatures: last ? ['salamander', 'beetle', 'salamander', 'mimic'] : cycle(['salamander', 'beetle', 'salamander', 'wasp', 'mimic', 'salamander', 'spider', 'crab'], 8 + (i % 2), i * 3),
      gather: 2, chests: 2 + (i % 2), chestGold: 22, fountain: i % 2 === 1 || last, rest: i % 3 === 2, cocoon: i === 2, secrets: 3, glow: ['orange', 'amber', 'cobalt'], gems: ['orange', 'cobalt'],
    }), { kind: 'bossSalamander', name: 'The Kilnmother', gold: 520, materials: { 'crystal shard': 5, 'fire scale': 3 } }),
  },
  // Lilac and plum, lit with lemon. Swinging blades, high galleries, lights that are not lamps.
  10: {
    id: 10, area: 2, dangers: ['trap', 'cold'], goldStack: 135, level: 3, name: 'Lilac Vaults', walk: 66, par: 1080, clearXp: 50, power: [13, 17], pop: 2240, armour: 4, tough: 2.95, theme: 'lilac',
    blurb: 'Tall vaults of lilac stone with galleries along the top. Some of the lamps are not lamps. Plenty of the walls are false.',
    build: () => roomFloors(10100, 7, (i, last) => ({
      storeys: last ? [34, 18] : [42, 40], rooms: { balcony: 5, bridge: 2, trapped: 4, pit: 2, cellar: 2, platforms: 2, climb: 1, stairs: 1, hall: 1 }, traps: ['blade', 'blade', 'dart', 'spikes'], pit: 'spikes',
      creatures: last ? ['wisp', 'mimic', 'wisp', 'spider'] : cycle(['wisp', 'spider', 'wisp', 'mimic', 'bat', 'wisp', 'sporeling', 'salamander'], 8 + (i % 2), i * 3),
      gather: 2, chests: 3, chestGold: 24, fountain: i % 2 === 1 || last, rest: i % 3 === 2, cocoon: i === 1 || i === 4, secrets: 4, glow: ['lilac', 'plum', 'lemon'], gems: ['lemon', 'lilac'],
    }), { kind: 'bossWisp', hangs: true, name: 'The Pale Lamp', gold: 640, materials: { 'crystal shard': 6, 'lamp glass': 3 } }),
  },
  // Citrine yellow and moss green, lit with violet. Everything at once, and walls that get up and walk.
  11: {
    id: 11, area: 2, dangers: ['trap', 'fire', 'cold'], goldStack: 190, level: 3, name: 'Citrine Keep', walk: 67, par: 1500, clearXp: 75, power: [14, 18], pop: 3040, armour: 4, tough: 3.2, theme: 'citrine',
    blurb: 'A buried keep of yellow stone, with every trap still working. Some of the walls stand up when you walk past.',
    build: () => roomFloors(11100, 9, (i, last) => ({
      storeys: last ? [34, 22] : i % 3 === 2 ? [28, 26, 26, 24] : [46, 42, 30].slice(0, 2 + (i % 2)), rooms: { trapped: 4, platforms: 3, climb: 2, drop: 2, balcony: 2, cellar: 2, pit: 2, stones: 2, bridge: 1, stairs: 1, hall: 1 }, traps: ['spikes', 'dart', 'rock', 'flame', 'blade'], pit: i % 2 ? 'embers' : 'spikes',
      creatures: last ? ['golem', 'wisp', 'golem', 'crab'] : cycle(['golem', 'wasp', 'mimic', 'golem', 'frog', 'salamander', 'golem', 'wisp', 'crab'], 8 + (i % 3), i * 3),
      gather: 2 + (i % 2), chests: 3, chestGold: 26, fountain: i % 2 === 1 || last, rest: i % 3 === 2, cocoon: i === 3 || i === 6, secrets: 3, glow: ['citron', 'lime', 'violet'], gems: ['violet', 'citron'],
    }), { kind: 'bossGolem', name: 'The Keep Warden', gold: 900, materials: { 'crystal shard': 8, 'golem brick': 4 } }),
  },
};

// ───────── the High Crags: area three. Each dungeon lives in its own module under src/area3/ (see src/area3/README.md) ─────────
Object.assign(DUNGEONS, DUNGEONS3);
// ───────── the Far Wilds: area four, outdoors. Modules under src/area4/ ─────────
Object.assign(DUNGEONS, DUNGEONS4);

const built = new Map();
// The whole dungeon: its details plus its floors. Built once and kept, since it never changes.
export function getLevel(id) {
  if (!built.has(id)) { const d = DUNGEONS[id]; built.set(id, { ...d, floors: d.build() }); }
  return built.get(id);
}

// A feel for a dungeon's size, as an adventurer would put it at the entrance.
// The real time is only learned by finishing it.
export function sizeFeel(parSeconds) {
  if (parSeconds < 100) return 'It looks quaint. A minute or two of work.';
  if (parSeconds < 240) return 'It looks small. A few minutes, no more.';
  if (parSeconds < 480) return 'It looks a fair size. Not a quick job.';
  if (parSeconds < 780) return 'It looks quite large. This could take a good while.';
  if (parSeconds < 5400) return 'It feels deep. Do not expect them back soon.';
  if (parSeconds < 6 * 3600) return 'It looks very large and could take several hours.';
  return 'Wow, it feels vast. This might take a long while.';
}
