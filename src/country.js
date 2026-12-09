// The country round the town: what grows in the fields, the houses, the farm buildings, and the
// places hidden behind the trees. Everything is added to whatever heap of bricks (P) is passed in.
import * as THREE from 'three';

const LIT = '#ffd27a', WOOD = '#8a5c38', DARK = '#6f4830', CREAM = '#f6efd8', o = { gap: 0, bevel: 0.03 }, flat = { gap: 0, bevel: 0.02 };
export const tone = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const dim = (t, rand, lo = 0.82) => { const k = lo + rand() * (1 - lo); return [t[0] * k, t[1] * k, t[2] * k]; };

// ── fields ──  going round the town, one wedge each
export const CROPS = ['wheat', 'lavender', 'cabbage', 'sunflower', 'wheat', 'tulip', 'pumpkin', 'hay', 'lavender', 'wheat', 'tulip', 'cabbage', 'sunflower', 'pumpkin'];
export const SOIL = { hay: [1.5, 1.3, 0.75] };                // the colour of the ground under each; the rest is dark turned earth
const C = Object.fromEntries(Object.entries({ gold: '#f4c650', ripe: '#e8a83c', green: '#6fae4a', pale: '#b8e08a', grey: '#7c9c78', violet: '#a47cf0', lilac: '#c8a4ff', sun: '#ffd23c', brown: '#6a4020', orange: '#ff8a34', red: '#f0506a', pink: '#ff9ac0', white: '#fff4dc', straw: '#f0d488' }).map(([k, v]) => [k, tone(v)]));
// One cell of a crop. row: which row it is in; along: true if the rows run east to west.
export function plant(P, rand, crop, x, z, row, along) {
  const cx = x + 0.5, cz = z + 0.5, leaf = (dx, y, dz, w, h, d, t, plain = true) => P.add('leaves_pale', cx + dx, y, cz + dz, w, h, d, { plain, bevel: 0.08, tint: dim(t, rand) }), [a, b] = along ? [1, 0] : [0, 1];
  if (crop === 'hay') { if ((x * 7 + z * 5) % 23 === 0) { P.add('leaves_pale', cx, 0.42, cz, along ? 1.5 : 0.9, 0.84, along ? 0.9 : 1.5, { bevel: 0.2, tint: dim(C.straw, rand, 0.9) }); for (const s of [-0.35, 0.35]) P.add(DARK, cx + a * s, 0.42, cz + b * s, a ? 0.05 : 0.94, 0.88, a ? 0.94 : 0.05, flat); } return; }
  if (row % 2) return;                                       // every other row is a furrow
  if (crop === 'wheat') for (const s of [-0.25, 0.25]) { const h = 0.62 + rand() * 0.22; leaf(a * s, h / 2, b * s, a ? 0.46 : 0.66, h, a ? 0.66 : 0.46, C.gold); leaf(a * s, h + 0.08, b * s, 0.26, 0.2, 0.26, C.ripe); }
  else if (crop === 'lavender') { leaf(0, 0.16, 0, a ? 1 : 0.7, 0.32, a ? 0.7 : 1, C.grey); for (const s of [-0.28, 0.24]) leaf(a * s, 0.44, b * s, 0.42, 0.3 + rand() * 0.16, 0.42, rand() < 0.6 ? C.violet : C.lilac); }
  else if (crop === 'cabbage') { leaf(0, 0.14, 0, 0.74, 0.26, 0.74, C.green, false); leaf(0, 0.32, 0, 0.44, 0.24, 0.44, C.pale, false); }
  else if (crop === 'sunflower') { const h = 1.1 + rand() * 0.35; leaf(0, h / 2, 0, 0.1, h, 0.1, C.green); leaf(0.12, h * 0.5, 0.04, 0.34, 0.08, 0.2, C.green); leaf(0, h + 0.14, 0.04, 0.5, 0.5, 0.14, C.sun); leaf(0, h + 0.14, 0.13, 0.24, 0.24, 0.06, C.brown); leaf(0.11, h + 0.14, 0, 0.14, 0.5, 0.5, C.sun); }
  else if (crop === 'pumpkin') { leaf(0, 0.1, 0, 0.9, 0.2, 0.7, C.green); if ((x + z) % 3 !== 1) { const s = 0.4 + rand() * 0.3; leaf(0.05, 0.1 + s * 0.4, 0.1, s, s * 0.8, s, C.orange, false); leaf(0.05, 0.14 + s * 0.8, 0.1, 0.08, 0.14, 0.08, C.green); } }
  else if (crop === 'tulip') { const t = [C.red, C.pink, C.white, C.sun, C.orange][Math.abs(row >> 1) % 5]; for (const s of [-0.34, 0, 0.34]) { const h = 0.3 + rand() * 0.12; leaf(a * s, h / 2, b * s, 0.14, h, 0.14, C.green); leaf(a * s, h + 0.1, b * s, 0.26, 0.24, 0.26, t); } }
}
export function scarecrow(P, x, z) {
  P.add(DARK, x, 0.8, z, 0.12, 1.6, 0.12, o); P.add(DARK, x, 1.2, z, 1.5, 0.1, 0.1, o); P.add('#c8402f', x, 1.05, z, 0.62, 0.66, 0.3, flat); for (const s of [-1, 1]) P.add('#c8402f', x + s * 0.5, 1.2, z, 0.44, 0.24, 0.24, flat);
  P.add('#e8cf9a', x, 1.6, z, 0.4, 0.4, 0.36, flat); P.add('#4a3020', x, 1.82, z, 0.8, 0.06, 0.7, flat); P.add('#4a3020', x, 1.98, z, 0.4, 0.28, 0.36, flat); P.add('#2a2030', x + 0.1, 1.64, z + 0.19, 0.06, 0.06, 0.02, flat); P.add('#2a2030', x - 0.1, 1.64, z + 0.19, 0.06, 0.06, 0.02, flat);
}

