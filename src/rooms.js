// The insides of the shops and of the residents' houses: doll's-house rooms like the tavern's (tavern.js), with the
// two near walls left off. Each is built the first time somebody goes in, well away from the islands, and lit only
// by light baked into its bricks, so a room that is not being looked at costs nothing.
//   buildRoom('smith' | 'armourer' | 'trader' | 'herbs' | 'hunter' | 'pets' | 'creatures' | 'hall' | 'library' | 'house:N', index)
import * as THREE from 'three';
import { rng } from './sim/rng.js';
import { Bricks, YAW } from './town.js';
import { PixelSprite } from './sprite.js';
import { GIVERS } from './game/quests.js';
import { HOUSES } from './game/houses.js';

const o = { gap: 0, bevel: 0.03 }, flat = { gap: 0, bevel: 0.01 }, beam = '#4a3020', wood = '#8a5c38', wood2 = '#6f4830', LAMP = '#ffd27a';
// who stands at the counter, and the room's walls and floor
export const ROOMS = {
  smith:     { name: 'The blacksmith', face: 'keeper_smith', wall: 'rock', floor: 'rock', keep: [5.4, 2.2], warm: 0xff8a40 },
  armourer:  { name: 'The armourer', face: 'keeper_armourer', wall: 'plaster', floor: 'planks', keep: [5.6, 2.0], warm: 0xffc070 },
  trader:    { name: 'The trader', face: 'keeper_trader', wall: 'plaster', floor: 'planks', keep: [5.4, 1.9], warm: 0xffc070 },
  herbs:     { name: 'The herbatorium', face: 'keeper_herbs', wall: 'plaster', floor: 'planks', keep: [5.6, 2.0], warm: 0xc8ff90 },
  hunter:    { name: 'The monster hunter', face: 'keeper_hunter', wall: 'planks', floor: 'planks', keep: [5.4, 2.0], warm: 0xffb060 },
  pets:      { name: 'The pet shop', face: 'keeper_pets', wall: 'plaster', floor: 'planks', keep: [5.4, 2.0], warm: 0xffd090 },
  creatures: { name: 'The Creature Shop', face: 'folk_bees', wall: 'planks', floor: 'planks', keep: [5.4, 2.0], warm: 0xd0ffa0, shop: 'critters' },
  hall:      { name: 'The Dungeon Hiring Hall', face: 'folk_carpenter', wall: 'rock', floor: 'planks', keep: [5.6, 1.9], warm: 0xffc070, shop: 'hall' },
  library:   { name: 'The library', face: 'folk_teacher', wall: 'plaster', floor: 'planks', keep: [6.4, 2.2], warm: 0xffd8a0, shop: 'none' },
};
// every picture a room may use, to be loaded with the town's
export const ROOM_SPRITES = [...new Set([...Object.values(ROOMS).map((r) => r.face), 'pet_cat', 'pet_dog', 'pet_fox', 'pet_owl', 'goat1', 'folk_painter', 'folk_carpenter', 'folk_weaver', 'folk_farmer', 'folk_miller', 'folk_nan', 'folk_orchard', ...Object.values(GIVERS).map((g) => g.sprite)])];
export const hasRoom = (id) => !!ROOMS[id] || /^house:\d+$/.test(id);

