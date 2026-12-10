// Dungeon 16, the last of area three: The Garnet Citadel. A fortress of red granite buried under the crags: wall walks, towers,
// the widest ravines in the game with rope bridges at three heights, a great hall under a ruby rose window, a flooded
// undercroft, a little Gaudi cave and, at the bottom, the throne hall of the Garnet King. See d16.md.
import { makeCastle } from './gen3.js';
import { HEAD, PIECES, pick, stand, bridge } from './pieces.js';

const cycle = (list, n, from = 0) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);

// ── dressing: every ordinary room is called as it is (so its dice are unchanged) and then given this dungeon's furnishings:
// ruby banners, braziers and slits of cold moonlight ──
const banner = (L, i, top, drop) => L.feat('rubybanner', i, top, { drop });
const dressed = (name, fn) => (L, a, y, r, o) => { const m = PIECES[name](L, a, y, r, o); fn(L, a, y, m.w, o); return m; };
const DRESS = {
  hall: (L, a, y, w) => { banner(L, a + 2, y + 3, 2.4); L.feat('brazier', a + w - 2, y, {}); },
  arcade: (L, a, y, w) => { for (let i = a + 6; i < a + w - 4; i += 8) L.feat('brazier', i, y, {}); for (let i = a + 10; i < a + w - 4; i += 8) L.feat('moonslit', i, y + 1, { tall: 3 }); },
  fountain: (L, a, y, w) => { banner(L, a + 4, y + 10, 6); banner(L, a + 20, y + 10, 6); L.feat('brazier', a + 2, y, {}); L.feat('brazier', a + w - 3, y, {}); L.feat('moonslit', a + 8, y + 4, { tall: 4 }); L.feat('moonslit', a + 16, y + 4, { tall: 4 }); },
  atrium: (L, a, y) => { for (const i of [6, 14, 24]) banner(L, a + i, y + 21, 9); for (const i of [3, 12, 22, 31]) L.feat('brazier', a + i, y, {}); L.feat('moonslit', a + 10, y + 12, { tall: 5 }); L.feat('moonslit', a + 28, y + 15, { tall: 5 }); },
  cathedral: (L, a, y, w) => { for (let i = a + 8; i < a + w - 12; i += 12) banner(L, i, y + 19, 10); for (let i = a + 4; i < a + w - 12; i += 6) L.feat('brazier', i, y, {}); },
  battlements: (L, a, y, w) => { for (let i = a + 5; i < a + w - 4; i += 9) L.feat('moonslit', i, y + 2, { tall: 4 }); for (let i = a + 9; i < a + w - 4; i += 9) L.feat('brazier', i, y, {}); },
  chasm: (L, a, y, w) => { L.feat('brazier', a + 2, y, {}); L.feat('brazier', a + w - 3, y, {}); },
  spire: (L, a, y) => { L.feat('brazier', a + 2, y, {}); },
  longstair: (L, a, y) => { L.feat('brazier', a + 1, y, {}); },
};