// ── houses ──
const WALLS = [[1, 0.95, 0.86], [1, 0.86, 0.78], [0.86, 0.94, 1], [0.96, 1, 0.84], [1, 0.9, 0.96]], ROOFS = [[1.0, 0.75, 0.62], [0.26, 0.4, 0.72], [0.3, 0.52, 0.34], [0.86, 0.62, 0.24], [0.46, 0.32, 0.68], [0.2, 0.52, 0.54]];
export function cottage(P, rand, x, z, n, lamp) {
  const wall = WALLS[n % WALLS.length], roof = ROOFS[n % ROOFS.length], high = n % 3 === 1 ? 3 : 2;
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) for (let y = 0; y < high; y++) P.add(y ? 'plaster' : 'rock', x + i + 0.5, y + 0.5, z + k + 0.5, 1, 1, 1, { tint: dim(y ? wall : [0.9, 0.9, 0.95], rand, 0.9) });
  for (const [px, pz] of [[x, z + 2], [x + 3, z + 2], [x + 3, z]]) P.add('#4a3020', px, high / 2, pz, 0.18, high, 0.18, o);
  P.add('#4a3020', x + 1.5, 1.02, z + 2.02, 3, 0.14, 0.1, o); P.add('#4a3020', x + 3.02, 1.02, z + 1, 0.1, 0.14, 2, o);
  for (let k = 0; k < 3; k++) P.add(n % ROOFS.length ? 'plaster' : 'shingles', x + 1.5, high + 0.22 + k * 0.42, z + 1, 3.7, 0.42, 2.8 - k * 1.0, { tint: roof, gap: 0.01 });
  P.add('rock', x + 0.7, high + 1.2, z + 0.7, 0.5, 1.3, 0.5, { tint: [0.8, 0.8, 0.85] });
  P.add('#5a3a24', x + 0.8, 0.62, z + 2.04, 0.56, 1.24, 0.08, flat); P.add(LIT, x + 2.1, 0.62, z + 2.04, 0.6, 0.5, 0.06, flat); P.add(CREAM, x + 2.1, 0.62, z + 2.08, 0.06, 0.5, 0.03, flat); P.add(LIT, x + 3.04, 0.62, z + 1, 0.06, 0.5, 0.6, flat);
  if (high > 2) for (const dx of [0.8, 2.1]) P.add(LIT, x + dx, 2.0, z + 2.04, 0.44, 0.5, 0.06, flat);
  P.add(DARK, x + 2.1, 0.3, z + 2.14, 0.74, 0.16, 0.2, flat); for (const [dx, c] of [[1.86, C.red], [2.1, C.sun], [2.34, C.pink]]) P.add('leaves_pale', x + dx, 0.44, z + 2.16, 0.16, 0.16, 0.16, { plain: true, tint: c });      // a window box
  lamp(0xffb060, x + 1.6, 1.0, z + 3.0, 6, 6); lamp(0xffb060, x + 3.9, 1.0, z + 1, 4, 5);
}
// A residents' house (src/game/houses.js): a cottage with something of its own. n is the house's number from 0; a quarter of them each
// get a porch, a woodshed, a dormer window with a second chimney, or a bench with a barrel and a milk churn. The walls and roof are not
// the ones the first cottages have (cottage takes n + 7), and the colours go round differently.
export function residence(P, rand, x, z, n, lamp) {
  cottage(P, rand, x, z, n + 7, lamp);
  const high = (n + 7) % 3 === 1 ? 3 : 2, roof = ROOFS[(n + 7) % ROOFS.length], wall = WALLS[(n + 7) % WALLS.length], v = n % 4, tint = dim(roof, rand, 0.9);
  if (v === 0) {         // a porch over the door: two posts and a roof
    for (const px of [x + 0.15, x + 1.45]) P.add(DARK, px, 0.85, z + 2.75, 0.14, 1.7, 0.14, o);
    P.add('plaster', x + 0.8, 1.78, z + 2.4, 1.7, 0.14, 1.1, { tint, gap: 0.01 }); P.add('planks', x + 0.8, 0.06, z + 2.5, 1.5, 0.12, 0.9, { bevel: 0.03 });
    lamp(0xffb060, x + 0.8, 1.5, z + 3.0, 5, 5);
  } else if (v === 1) {  // a woodshed against the side wall, logs stacked in it
    for (const [px, pz] of [[x + 3.9, z + 0.05], [x + 3.9, z + 1.95]]) P.add(DARK, px, 0.7, pz, 0.12, 1.4, 0.12, o);
    P.add('planks', x + 3.5, 1.45, z + 1.0, 1.0, 0.1, 2.2, { tint, gap: 0.01 });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) P.add('bark', x + 3.45 + (j % 2) * 0.12, 0.17 + i * 0.3, z + 0.3 + j * 0.38, 0.5, 0.26, 0.3, { bevel: 0.06 });
  } else if (v === 2) {  // a dormer in the roof and a second chimney
    P.add('plaster', x + 1.5, high + 0.52, z + 1.3, 0.9, 0.7, 0.7, { tint: dim(wall, rand, 0.9) }); P.add(LIT, x + 1.5, high + 0.52, z + 1.68, 0.4, 0.36, 0.06, flat);
    P.add('plaster', x + 1.5, high + 1.0, z + 1.3, 1.1, 0.14, 0.9, { tint, gap: 0.01 }); P.add('rock', x + 2.4, high + 1.1, z + 0.7, 0.42, 1.1, 0.42, { tint: [0.8, 0.8, 0.85] });
  } else {               // a bench by the door, a barrel and a milk churn
    P.add(DARK, x + 2.4, 0.34, z + 2.55, 1.1, 0.08, 0.34, o); for (const dx of [-0.45, 0.45]) P.add(DARK, x + 2.4 + dx, 0.17, z + 2.55, 0.08, 0.34, 0.3, o);
    P.add('planks', x + 3.35, 0.36, z + 1.7, 0.56, 0.72, 0.56, { bevel: 0.07 }); P.add('#3a3a46', x + 3.35, 0.2, z + 1.7, 0.6, 0.06, 0.6, o); P.add('#3a3a46', x + 3.35, 0.56, z + 1.7, 0.6, 0.06, 0.6, o);
    P.add('#cfd2dc', x + 3.3, 0.3, z + 0.7, 0.32, 0.6, 0.32, { bevel: 0.08 }); P.add('#aab0c0', x + 3.3, 0.66, z + 0.7, 0.2, 0.12, 0.2, { bevel: 0.04 });
  }
}
// What people put round their houses: beds of flowers, vines up the walls, and the tools they left out.
// It has its own chance and gives every box its own place on the texture, so that nothing else in the town moves.
// open(x, z): is this bit of ground free?
export function garden(P, r, x, z, n, open) {
  const high = n % 3 === 1 ? 3 : 2, put = (m, cx, cy, cz, w, h, d, t) => P.add(m, cx, cy, cz, w, h, d, { plain: true, uv: [Math.floor(r() * 64) / 64, Math.floor(r() * 64) / 64], ...(t ? { tint: t } : {}) });
  const kinds = [[C.red, C.pink, C.white], [C.sun, C.orange, C.white], [C.violet, C.lilac, C.pink], [C.red, C.sun, C.violet], [C.pink, C.white, C.sun, C.lilac]][n % 5];
  // windows on the two walls that only show when the town is turned round
  put(LIT, x + 1.5, 0.62, z - 0.03, 0.6, 0.5, 0.06); put(LIT, x - 0.03, 0.62, z + 1, 0.06, 0.5, 0.6); if (high > 2) put(LIT, x + 1.5, 2.0, z - 0.03, 0.5, 0.5, 0.06);
  // a bed along each wall, leaving the door clear: earth, a low edge of stones, and flowers
  for (const [x0, z0, x1, z1] of [[x + 1.35, z + 2.35, x + 3.1, z + 3.05], [x + 3.25, z + 0.1, x + 3.95, z + 2.0], [x - 0.95, z + 0.1, x - 0.25, z + 2.0], [x + 0.2, z - 0.95, x + 2.8, z - 0.25]]) {
    if (![[x0, z0], [x1, z0], [x0, z1], [x1, z1]].every(([a, b]) => open(a, b))) continue;
    const w = x1 - x0, d = z1 - z0; put('#5a3a24', (x0 + x1) / 2, 0.04, (z0 + z1) / 2, w, 0.12, d);
    for (let i = 0; i <= w / 0.34; i++) put('rock', x0 + i * 0.34, 0.08, z0 > z ? z1 : z0, 0.26, 0.18, 0.16); for (let i = 0; i <= d / 0.34; i++) put('rock', x0 > x ? x1 : x0, 0.08, z0 + i * 0.34, 0.16, 0.18, 0.26);
    for (let i = 0; i < w * d * 15; i++) {
      const fx = x0 + 0.1 + r() * (w - 0.2), fz = z0 + 0.1 + r() * (d - 0.2), h = 0.18 + r() * 0.3, c = kinds[Math.floor(r() * kinds.length)];
      put('leaves_pale', fx, 0.08 + h / 2, fz, 0.07, h, 0.07, C.green); put('leaves_pale', fx, 0.14 + h, fz, 0.2, 0.14, 0.2, dim(c, r, 0.88)); if (i % 3 === 0) put('leaves_pale', fx, 0.22 + h, fz, 0.08, 0.06, 0.08, C.sun);
    }
  }
  // vines: each starts at the foot of a wall and feels its way up, with a flower here and there
  if (n % 2 === 0) for (const [wall, from] of [['e', 0.25], ['e', 1.7], ['s', 2.75], ['w', 0.5], ['n', 2.4]]) {
    let a = from;
    for (let y = 0.1; y < high * (0.7 + r() * 0.35); y += 0.13) {
      a = Math.max(0.08, Math.min(wall === 'n' || wall === 's' ? 2.92 : 1.92, a + (r() - 0.5) * 0.26));
      const s = 0.16 + r() * 0.16, [vx, vz] = wall === 'e' ? [x + 3.06, z + a] : wall === 'w' ? [x - 0.06, z + a] : wall === 's' ? [x + a, z + 2.06] : [x + a, z - 0.06];
      put('leaves_pale', vx, y, vz, s, s, s, dim(C.green, r, 0.62)); if (r() < 0.45) put('leaves_pale', vx, y + (r() - 0.5) * 0.2, vz, 0.13, 0.13, 0.28, dim(C.green, r, 0.8)); if (r() < 0.16) put('leaves_pale', vx, y + 0.05, vz, 0.2, 0.12, 0.2, kinds[0]);
    }
  }
  if (n % 3 === 0 && open(x + 0.2, z + 2.6)) bucket(P, put, x + 0.15, z + 2.5, n);
  if (n % 3 === 1 && open(x - 0.3, z + 2.4)) spade(put, x + 0.2, z + 2.2);
  if (n % 4 === 2 && open(x + 3.4, z + 2.4)) fork(put, x + 3.2, z + 2.2);
}
const IRON = '#8a90a4';
function bucket(P, put, x, z, n) { put(n % 2 ? WOOD : IRON, x, 0.16, z, 0.3, 0.3, 0.3); put('#4a3020', x, 0.1, z, 0.32, 0.05, 0.32); put('#4a3020', x, 0.26, z, 0.32, 0.05, 0.32); put('#3a8ac0', x, 0.315, z, 0.22, 0.02, 0.22); put(IRON, x, 0.46, z, 0.3, 0.03, 0.03); for (const s of [-1, 1]) put(IRON, x + s * 0.14, 0.38, z, 0.03, 0.18, 0.03); }
function spade(put, x, z) { put(WOOD, x, 0.72, z, 0.07, 0.86, 0.07); put(WOOD, x, 1.17, z, 0.26, 0.07, 0.07); put(IRON, x, 0.2, z, 0.26, 0.34, 0.05); }
function fork(put, x, z) { put(WOOD, x, 0.46, z, 0.07, 0.92, 0.07); put(IRON, x, 0.95, z, 0.34, 0.06, 0.06); for (const d of [-0.14, 0, 0.14]) put(IRON, x + d, 1.12, z, 0.045, 0.32, 0.045); }
// a few more left about the farm
export function tools(P, r, spots) { const put = (m, cx, cy, cz, w, h, d, t) => P.add(m, cx, cy, cz, w, h, d, { plain: true, uv: [0, 0], ...(t ? { tint: t } : {}) }); for (const [what, x, z] of spots) if (what === 'bucket') bucket(P, put, x, z, 1); else (what === 'spade' ? spade : fork)(put, x, z); }
export function well(P, x, z) {
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; P.add('rock', x + Math.cos(a) * 0.62, 0.3, z + Math.sin(a) * 0.62, 0.46, 0.6, 0.46, { bevel: 0.06 }); } P.add('#123a52', x, 0.36, z, 0.9, 0.1, 0.9, flat);
  for (const s of [-1, 1]) P.add(DARK, x + s * 0.62, 1.1, z, 0.12, 1.4, 0.12, o); P.add('shingles', x, 1.9, z, 1.8, 0.3, 1.2, { tint: ROOFS[0] }); P.add('shingles', x, 2.14, z, 1.8, 0.24, 0.6, { tint: ROOFS[0] }); P.add(DARK, x, 1.5, z, 1.3, 0.1, 0.1, o); P.add(WOOD, x + 0.1, 0.86, z, 0.26, 0.26, 0.26, flat);
}
// ── the farms ──  each stands in a yard, a little back from its middle so there is room in front
export function windmill(P, rand, x, z, lamp) {               // the sails are a separate group, so they can turn: see sails()
  for (let y = 0; y < 5; y++) { const w = 3.2 - y * 0.32; P.add(y ? 'plaster' : 'rock', x, y + 0.5, z - 1, w, 1, w, { tint: y ? dim([1, 0.97, 0.9], rand, 0.94) : [0.9, 0.9, 0.95], bevel: 0.12 }); }
  P.add('shingles', x, 5.2, z - 1, 2.3, 0.4, 2.3, { tint: ROOFS[0] }); P.add('shingles', x, 5.6, z - 1, 1.6, 0.4, 1.6, { tint: ROOFS[0] }); P.add('shingles', x, 6.0, z - 1, 0.9, 0.4, 0.9, { tint: ROOFS[0] });
  P.add('#5a3a24', x, 0.7, z + 0.64, 0.7, 1.4, 0.1, flat); P.add(LIT, x, 2.6, z + 0.32, 0.4, 0.5, 0.1, flat); P.add(LIT, x + 1.46, 1.6, z - 1, 0.1, 0.5, 0.4, flat);
  for (const [dx, dz] of [[-1.5, 1.1], [-1.1, 1.6], [-1.9, 1.6]]) P.add('leaves_pale', x + dx, 0.28, z + dz, 0.46, 0.56, 0.4, { bevel: 0.12, tint: [0.95, 0.88, 0.72] });       // sacks
  lamp(0xffb060, x + 0.4, 1.4, z + 1.6, 8, 7);
}
export const SAILS = { y: 4.3, dz: 0.2 };                    // where the middle of the sails is
export function sails(P) {                                   // built round 0, 0, 0 and facing south
  P.add(DARK, 0, 0, 0.1, 0.36, 0.36, 0.5, o);
  for (let i = 0; i < 4; i++) { const [a, b] = [[0, 1], [1, 0], [0, -1], [-1, 0]][i]; P.add(DARK, a * 1.5, b * 1.5, 0.24, a ? 3 : 0.12, b ? 3 : 0.12, 0.1, o); for (let k = 0; k < 4; k++) P.add(CREAM, a * (0.8 + k * 0.58) + b * 0.34, b * (0.8 + k * 0.58) - a * 0.34, 0.24, 0.52, 0.52, 0.05, flat); }
}
export function barn(P, rand, x, z, lamp) {
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) for (let y = 0; y < 2; y++) P.add('planks', x - 2 + i + 0.5, y + 0.5, z - 2.5 + k + 0.5, 1, 1, 1, { tint: dim([1.25, 0.42, 0.36], rand, 0.88) });
  for (let k = 0; k < 4; k++) P.add('shingles', x, 2.24 + k * 0.44, z - 1, 4.8, 0.44, 3.9 - k * 1.0, { tint: [0.55, 0.5, 0.6], gap: 0.01 });
  for (const s of [-1, 1]) { P.add(CREAM, x + s * 0.8, 0.8, z + 0.54, 0.1, 1.6, 0.08, flat); } P.add(CREAM, x, 1.6, z + 0.54, 1.7, 0.1, 0.08, flat); P.add('#2a1820', x, 0.78, z + 0.52, 1.5, 1.5, 0.06, flat);
  P.add('leaves_pale', x + 2.9, 0.4, z, 0.9, 0.8, 1.1, { bevel: 0.2, tint: C.straw }); P.add('leaves_pale', x + 2.9, 1.1, z - 0.1, 0.8, 0.7, 0.9, { bevel: 0.2, tint: C.straw }); P.add('leaves_pale', x + 2.8, 0.35, z - 1.3, 0.9, 0.7, 0.9, { bevel: 0.2, tint: C.straw });
  for (const [dx, dz, c] of [[-1.7, 1.5, CREAM], [-1.0, 2.1, '#c98a5a'], [-2.3, 2.2, CREAM]]) { P.add(c, x + dx, 0.2, z + dz, 0.34, 0.26, 0.24, flat); P.add(c, x + dx + 0.16, 0.4, z + dz, 0.16, 0.2, 0.16, flat); P.add('#f0506a', x + dx + 0.16, 0.53, z + dz, 0.06, 0.08, 0.12, flat); P.add('#ff8a34', x + dx + 0.28, 0.4, z + dz, 0.08, 0.05, 0.06, flat); }       // hens
  lamp(0xffb060, x, 1.2, z + 1.6, 8, 7);
}
export function hives(P, rand, x, z, lamp) {
  for (const [dx, dz] of [[-1.6, -1.2], [0, -1.5], [1.5, -1.1], [-0.9, 0.3]]) { P.add(DARK, x + dx, 0.14, z + dz, 0.9, 0.28, 0.9, o); for (let k = 0; k < 3; k++) P.add('planks', x + dx, 0.42 + k * 0.3, z + dz, 0.78 - k * 0.06, 0.28, 0.78 - k * 0.06, { tint: dim([1.5, 1.2, 0.62], rand, 0.9), bevel: 0.05 }); P.add('#4a3020', x + dx, 0.4, z + dz + 0.4, 0.26, 0.1, 0.04, flat); P.add(CREAM, x + dx, 1.28, z + dz, 0.9, 0.12, 0.9, flat); }
  for (let i = 0; i < 26; i++) { const a = rand() * 6.283, r = 1.6 + rand() * 1.4, t = [C.violet, C.pink, C.sun, C.white][i % 4]; P.add('leaves_pale', x + Math.cos(a) * r, 0.16, z + Math.sin(a) * r, 0.14, 0.32, 0.14, { plain: true, tint: C.green }); P.add('leaves_pale', x + Math.cos(a) * r, 0.36, z + Math.sin(a) * r, 0.2, 0.16, 0.2, { plain: true, tint: t }); }
  lamp(0xffd27a, x, 1.2, z + 1.2, 6, 6);
}