export function buildRoom(id, index) {
  const ox = 200 + (index % 6) * 24, oz = 300 + Math.floor(index / 6) * 24;
  const house = id.startsWith('house:') ? Number(id.slice(6)) : 0, R = ROOMS[id] || { name: `House ${house}`, wall: 'plaster', floor: 'planks', warm: 0xffc070 };
  const W = 9, D = 7, group = new THREE.Group(), rand = rng(900 + index * 31 + house * 7), B = new Bricks(rand), X = (x) => ox + x, Z = (z) => oz + z;
  const shade = (lo = 0.9) => { const k = lo + rand() * (1 - lo); return [k, k, k]; }, pick = (l) => l[Math.floor(rand() * l.length)];
  const glows = { [LAMP]: { emissive: new THREE.Color(0xffb050), emissiveIntensity: 2.6 } }, glowing = (hex, k = 1.4) => { glows[hex] = { emissive: new THREE.Color(hex), emissiveIntensity: k }; return hex; };
  const add = (m, x, y, z, w, h, d, opt = o) => B.add(m, X(x), y, Z(z), w, h, d, opt);

  // ── the shell: floor on a footing, the two far walls between beams, rafters ──
  // stone is laid in plain grey blocks (the 'rock' surface has moss on it, which belongs outdoors)
  const STONE = '#77717c', FLAG = '#5f5a66', stone = (lo) => ({ tint: shade(lo), bevel: 0.05, gap: 0.03 });
  const fl = R.floor === 'rock' ? FLAG : 'planks';
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x += (fl === FLAG ? 1 : 3)) add(fl, x + (fl === FLAG ? 0.5 : 1.5), -0.15, z + 0.5, fl === FLAG ? 1 : 3, 0.3, 1, { tint: shade(0.82), bevel: 0.03, gap: 0.02 });
  for (let z = -1; z <= D; z++) for (let x = -1; x <= W; x++) if (x < 0 || z < 0 || x === W || z === D) add(STONE, x + 0.5, -0.3, z + 0.5, 1, 0.6, 1, stone(0.75));
  const wallM = R.wall === 'rock' ? STONE : R.wall, wallT = R.wall === 'rock' ? 0.8 : R.wall === 'planks' ? 0.85 : 0.94;
  for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) add(wallM, x + 0.5, 0.6 + k * 1.1, -0.5, 1, 1.1, 1, R.wall === 'rock' ? stone(wallT) : { tint: shade(wallT) });
  for (let z = 0; z < D; z++) for (let k = 0; k < 3; k++) add(wallM, -0.5, 0.6 + k * 1.1, z + 0.5, 1, 1.1, 1, R.wall === 'rock' ? stone(wallT) : { tint: shade(wallT) });
  if (R.wall !== 'rock') { for (const x of [0, 3, 6, 9]) add(beam, x, 1.65, 0.03, 0.2, 3.3, 0.14); for (const z of [0, 3.5, 7]) add(beam, 0.03, 1.65, z, 0.14, 3.3, 0.2); }
  for (const y of [0.12, 3.25]) { add(beam, W / 2, y, 0.04, W, 0.2, 0.16); add(beam, 0.04, y, D / 2, 0.16, 0.2, D); }
  for (const x of [1.5, 4.5, 7.5]) add(beam, x, 3.25, D / 2, 0.22, 0.24, D);
  const lamps = [[2.5, 2.5], [6.5, 4.5]];
  for (const [lx, lz] of lamps) { add('#3a3340', lx, 2.95, lz, 0.04, 0.4, 0.04); add(LAMP, lx, 2.62, lz, 0.26, 0.3, 0.26, { gap: 0, bevel: 0.05 }); B.glow(R.warm, X(lx), 2.4, Z(lz), 9, 7); }
  B.glow(0xfff4e8, X(W / 2), 6, Z(D + 3), 30, 30);      // the light of the room as a whole, from where you look in

  // little things used by more than one room
  const counter = (x, z, w) => { add('planks', x, 0.5, z, w, 1.0, 0.6, { bevel: 0.04 }); add(wood2, x, 1.04, z, w + 0.2, 0.1, 0.8); };
  const shelf = (x, z, w, rows, things) => { for (let r = 0; r < rows; r++) { const y = 0.7 + r * 0.6; add(wood2, x, y, z, w, 0.07, 0.34); for (let i = 0; i < Math.floor(w / 0.34); i++) if (rand() < 0.85) { const c = pick(things), h = 0.14 + rand() * 0.16; add(c, x - w / 2 + 0.2 + i * 0.34, y + 0.04 + h / 2, z, 0.2, h, 0.2, flat); } } for (const s of [-1, 1]) add(wood2, x + s * (w / 2), 0.35 + rows * 0.3, z, 0.08, rows * 0.6 + 0.1, 0.34); };
  const crate = (x, z, s = 0.6) => { add('planks', x, s / 2, z, s, s, s, { bevel: 0.05, tint: shade(0.85) }); add(wood2, x, s / 2, z + s / 2, s + 0.02, 0.06, 0.02, flat); };
  const barrel = (x, z) => { add('planks', x, 0.42, z, 0.7, 0.84, 0.7, { bevel: 0.14 }); add('#3a2a22', x, 0.25, z, 0.74, 0.07, 0.74); add('#3a2a22', x, 0.6, z, 0.74, 0.07, 0.74); };
  const table = (x, z, w = 1.3, d = 1.0) => { add(wood, x, 0.72, z, w, 0.1, d, { gap: 0, bevel: 0.04 }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(wood2, x + a * (w / 2 - 0.1), 0.34, z + b * (d / 2 - 0.1), 0.1, 0.68, 0.1); };
  const stool = (x, z) => add(wood2, x, 0.2, z, 0.38, 0.4, 0.38, { gap: 0, bevel: 0.05 });
  const rug = (x, z, w, d, a, b) => { add(a, x, 0.02, z, w, 0.04, d, flat); add(b, x, 0.03, z, w - 0.5, 0.04, d - 0.5, flat); };
  const hearth = (z) => { add(STONE, 0.45, 0.2, z, 0.9, 0.4, 2.4, { tint: shade(0.8) }); for (const s of [-1, 1]) add(STONE, 0.3, 0.9, z + s, 0.6, 1.4, 0.5, { tint: shade(0.8) }); add(STONE, 0.35, 1.85, z, 0.7, 0.5, 2.5, { tint: shade(0.8) }); add('#1a1014', 0.12, 0.95, z, 0.2, 1.3, 1.5, { gap: 0, bevel: 0 }); B.glow(0xff8a40, X(1.0), 0.8, Z(z), 12, 7); };
  const bed = (x, z, blanket) => { add(wood2, x, 0.22, z, 2.0, 0.3, 0.9, { gap: 0, bevel: 0.04 }); add('#efe6d0', x, 0.44, z, 1.9, 0.16, 0.8, { gap: 0, bevel: 0.05 }); add(blanket, x + 0.3, 0.5, z, 1.3, 0.14, 0.84, { gap: 0, bevel: 0.05 }); add('#ffffff', x - 0.7, 0.56, z, 0.45, 0.14, 0.55, { gap: 0, bevel: 0.06 }); add(wood2, x - 1.02, 0.5, z, 0.12, 0.9, 0.9); };
  const sprites = [], put = (sid, x, y, z, turn = YAW, glow = 1.1) => { const s = new PixelSprite(sid, { glow }); s.group.position.set(X(x), y, Z(z)); s.group.rotation.set(turn === YAW ? -0.3 : 0, turn, 0, 'YXZ'); s.mesh.castShadow = false; group.add(s.group); sprites.push(s); return s; };
  const fire = (x, y, z, turn = 0) => put('fire', x, y, z, turn, 3.4);
  const BOTTLES = ['#2dffc8', '#ff4fa3', '#9a5cff', '#49c8ff', '#ffd27a', '#9aff5a'];

  // ── what is in each room ──
  if (id === 'smith') {
    add(STONE, 1.2, 0.5, 1.4, 2.0, 1.0, 1.6, { tint: shade(0.7) }); add(glowing('#ff6a20', 2.2), 1.2, 1.03, 1.4, 1.4, 0.08, 1.0, flat); add(STONE, 1.2, 2.2, 0.9, 1.2, 2.4, 0.8, { tint: shade(0.6) }); fire(1.2, 1.05, 1.5); B.glow(0xff6a20, X(1.4), 1.4, Z(2.2), 12, 7);      // the forge, its coals and the chimney
    add('#3a3a44', 3.0, 0.3, 2.6, 0.5, 0.6, 0.4); add('#5a5a66', 3.0, 0.72, 2.6, 1.0, 0.24, 0.45, { bevel: 0.05 }); add('#5a5a66', 3.55, 0.72, 2.6, 0.3, 0.14, 0.2);      // the anvil
    add(wood2, 2.1, 0.5, 2.9, 1.2, 0.9, 0.6, { bevel: 0.06 }); add('#405a7a', 2.1, 0.96, 2.9, 1.0, 0.04, 0.45, flat);      // a quenching trough
    counter(5.6, 2.8, 3.4);
    for (let i = 0; i < 7; i++) { const x = 3.6 + i * 0.6; add(wood2, x, 1.7, 0.08, 0.1, 2.0, 0.08); add(i % 3 === 0 ? '#c8ccd8' : i % 3 === 1 ? '#8a6a44' : '#a8b0c0', x, 1.6, 0.14, 0.1, 1.5 - (i % 3) * 0.3, 0.05, flat); }      // swords, clubs and spears on the wall rack
    for (const s of [-1, 1]) { add('#8a8a96', 7.9 + s * 0.3, 1.8, 0.12, 0.08, 0.9, 0.05, flat); } add('#c8a040', 7.9, 2.0, 0.14, 0.7, 0.08, 0.05, flat);      // crossed blades and a guard
    barrel(8.2, 1.2); crate(8.2, 2.2); add('#2a2a30', 0.9, 0.06, 3.6, 1.4, 0.1, 0.9, flat);      // coal heap
  } else if (id === 'armourer') {
    counter(5.6, 2.8, 3.2);
    for (const [x, c] of [[1.4, '#a8b0c0'], [2.6, '#c8a040'], [3.8, '#d06030']]) { add(wood2, x, 0.6, 0.8, 0.12, 1.2, 0.12); add(c, x, 1.4, 0.8, 0.7, 0.8, 0.45, { bevel: 0.12 }); add(c, x, 2.0, 0.8, 0.42, 0.4, 0.42, { bevel: 0.14 }); add(c, x, 1.1, 0.8, 0.8, 0.2, 0.5, { bevel: 0.06 }); }      // three stands of armour: iron, citrine, fire-steel
    for (let i = 0; i < 4; i++) add(['#8a6a44', '#a8b0c0', '#c8a040', '#7a3a2a'][i], 5.0 + i * 0.95, 2.0, 0.12, 0.7, 0.7, 0.06, { bevel: 0.2 });      // bucklers on the wall
    for (let i = 0; i < 4; i++) { add(wood2, 0.25, 0.8 + i * 0.55, 4.6, 0.34, 0.06, 2.2); for (let k = 0; k < 4; k++) add(pick(['#6a4a30', '#5a5a66', '#8a6a44']), 0.25, 0.92 + i * 0.55, 3.8 + k * 0.5, 0.3, 0.16, 0.36, { bevel: 0.06 }); }      // boots and gloves along the west wall
    add(wood, 2.6, 0.72, 3.6, 1.8, 0.1, 0.9); add('#a8b0c0', 2.4, 0.82, 3.6, 0.5, 0.12, 0.4, { bevel: 0.08 }); add('#5a5a66', 3.0, 0.8, 3.5, 0.4, 0.06, 0.1, flat);      // the workbench
    rug(5.5, 5.0, 2.4, 1.6, '#4a5a7a', '#6a7aa0');
  } else if (id === 'trader') {
    counter(5.4, 2.7, 3.6); add('#c8a040', 6.4, 1.18, 2.7, 0.3, 0.16, 0.3, flat); add('#c8a040', 4.5, 1.15, 2.6, 0.5, 0.06, 0.2, flat);      // scales and coins on the counter
    shelf(4.6, 0.3, 3.4, 3, ['#8a5c38', '#6a4a30', '#a8784a', '#c89a5a']); shelf(7.8, 0.3, 1.8, 3, ['#ffd23c', '#5ad0ff', '#ff6a8a', '#c8ccd8']);      // packs and charms
    for (const [x, z] of [[1.0, 1.0], [1.7, 1.0], [1.0, 1.7], [1.35, 1.35]]) crate(x, z, 0.62); add('planks', 1.35, 1.0, 1.35, 0.62, 0.6, 0.62, { bevel: 0.05 });
    barrel(0.8, 3.0); barrel(0.8, 3.9); for (let i = 0; i < 5; i++) add(pick(['#8a5c38', '#a8784a']), 2.4 + i * 0.4, 0.25, 4.6, 0.36, 0.5, 0.3, { bevel: 0.1 });      // sacks
    rug(5.6, 5.0, 2.8, 1.8, '#7a2a2a', '#a84a3a'); add(glowing('#ffd23c', 1.0), 8.2, 1.25, 2.7, 0.2, 0.2, 0.2, flat);
  } else if (id === 'herbs') {
    counter(5.6, 2.8, 3.2);
    shelf(4.6, 0.3, 3.6, 3, BOTTLES.map((c) => glowing(c, 1.3))); shelf(1.6, 0.3, 2.2, 3, ['#6a9a40', '#8ab050', '#c8d890', '#a06a3a']);
    for (let i = 0; i < 6; i++) add(pick(['#5a8a30', '#8aa040', '#a0b860', '#c89a4a']), 1.4 + i * 0.45, 2.9, 2.2 + (i % 2) * 0.6, 0.18, 0.5, 0.18, { bevel: 0.08 });      // herbs hung to dry
    add('#2a2a30', 1.6, 0.4, 3.8, 1.1, 0.8, 1.1, { bevel: 0.25 }); add(glowing('#7aff5a', 1.6), 1.6, 0.82, 3.8, 0.85, 0.06, 0.85, flat); fire(1.6, 0.05, 4.4); B.glow(0x7aff5a, X(1.6), 1.2, Z(4.1), 10, 5);      // a cauldron, bubbling green
    for (const [x, z] of [[7.8, 4.6], [8.2, 5.4], [3.6, 5.6]]) { add('#a0583a', x, 0.25, z, 0.5, 0.5, 0.5, { bevel: 0.1 }); add('#5a9a40', x, 0.75, z, 0.7, 0.6, 0.7, { bevel: 0.25 }); }      // potted plants
  } else if (id === 'hunter') {
    counter(5.6, 2.8, 3.2);
    for (let i = 0; i < 3; i++) { const x = 1.2 + i * 1.3; add('#3a3340', x, 0.6, 1.0, 1.0, 1.2, 1.0, { gap: 0, bevel: 0.02, tint: [0.6, 0.6, 0.7] }); for (let k = 0; k < 4; k++) add('#8a8aa2', x - 0.38 + k * 0.25, 0.6, 1.52, 0.04, 1.2, 0.04, flat); add('#8a8aa2', x, 1.22, 1.0, 1.04, 0.06, 1.04); }      // empty cages, barred
    for (let i = 0; i < 3; i++) add('#c8b890', 4.6 + i * 1.1, 2.0, 0.1, 0.9, 1.1, 0.04, flat);      // nets hung on the wall
    for (const [x, c] of [[8.2, '#6a4a8a'], [7.2, '#4a8a4a']]) { add(wood2, x, 2.3, 0.1, 0.6, 0.6, 0.06); add(c, x, 2.3, 0.3, 0.42, 0.42, 0.34, { bevel: 0.12 }); add(glowing('#ffe060', 2), x - 0.1, 2.4, 0.48, 0.06, 0.06, 0.02, flat); }      // stuffed heads
    barrel(0.8, 3.4); crate(0.8, 4.4); add('#6a8a3a', 2.4, 0.15, 4.2, 0.4, 0.3, 0.4, { bevel: 0.1 }); add('#6a8a3a', 2.9, 0.15, 4.4, 0.4, 0.3, 0.4, { bevel: 0.1 });      // sacks of pellets
    rug(5.6, 5.0, 2.6, 1.6, '#5a4a2a', '#7a6a3a');
  } else if (id === 'pets' || id === 'creatures') {
    counter(5.6, 2.8, 3.0);
    for (let i = 0; i < 4; i++) { const x = 1.0 + i * 1.1; add(wood2, x, 0.5, 0.9, 1.0, 1.0, 0.04); add('#e0c870', x, 0.08, 0.6, 0.9, 0.12, 0.6, flat); }      // stalls with straw
    for (let i = 0; i < 3; i++) add('#b0b8c8', 4.4 + i * 0.5, 0.06, 4.0, 0.3, 0.1, 0.3, flat);      // bowls
    const beasts = id === 'pets' ? ['pet_cat', 'pet_dog', 'pet_fox', 'pet_owl'] : ['pet_cat', 'pet_dog', 'goat1', 'pet_fox'];
    beasts.forEach((b, i) => put(b, 1.0 + i * 1.1, 0, 1.2, YAW, 0));
    add('#5a9a40', 8.0, 0.4, 5.2, 1.4, 0.8, 1.2, { bevel: 0.3 }); add('#7ab850', 1.2, 0.35, 4.8, 1.2, 0.7, 1.4, { bevel: 0.3 });      // greenery
    if (id === 'creatures') for (let i = 0; i < 6; i++) add(glowing(pick(['#ffe060', '#a0ff70', '#ff9ad0']), 2.2), 2 + rand() * 6, 1.2 + rand() * 1.4, 1 + rand() * 4, 0.08, 0.08, 0.08, flat);      // fireflies in jars, let out
    rug(5.6, 5.0, 2.4, 1.6, '#6a8a4a', '#8aaa6a');
  } else if (id === 'hall') {
    add(wood, 5.6, 0.8, 2.6, 3.0, 0.12, 1.1); for (const s of [-1, 1]) add(wood2, 5.6 + s * 1.3, 0.4, 2.6, 0.2, 0.8, 1.0);      // the hiring desk
    add('#f1e8cf', 5.2, 0.9, 2.6, 0.5, 0.04, 0.4, flat); add('#3a2a22', 6.0, 0.92, 2.5, 0.08, 0.1, 0.08, flat);
    add('#e8dcba', 3.0, 1.9, 0.1, 2.6, 1.5, 0.04, flat); for (let i = 0; i < 6; i++) add(pick(['#c84a3a', '#4a7ac8', '#4aa05a', '#c8a040']), 2.0 + rand() * 2, 1.4 + rand() * 1.0, 0.13, 0.1, 0.1, 0.02, flat);      // a map of the dungeons with pins
    for (const [x, c] of [[0.6, '#a83a3a'], [8.4, '#3a5aa8']]) { add(c, x, 2.2, 0.1, 0.8, 1.6, 0.04, flat); add('#c8a040', x, 3.0, 0.1, 0.9, 0.1, 0.06); }      // banners
    for (let i = 0; i < 3; i++) { add(wood2, 1.4, 0.3, 2.2 + i * 1.3, 2.0, 0.1, 0.4); add(wood2, 1.4, 0.15, 2.2 + i * 1.3, 0.1, 0.3, 0.3); }      // benches for those waiting
    for (const [i, f] of ['folk_painter', 'folk_carpenter', 'folk_weaver'].entries()) if (i) put(f, 1.0 + i * 0.7, 0, 2.5 + i * 1.3, YAW); else put('folk_painter', 2.0, 0, 2.6, YAW);
    rug(5.6, 4.8, 3.0, 2.0, '#7a2a2a', '#c8a040');
  } else if (id === 'library') {
    for (let s = 0; s < 3; s++) shelf(1.4 + s * 2.9, 0.3, 2.6, 4, ['#7a2a2a', '#2a4a7a', '#3a6a3a', '#8a6a2a', '#5a2a5a', '#2a2a2a']);
    for (let s = 0; s < 2; s++) { add(wood2, 0.3, 1.6, 2.6 + s * 2.4, 0.34, 3.0, 2.0); for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) add(pick(['#7a2a2a', '#2a4a7a', '#3a6a3a', '#8a6a2a']), 0.5, 0.5 + r * 0.66, 1.8 + s * 2.4 + k * 0.3, 0.12, 0.4, 0.22, flat); }
    table(3.6, 3.6, 2.2, 1.1); stool(2.8, 4.4); stool(4.4, 4.4); add('#f1e8cf', 3.4, 0.79, 3.6, 0.6, 0.04, 0.4, flat); add(LAMP, 4.2, 0.86, 3.5, 0.12, 0.16, 0.12, flat); B.glow(0xffc070, X(4.2), 1.2, Z(3.6), 8, 4);      // reading table, open book, candle
    add('#3a6aa8', 7.4, 1.0, 4.4, 0.6, 0.6, 0.6, { bevel: 0.28 }); add(wood2, 7.4, 0.35, 4.4, 0.12, 0.7, 0.12);      // a globe
    rug(5.6, 5.4, 2.6, 1.4, '#4a3a6a', '#6a5a8a');
  } else {
    // a residents' house: a hearth, a table, a bed for each of them, a kitchen shelf and a rug, in the family's own colours
    const people = (HOUSES[house - 1] || { people: 3 }).people, blankets = ['#3f6fb0', '#b0453f', '#4f8a3f', '#8a5cc8', '#c8963a'];
    hearth(4.3); fire(0.45, 0.4, 4.3, Math.PI / 2);
    table(4.6, 3.4, 1.6, 1.0); for (const [sx, sz] of [[-1.0, 0], [1.0, 0], [0, 0.8], [0, -0.8]]) stool(4.6 + sx, 3.4 + sz); add('#e9c56c', 4.4, 0.84, 3.3, 0.12, 0.14, 0.12, flat); add('#c84a3a', 4.9, 0.82, 3.5, 0.3, 0.08, 0.3, flat);
    for (let i = 0; i < Math.min(people, 5); i++) i < 3 ? bed(7.4, 0.7 + i * 1.1, blankets[(i + house) % 5]) : bed(7.4, 4.6 + (i - 3) * 1.1, blankets[(i + house) % 5]);
    shelf(2.4, 0.3, 2.4, 2, ['#e8dcc0', '#c8a070', '#b0b8c8', '#8a5c38']); add(STONE, 1.0, 0.45, 0.6, 1.4, 0.9, 0.8, { tint: shade(0.8) }); add('#405a7a', 1.0, 0.92, 0.6, 1.0, 0.04, 0.5, flat);      // dresser and a stone sink
    rug(3.8, 5.2, 2.6, 1.6, pick(['#7a2a2a', '#3a5a8a', '#5a7a3a']), pick(['#a84a3a', '#5a7ab0', '#7a9a5a']));
    add(pick(['#5a9a40', '#c84a8a', '#e0b030']), 8.3, 1.3, 2.6 + 0.6, 0.3, 0.3, 0.3, { bevel: 0.1 });
    // the family: the villager with a job to ask, if one lives here, and others
    const own = Object.values(GIVERS).filter((g) => g.home === house).map((g) => g.sprite);
    const kin = [...own, ...['folk_farmer', 'folk_miller', 'folk_weaver', 'folk_nan', 'folk_orchard', 'folk_carpenter'].filter((f) => !own.includes(f))];
    for (let i = 0; i < Math.min(people, 3); i++) put(kin[(i + (own.length ? 0 : house)) % kin.length], [3.2, 6.0, 2.6][i], 0, [2.6, 3.6, 5.6][i], YAW);
  }
  if (R.face) put(R.face, R.keep[0], 0, R.keep[1], YAW);
  put('window', 1.5, 1.6, 0.06, 0, 1.2); put('window', 0.06, 1.6, 2.0, Math.PI / 2, 1.2);
  B.build(group, glows);

  const shopId = R.shop === 'none' ? null : R.shop || (house ? null : id);
  return {
    group, name: R.name, centre: new THREE.Vector3(X(W / 2 - 0.3), 0, Z(D / 2 - 0.2)),
    sites: [
      ...(R.face && shopId ? [{ id: 'keeper', name: R.name.replace(/^The /, ''), building: id, at: new THREE.Vector3(X(R.keep[0]), 1.0, Z(R.keep[1])), reach: 1.3 }] : []),
      ...(id === 'library' ? [{ id: 'librarian', name: 'The librarian', building: 'library', at: new THREE.Vector3(X(R.keep[0]), 1.0, Z(R.keep[1])), reach: 1.3 }] : []),
      { id: 'door', name: 'Step outside', at: new THREE.Vector3(X(7.6), 0.3, Z(6.6)), reach: 1.3 },
    ],
    update(t, dt) { for (const s of sprites) s.update(dt); },
  };
}