// ── two rooms of this dungeon's own ──
const ROOMS = {
  ...Object.fromEntries(Object.entries(DRESS).map(([k, f]) => [k, dressed(k, f)])),
  // the grand ravine: far wider and deeper than the others, with three rope bridges, one above the other, and ladders up the walls between them
  grandchasm(L, a, y, r, o) {
    const w = pick(r, 64, 72), D = 40, top = 14, L0 = a + 4, R0 = a + w - 5, mid = y - 13, low = y - 26;
    L.air(a, a + w - 1, y, y + top);
    const left = ragged(r, D, 0, 4), right = ragged(r, D, 0, 4);
    for (let k = 0; k < D; k++) {
      const yy = y - D + k, flat = k >= D - 2 || (yy >= mid && yy <= mid + 3) || (yy >= low && yy <= low + 3) || (yy >= y - 3 && yy < y);
      L.air(L0 + (flat ? 0 : left[k]), R0 - (flat ? 0 : right[k]), yy, yy);
    }
    L.trap({ kind: o.pit, i: L0 + 3, to: R0 - 3, y: y - D });
    L.carve(R0, R0, y - D, y); L.ladder(R0, y - D, y);
    L.feat('gulf', L0, y - D, { i1: R0, top: y, depth: D });
    for (const h of [mid, low]) { L.air(a, a + 3, h, h + 3); L.air(a + w - 4, a + w - 1, h, h + 3); }
    L.carve(a + 1, a + 1, low, y - 1); L.ladder(a + 1, low, y);
    L.carve(a + w - 2, a + w - 2, low, y - 1); L.ladder(a + w - 2, low, y);
    const hs = [bridge(L, L0, R0 - 1, y, y, pick(r, 4, 6)), bridge(L, L0, R0 - 1, mid, mid, pick(r, 3, 4), { low: true }), bridge(L, L0, R0 - 1, low, low, 2, { low: true })];
    hs.forEach((row, n) => { for (let k = 7; k < row.length - 5; k += 9) L.feat('brazier', L0 + k, row[k], {}); void n; });       // a brazier every few planks, so the bridges can be seen
    // great windows of ruby and gold set into the far wall of the ravine, one row between each pair of bridges, and long banners down the sides
    for (const [h0, h, n0] of [[mid + 2, 9, 0], [low + 2, 9, 1], [y - D + 5, 12, 2]]) for (let k = 5 + n0 * 7; k + 3 < R0 - L0 - 4; k += 14) L.feat('window', L0 + k, h0, { w: 3, h, top: 'point' });
    for (let k = 12; k + 2 < R0 - L0 - 4; k += 14) L.feat('moonslit', L0 + k, y - D + 4, { tall: 9 });       // cold light deep in the gulf
    banner(L, L0 + 1, y + top - 1, 24); banner(L, R0 - 2, y + top - 1, 24);
    L.place(a + 2, low, 4, true); L.place(a + w - 3, low, 4, true); L.place(a + 2, mid, 4, true); L.place(a + w - 3, mid, 4, true);
    L.place(a + 1, y, 6); L.place(a + w - 3, y, 6);
    for (const h of [y, mid, low]) { L.feat('brazier', a + 2, h, {}); L.feat('brazier', a + w - 3, h, {}); }
    L.feat('moonslit', a + 3, y + 5, { tall: 5 }); L.feat('moonslit', a + w - 4, y + 5, { tall: 5 });
    L.feat('mist', L0 + 2, y - D + 1, { i1: R0 - 2 });
    return { w, y };
  },
  // the throne hall: the final arena. A very tall hall of columns and ruby windows, a rose window over the dais, steps up to the throne.
  arena(L, a, y) {
    const w = 52, high = 30;
    L.air(a, a + w - 1, y, y + high - 1);
    for (let k = 0; k < 4; k++) stand(L, a + 16 + k, y + 0.5 * (k + 1), 2);
    for (let i = a + 20; i < a + w; i++) stand(L, i, y + 2, 3);
    for (const i of [4, 10, 16, 22, 28]) L.feat('column', a + i, y, { top: y + high - 2, big: 1 });
    for (const i of [7, 13, 19]) L.feat('window', a + i, y + 7, { w: 2, h: 14, top: 'point' });
    L.feat('rose', a + 32, y + 11, { r: 9 });
    for (const i of [6, 15, 24, 33]) L.feat('chandelier', a + i, y + high - 1, { drop: 4 });
    L.feat('altar', a + 32, y + 2, {});
    for (const i of [5, 11, 17, 43, 49]) banner(L, a + i, y + high - 2, 10);
    for (const i of [2, 8, 14, 20, 26, 40, 48]) L.feat('brazier', a + i, i >= 20 ? y + 2 : y, {});
    L.feat('moonslit', a + 22, y + 12, { tall: 5 }); L.feat('moonslit', a + 50, y + 8, { tall: 6 });
    L.feat('hall', a, y, { i1: a + w - 1, top: y + high });
    L.place(a + 2, y, 7); L.place(a + 8, y, 7);
    return { w, y: y + 2 };
  },
};
const ragged = (r, n, lo, hi) => { const out = []; let v = lo; for (let k = 0; k < n; k++) { v = Math.max(lo, Math.min(hi, v + (r() < 0.5 ? -1 : 1) * (r() < 0.55 ? 1 : 0))); out.push(v); } return out; };
void HEAD;