// ── the hidden places ──  (x, z) is the middle of each; they are about five blocks across from there
const flowers = (P, rand, x, z, count, from, to, tints) => { for (let i = 0; i < count; i++) { const a = rand() * 6.283, r = from + Math.sqrt(rand()) * (to - from), fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r, h = 0.2 + rand() * 0.22; P.add('leaves_pale', fx, h / 2, fz, 0.1, h, 0.1, { plain: true, tint: C.green }); P.add('leaves_pale', fx, h + 0.07, fz, 0.22, 0.18, 0.22, { plain: true, tint: dim(tints(a, r, i), rand, 0.86) }); } };
export const HIDDEN = {
  orchard(P, rand, x, z) {
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      if (i === 1 && k === 1) continue; const tx = x + i * 2.5, tz = z + k * 2.4; P.add('bark', tx, 0.55, tz, 0.3, 1.1, 0.3, { bevel: 0.06 }); P.add('leaves_pale', tx, 1.5, tz, 1.5, 0.9, 1.5, { bevel: 0.14, tint: dim([0.2, 0.56, 0.12], rand) }); P.add('leaves_pale', tx, 2.1, tz, 1.0, 0.5, 1.0, { bevel: 0.14, tint: dim([0.2, 0.56, 0.12], rand) });
      for (let n = 0; n < 7; n++) { const a = n * 0.9 + i + k * 2; P.add(n % 3 ? '#f0404a' : '#ffd23c', tx + Math.cos(a) * 0.74, 1.25 + (n % 3) * 0.28, tz + Math.sin(a) * 0.74, 0.17, 0.17, 0.17, flat); }
    }
    for (const [dx, dz] of [[1.8, 3.3], [3.5, 1.4]]) { P.add(WOOD, x + dx, 0.2, z + dz, 0.6, 0.4, 0.6, flat); for (const [a, b] of [[-0.12, -0.1], [0.14, 0.08], [-0.08, 0.16], [0.1, -0.14]]) P.add('#f0404a', x + dx + a, 0.46, z + dz + b, 0.2, 0.18, 0.2, flat); }
    for (const s of [-0.16, 0.16]) P.add(WOOD, x + 0.9 + s, 0.9, z + 0.4, 0.06, 1.8, 0.06, o); for (let y = 0.3; y < 1.8; y += 0.3) P.add(WOOD, x + 0.9, y, z + 0.4, 0.36, 0.05, 0.06, flat);
  },
  shrine(P, rand, x, z, glow) {
    const blue = glow('#3af0e0', 0.9); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; P.add('rock_moss', x + Math.cos(a) * 2.3, 0.16, z + 0.6 + Math.sin(a) * 1.7, 0.6, 0.36 + (i % 3) * 0.08, 0.6, { bevel: 0.08, tint: dim([1, 1, 1], rand) }); }
    P.add('#1f6a96', x, 0.1, z + 0.6, 4.0, 0.1, 2.8, flat); for (const [dx, dz] of [[-0.9, 0.4], [0.7, 1.2], [1.1, 0.1]]) { P.add('#5aa84e', x + dx, 0.17, z + dz, 0.44, 0.04, 0.44, flat); P.add('#ffb4d0', x + dx, 0.26, z + dz, 0.16, 0.14, 0.16, flat); }
    for (const s of [-1, 1]) for (let y = 0; y < 5; y++) P.add('rock_carved', x + s * 1.1, y * 0.5 + 0.25, z - 2.2, 0.6, 0.5, 0.6); P.add('rock', x, 2.7, z - 2.2, 3.2, 0.4, 0.9); P.add('rock_moss', x, 3.05, z - 2.2, 2.4, 0.3, 0.7); P.add(blue, x, 1.1, z - 2.3, 0.5, 0.9, 0.3, flat); P.add('rock', x, 0.35, z - 2.2, 1.0, 0.7, 0.7);
    for (const [dx, dz] of [[-2.6, -1.5], [2.5, -1.4], [-1.9, 2.7]]) { P.add('rock', x + dx, 0.3, z + dz, 0.4, 0.6, 0.4); P.add(LIT, x + dx, 0.72, z + dz, 0.16, 0.24, 0.16, flat); }
  },
  cove(P, rand, x, z) {                                      // the edge of the island is to the east: a jetty, and a boat that hangs from a balloon
    for (let k = 0; k < 13; k++) P.add('planks', x + 1.6 + k * 0.5, 0.06, z + 0.4, 0.5, 0.14, 1.5, { gap: 0.05, bevel: 0.03, tint: dim([1.1, 1.0, 0.9], rand) }); for (const dx of [2, 4.6, 7.4]) for (const s of [-1, 1]) P.add(DARK, x + dx, -0.1, z + 0.4 + s * 0.8, 0.18, 1.5, 0.18, o);
    const bx = x + 9.6, bz = z + 0.4; P.add(WOOD, bx, -0.05, bz, 1.5, 0.5, 3.0, { bevel: 0.16, gap: 0 }); P.add(DARK, bx, 0.22, bz, 1.1, 0.06, 2.5, flat); P.add(WOOD, bx, 0.3, bz - 0.4, 1.2, 0.08, 0.3, flat);
    for (const [dx, dz] of [[-0.6, -1.2], [0.6, -1.2], [-0.6, 1.2], [0.6, 1.2]]) P.add('#c9b98a', bx + dx * 0.9, 1.5, bz + dz * 0.9, 0.04, 2.6, 0.04, flat); P.add('#f0506a', bx, 3.5, bz, 2.4, 1.5, 3.2, { gap: 0, bevel: 0.5 }); P.add(CREAM, bx, 3.5, bz, 2.46, 0.5, 3.26, { gap: 0, bevel: 0.16 });
    for (const [dx, dy, dz] of [[-1.6, 0, -1.4], [-0.6, 0, -1.6], [-1.1, 0.85, -1.5], [-2.2, 0, 1.6]]) P.add('planks', x + dx, 0.42 + dy, z + dz, 0.85, 0.82, 0.85, { bevel: 0.05, tint: dim([1, 0.9, 0.8], rand) }); P.add('#4a6a8a', x - 1.2, 1.74, z - 1.5, 1.8, 0.1, 1.3, flat);
    P.add(DARK, x + 1.3, 1.0, z - 0.9, 0.12, 2.0, 0.12, o); P.add(LIT, x + 1.3, 2.1, z - 0.9, 0.3, 0.36, 0.3, flat);
  },
  circle(P, rand, x, z, glow) {                              // nine places, three of them empty until Ivo has his stones back
    const rune = glow('#7ce8ff', 1.4);
    for (let i = 0; i < 9; i++) { if (i % 3 === 1) continue; this.stone(P, rand, x, z, i, rune); }
    P.add('rock_carved', x, 0.2, z, 1.6, 0.4, 1.6); P.add(rune, x, 0.42, z, 0.7, 0.06, 0.7, flat); flowers(P, rand, x, z, 40, 1.4, 4.8, () => C.white);
  },
  stone(P, rand, x, z, i, rune) { const a = i / 9 * 6.283 + 0.35, sx = x + Math.cos(a) * 3.3, sz = z + Math.sin(a) * 3.1, h = 2.2 + (i * 7 % 5) * 0.22; P.add(i % 2 ? 'rock_moss' : 'rock', sx, h / 2, sz, 0.8, h, 0.6, { bevel: 0.14, tint: [1.1, 1.1, 1.18] }); P.add(rune, sx, h * 0.62, sz + 0.31, 0.14, 0.5, 0.03, flat); P.add(rune, sx + 0.41, h * 0.5, sz, 0.03, 0.4, 0.14, flat); },
  meadow(P, rand, x, z) {
    flowers(P, rand, x, z, 330, 0.9, 4.9, (a, r, i) => [C.red, C.pink, C.white, C.sun, C.lilac, C.violet][Math.floor((a / 6.283 * 6 + r * 0.6)) % 6] || C.pink);
    P.add(WOOD, x, 0.4, z - 0.2, 1.5, 0.1, 0.5, o); P.add(DARK, x, 0.66, z - 0.44, 1.5, 0.4, 0.08, o); for (const s of [-0.6, 0.6]) P.add(DARK, x + s, 0.2, z - 0.2, 0.1, 0.4, 0.44, o);
  },
  lake(P, rand, x, z, glow) {
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, t = [[1, 0.8, 0.84], [1, 0.88, 0.7], [0.75, 0.95, 0.92], [0.9, 0.82, 1]][i % 4]; P.add('plaster', x + Math.cos(a) * 4.2, 0.12, z + Math.sin(a) * 3.5, 0.9, 0.3 + (i % 4) * 0.06, 0.9, { bevel: 0.12, tint: dim(t, rand) }); }
    for (const [w, d] of [[7.6, 4.4], [6.2, 6.0], [4.4, 6.8]]) P.add(glow('#58d0e8', 0.35), x, 0.09, z, w, 0.06, d, flat); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.5 + i * 0.16; P.add('#ffcb52', x + Math.cos(a) * r, 0.14, z + Math.sin(a) * r * 0.8, 0.13, 0.03, 0.13, flat); }
    P.add('planks', x + 1.0, 0.24, z + 3.4, 0.9, 0.1, 2.2, { tint: [1.2, 1.1, 1] });
  },
  garden(P, rand, x, z) {                                    // beds of one colour each, with cloth hung up to dry
    const beds = [C.red, C.orange, C.sun, C.green, tone('#3ad8d0'), tone('#58a0f4'), C.violet, C.pink];
    beds.forEach((t, i) => { const bx = x - 3.2 + (i % 4) * 2.1, bz = z - 1.6 + Math.floor(i / 4) * 2.7; P.add('dirt', bx, 0.1, bz, 1.6, 0.24, 1.8, { tint: [0.8, 0.7, 0.66] }); for (let n = 0; n < 14; n++) { const fx = bx - 0.6 + (n % 4) * 0.4, fz = bz - 0.65 + Math.floor(n / 4) * 0.42; P.add('leaves_pale', fx, 0.36, fz, 0.1, 0.3, 0.1, { plain: true, tint: C.green }); P.add('leaves_pale', fx, 0.56, fz, 0.26, 0.2, 0.26, { plain: true, tint: dim(t, rand) }); } });
    for (const s of [-3.6, 0, 3.6]) P.add(DARK, x + s, 1.0, z - 3.6, 0.12, 2.0, 0.12, o); P.add('#c9b98a', x, 1.9, z - 3.6, 7.2, 0.04, 0.04, flat); ['#f0506a', '#ff8a34', '#ffd23c', '#3ad8d0', '#a47cf0'].forEach((c, i) => P.add(c, x - 2.9 + i * 1.4 + (i > 1 ? 0.2 : 0), 1.35, z - 3.6, 1.0, 1.1, 0.05, flat));
  },
};