const G = (v) => ['longstair', { want: v }];
// Eight floors going down from the gatehouse to the throne hall. Each is two to four long legs.
const FLOORS = [
  // 1 the outer wall: wall walks over a first ravine, the gate court
  { legs: [['hall', 'battlements', 'arcade', ['chasm', { variant: 'span' }], 'battlements', G(-1)], ['hall', 'fountain', 'arcade', 'trapped', 'battlements', G(-1)]], creatures: 14, fountain: true, rest: false, chests: 4, gather: 2, secrets: 3 },
  // 2 the flooded undercroft: a swamp beneath the gate, pillared halls
  { legs: [['hall', 'swamp', 'arcade', 'pit', 'swamp', G(-1)], ['hall', 'arcade', ['chasm', { variant: 'pillar' }], 'trapped', 'arcade', G(-1)], ['hall', 'labyrinth', 'trapped']], creatures: 16, fountain: false, rest: true, chests: 5, gather: 2, secrets: 4 },
  // 3 the first tower: a stair up the spire, along the walls and down again
  { legs: [['hall', 'arcade', 'spire', 'battlements', ['chasm', { variant: 'double' }], G(-1)], ['hall', 'trapped', 'atrium', 'arcade', G(-1)]], creatures: 16, fountain: true, rest: false, chests: 5, gather: 2, secrets: 4 },
  // 4 the grand ravine: three bridges, one above the other
  { legs: [['hall', 'arcade', 'grandchasm', 'trapped', G(-1)], ['hall', 'fountain', 'grandchasm', 'arcade']], creatures: 18, fountain: false, rest: true, chests: 5, gather: 2, secrets: 4 },
  // 5 the little Gaudi cave in the rock beneath the keep, and the barracks maze
  { legs: [['hall', G(-1), 'gaudi', 'trapped', ['chasm', { variant: 'pillar' }]], ['hall', 'labyrinth', 'arcade', 'swamp', G(-1)], ['hall', 'arcade', 'battlements', 'pit']], creatures: 18, fountain: true, rest: false, chests: 5, gather: 2, secrets: 4 },
  // 6 the great hall: the nave, the ruby rose window, atrium and galleries
  { legs: [['hall', 'arcade', 'atrium', 'cathedral', 'arcade', G(-1)], ['hall', 'fountain', 'trapped', 'cathedral', 'arcade']], creatures: 18, fountain: true, rest: true, chests: 6, gather: 2, secrets: 4 },
  // 7 the king's towers: two spires, the high walls, a last ravine
  { legs: [['hall', 'arcade', 'spire', 'battlements', 'spire', G(-1)], ['hall', 'trapped', ['chasm', { variant: 'double' }], 'battlements', 'arcade']], creatures: 20, fountain: false, rest: true, chests: 5, gather: 2, secrets: 4 },
  // 8 the long way to the throne hall
  { legs: [['hall', 'arcade', 'grandchasm', 'fountain', G(-1)], ['hall', 'trapped', 'spire', 'battlements']], creatures: 14, fountain: true, rest: false, chests: 4, gather: 2, secrets: 3, boss: true },
];

const MIX = ['golem', 'salamander', 'mimic', 'wisp', 'crab', 'golem', 'wasp', 'mimic', 'salamander', 'spider', 'golem', 'wisp', 'bat', 'crab'];

export default {
  dungeon: {
    id: 16, area: 3, level: 6, name: 'The Garnet Citadel', dangers: ['trap', 'fall', 'fire'], goldStack: 360, walk: 70, par: 3600, clearXp: 220, power: [28, 46], pop: 6200, armour: 5, tough: 5.9, theme: 'garnet',
    blurb: 'A fortress of dark red granite buried deep under the crags. Wall walks, towers with long stairs, huge ravines crossed by rope bridges, a great hall with a ruby window, and the throne hall of the Garnet King at the bottom.',
    build: () => FLOORS.map((F, i) => { try { return makeCastle({
      seed: 16200 + i * 997, legs: F.legs, rooms: ROOMS, traps: ['spikes', 'dart', 'blade', 'rock', 'flame'], pit: i % 2 ? 'spikes' : 'embers', widest: 170, tallest: 125,
      creatures: F.boss ? cycle(['golem', 'salamander', 'mimic', 'wisp', 'golem', 'crab'], F.creatures, i) : cycle(MIX, F.creatures, i * 3),
      gather: F.gather, chests: F.chests, chestGold: 70 + i * 6, fountain: F.fountain, rest: F.rest, cocoon: i === 2 || i === 5, secrets: F.secrets + 2,
      boss: F.boss ? { kind: 'bossGarnet', name: 'The Garnet King', gold: 2400, materials: { 'crystal shard': 14, 'golem brick': 6, 'lamp glass': 6 } } : null,
      glow: ['rose', 'lemon', 'sky'], gems: ['rose', 'lemon'],
    }); } catch (e) { throw new Error('floor ' + (i + 1) + ': ' + e.message); } }),
  },
  // deep red granite; ruby and gold glass with a pane of cold moonlight blue; warm candles
  theme: {
    tex: 'garnet', bond: 'slabs', mix: [0.9, 0.98], pattern: (x, y) => (x * 5 + y * 3) % 47 === 0,
    washes: [0xfff0dc, 0xc8d8ff, 0xffc8d0, 0xa8c0ff], ambient: 0x3a2e46, fill: 0xf8e4d8,
    statues: 3, dress: { pillars: 0, banners: 6, cloth: [0x9a1c34, 0x2a3a7a, 0xc8902c], trim: 0xffd890, lamps: 0, lampColors: ['lemon'], ledge: 'stone' },
    area3: { glass: [0xe02848, 0xf4b838, 0xd01c3c, 0xff6a8a, 0x4a7ae8], candle: 0xffb060, water: 0x6ab4e0 },
    mist: { color: 0xffb8c0, opacity: 0.05 }, motes: [0xffd0a0, 0xffa8b0, 0xa0c0ff, 0xfff0c0],
    beams: { count: 2, color: 0xffe0c0, power: 12, always: true },
  },
  mouth: { stone: [1.0, 0.7, 0.72], glass: 0xe02848, glow: '#ff9a8a', ground: '#c8b0b8', leaf: ['#8a9a7c', '#b4c4a4'], other: '#e8a050' },
};
