// The little underground village of a settled dungeon, seen when you visit it (src/visit.js).
// findSpots works out where houses may stand on a floor: flat floor with room above it, clear of the plants,
// crystals, ladders and traps that belong to the dungeon. makeVillage builds the houses on the spots it is given,
// from the same Bricks, surfaces and tints as the cottages above ground (src/country.js), and hands back what
// src/world.js needs to light them: the lamps (lit into the stone with the dungeon's own glow), the glass of the
// windows and lanterns (which shines by itself), and where the chimneys, doors and paths are.
import * as THREE from 'three';
import { Bricks } from './town.js';
import { rng } from './sim/rng.js';
import { tone } from './country.js';
import { dressInside } from './inside.js';
import { DUNGEON_SHOPS, shopOn } from './game/visittalk.js';

// Cool dungeons (teal, violet) get warm roofs and warm walls; warm ones (peach, rose, amber) get cool roofs and pale walls, so a house never melts into its stone
const COOL = new Set(['cistern', 'lilac', 'glowcap', 'web', 'spore']);
const WARM_ROOFS = [[1.0, 0.62, 0.42], [0.95, 0.42, 0.3], [0.9, 0.7, 0.28], [1.0, 0.5, 0.2]], COOL_ROOFS = [[0.26, 0.4, 0.78], [0.2, 0.55, 0.6], [0.3, 0.52, 0.38], [0.46, 0.34, 0.74]];
const WARM_WALLS = [[1, 0.8, 0.58], [1, 0.72, 0.62], [1, 0.88, 0.6], [0.98, 0.78, 0.7]], COOL_WALLS = [[0.9, 0.96, 1], [0.86, 0.94, 0.96], [0.94, 0.98, 0.9]];
const THATCH = [0.96, 0.8, 0.42], DARK = '#4a3020', WOOD = '#8a5c38', CREAM = '#f6efd8', DOOR = '#5a3a24', STRAW = tone('#f0d488');
const BLOOM = ['#f0506a', '#ffd23c', '#ff9ac0', '#fff4dc', '#a47cf0', '#ff8a34'].map(tone), GREEN = tone('#6fae4a'), SHUT = ['#3a8ac0', '#c8402f', '#4a9a5a', '#a47cf0', '#e08a2a'];
const flat = { gap: 0, bevel: 0.02 }, o = { gap: 0, bevel: 0.03 };
const dim = (t, r, lo = 0.88) => { const k = lo + r() * (1 - lo); return [t[0] * k, t[1] * k, t[2] * k]; };

// How many houses a visit can show on one floor before the next floor gets some
export const PER_FLOOR = 3;
const NEED = 3;                                // rows of open air a house needs over its floor

// Where houses may stand on this floor, best first. Each is { x, y, C, a, b, id }: the middle of the house, the floor it stands
// on, the room above it, and the ends of the stretch of floor it is on. The same floor always gives the same list.
export function findSpots(floor, dungeonId, floorIndex) {
  const G = floor.grid, W = G.w, H = G.h, R = rng(dungeonId * 131 + floorIndex * 17 + 5);
  const air = (x, y) => x >= 0 && x < W && y >= 0 && y < H && G.get(x, y) === '.' && !G.ladder(x, y), solid = (x, y) => x >= 0 && x < W && y >= 0 && y < H && G.get(x, y) === '#';
  const blocked = new Set(), block = (x0, x1, y0, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) blocked.add(y * 1000 + x); };
  for (const d of floor.decor || []) if (!d.hanging && d.z > -0.5) block(Math.floor(d.x) - 1 - (d.count > 3 ? 1 : 0), Math.floor(d.x) + 1 + (d.count > 3 ? 1 : 0), Math.floor(d.y) - 1, Math.floor(d.y) + 1);
  for (const t of floor.traps || []) block(Math.floor(t.x0) - 1, Math.ceil(t.x1) + 1, Math.floor(t.y) - 4, Math.floor(t.y) + 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (G.ladder(x, y)) block(x - 1, x + 1, y, y);
  const clear = (x, y) => { let n = 0; while (air(x, y + n) && n < 14) n++; return n; };
  const runs = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const ok = (q) => air(q, y) && solid(q, y - 1) && !blocked.has(y * 1000 + q) && clear(q, y) >= NEED;
    if (!ok(x) || (ok(x - 1))) continue;
    let b = x; while (ok(b + 1)) b++;
    if (b - x + 1 >= 4) runs.push({ a: x, b: b + 1, y, n: b - x + 1 });
  }
  const spots = [];
  for (const r of runs) {
    const k = Math.floor((r.n + 1) / 4.6), slot = r.n / k;
    for (let i = 0; i < k; i++) {
      const x = r.a + slot * (i + 0.5) + (R() - 0.5) * Math.max(0, slot - 3.8) * 0.5;
      let C = 14; for (let cx = Math.floor(x - 1.5); cx <= Math.floor(x + 1.5); cx++) C = Math.min(C, clear(cx, r.y));
      if (C >= NEED) spots.push({ x, y: r.y, C, a: r.a, b: r.b, id: r.y * 1000 + Math.round(x * 4) });
    }
  }
  if (!spots.length) return [];
  const widest = runs.reduce((m, r) => (r.n > m.n ? r : m), runs[0]), hub = { x: (widest.a + widest.b) / 2, y: widest.y };       // a village grows round its widest piece of floor
  const away = (s) => Math.hypot(s.x - hub.x, (s.y - hub.y) * 3) + R() * 2.5;
  return spots.map((s) => ({ s, k: away(s) })).sort((p, q) => p.k - q.k).map((p) => p.s);
}

// Build a village on the given spots (from findSpots). people: how many live in each house, for the number of windows lit.
export const villageFor = (spots, count, dungeonId, floorIndex, theme, extra = {}) => (taken) => {      // what src/world.js asks for: houses that leave the dungeon's own furnishings alone
  const free = spots.filter((s) => !taken.some(([tx, ty]) => Math.abs(ty - s.y) < 1.5 && Math.abs(tx + 0.5 - s.x) < 2.4));
  return makeVillage(free.slice(0, count), dungeonId, floorIndex, theme, { ...extra, taken });
};
const clamp1 = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function makeVillage(spots, dungeonId, floorIndex, theme, extra = {}) {
  const N = extra.N || 0;
  const cool = COOL.has(theme), ROOFS = cool ? WARM_ROOFS : COOL_ROOFS, WALLS = cool ? WARM_WALLS : COOL_WALLS;
  const R = rng(dungeonId * 977 + floorIndex * 31 + 11), B = new Bricks(R), glass = [], lights = [], halos = [], info = { houses: [], chimneys: [], runs: [], shop: null, things: [] };
  const put = (m, x, y, z, w, h, d, op) => B.add(m, x, y, z, w, h, d, op);
  const lamp = (hex, x, y, z, power, range, size) => { lights.push({ color: new THREE.Color(hex), x, y, z, power, range }); halos.push({ color: hex, x, y, z: z - 0.1, size }); };
  const bloom = (x, y, z, big = 1) => { const h = (0.14 + R() * 0.16) * big, c = BLOOM[Math.floor(R() * BLOOM.length)]; put('leaves_pale', x, y + h / 2, z, 0.05, h, 0.05, { plain: true, tint: dim(GREEN, R, 0.75) }); put('leaves_pale', x, y + h + 0.04, z, 0.13, 0.1, 0.13, { plain: true, tint: dim(c, R, 0.9) }); };
  spots.forEach((s, n) => {
    const kind = s.C >= 4.5 && n % 3 === 1 ? 1 : n % 3 === 2 ? 2 : 0, side = (dungeonId + floorIndex + n) % 2 ? 1 : -1;
    const w = [3.0, 2.3, 2.5][kind], wh = [Math.max(1.3, Math.min(1.5, s.C - 1.75)), 2.15, 1.25][kind], rh = kind === 1 ? 0.84 : kind === 2 ? 0.7 : 0.84;
    const zf = 0.08, zb = -0.72, zc = (zf + zb) / 2, d = zf - zb, x0 = s.x - w / 2, y0 = s.y, top = y0 + 0.1 + wh, wall = WALLS[(dungeonId + n * 2 + floorIndex) % WALLS.length], roof = kind === 2 ? THATCH : ROOFS[(dungeonId * 3 + n + floorIndex * 2) % ROOFS.length];
    const doorX = x0 + w * (side < 0 ? 0.27 : 0.73), winX = x0 + w * (side < 0 ? 0.74 : 0.26);
    // body: a low stone footing, plastered walls, a timber frame
    put('rock', s.x, y0 + 0.05, zc, w + 0.14, 0.12, d + 0.12, { tint: [0.85, 0.85, 0.92], bevel: 0.04 });
    put('plaster', s.x, y0 + 0.1 + wh / 2, zc, w, wh, d, { tint: dim(wall, R, 0.92), bevel: 0.05, gap: 0.01 });
    for (const sx of [-1, 1]) put(DARK, s.x + sx * (w / 2 - 0.06), y0 + 0.1 + wh / 2, zf + 0.01, 0.13, wh + 0.02, 0.09, o);
    put(DARK, s.x, top - 0.04, zf + 0.01, w + 0.04, 0.12, 0.09, o);
    if (kind === 1) { put(DARK, s.x, y0 + 0.1 + wh * 0.48, zf + 0.01, w, 0.1, 0.09, o); for (const sx of [-1, 1]) put(DARK, s.x + sx * 0.28, y0 + 0.1 + wh * 0.74, zf + 0.012, 0.07, wh * 0.52, 0.07, o); }
    // roof: stepped courses, wider at the foot, with the eaves reaching over the front
    for (let k = 0; k < 3; k++) { const rw = Math.max(0.7, w + 0.55 - k * (kind === 1 ? 0.62 : 0.8)); put(cool ? 'shingles' : 'plaster', s.x, top + 0.14 + k * rh / 3, zc + 0.1, rw, rh / 3 + 0.01, d + 0.4 - k * 0.1, { tint: dim(roof.map((c) => c * (cool ? 1.3 : 1.05)), R, 0.88 + k * 0.04), gap: 0.01, bevel: 0.04 }); }
    put(DARK, s.x, top + 0.02, zf + 0.22, w + 0.5, 0.07, 0.07, o);
    // a chimney that stays under the roof of the room
    const cx = x0 + w * (side < 0 ? 0.82 : 0.18), tip = Math.min(top + rh + 0.38, y0 + s.C - 0.2);
    put('plaster', cx, (top + tip) / 2 - 0.1, zb + 0.34, 0.36, tip - top + 0.2, 0.34, { tint: [0.62, 0.4, 0.34], bevel: 0.04 }); put('plaster', cx, tip + 0.04, zb + 0.34, 0.46, 0.09, 0.44, { tint: [0.4, 0.3, 0.28], bevel: 0.03 });
    info.chimneys.push({ x: cx, y: tip + 0.12, z: zb + 0.34 });
    // door: framed, with a step and a lamp over it
    put(DARK, doorX, y0 + 0.66, zf + 0.012, 0.68, 1.08, 0.07, o); put(DOOR, doorX, y0 + 0.62, zf + 0.04, 0.54, 1.0, 0.06, flat);
    put('#ffcb52', doorX + 0.17 * (side < 0 ? 1 : -1), y0 + 0.6, zf + 0.085, 0.06, 0.06, 0.03, flat); put(DARK, doorX, y0 + 0.62, zf + 0.075, 0.5, 0.05, 0.02, flat); put('rock', doorX, y0 + 0.07, zf + 0.2, 0.86, 0.1, 0.34, { tint: [0.9, 0.9, 0.96], bevel: 0.04 });
    // windows, lit from inside
    const windows = kind === 1 ? [[winX, y0 + 0.1 + wh * 0.28], [winX, y0 + 0.1 + wh * 0.72], [doorX, y0 + 0.1 + wh * 0.8]] : [[winX, y0 + 0.1 + wh * 0.58]];
    windows.forEach(([wx, wy], i) => {
      put(CREAM, wx, wy, zf + 0.03, 0.56, 0.5, 0.06, flat); glass.push({ color: '#ffc866', x: wx, y: wy, z: zf + 0.065, w: 0.42, h: 0.36, d: 0.04 });
      put(DARK, wx, wy, zf + 0.1, 0.04, 0.38, 0.03, flat); put(DARK, wx, wy, zf + 0.1, 0.44, 0.04, 0.03, flat);
      const shut = tone(SHUT[(n + i + floorIndex) % SHUT.length]); for (const sx of [-1, 1]) put('planks', wx + sx * 0.37, wy, zf + 0.05, 0.14, 0.5, 0.05, { tint: shut, gap: 0, bevel: 0.02 });
      if (i < 2) { put(WOOD, wx, wy - 0.32, zf + 0.09, 0.6, 0.15, 0.15, flat); for (let k = 0; k < 4; k++) bloom(wx - 0.21 + k * 0.14, wy - 0.24, zf + 0.09, 0.7); }
    });
    lamp('#ffb060', winX, y0 + 0.1 + wh * 0.6, zf + 0.9, 1.4, 4.4, 1.2);
    if (N >= 2) {                                                              // decoration 2: hanging baskets under the eaves, and fuller window boxes
      const pal = BLOOM, pick = () => pal[Math.floor(R() * pal.length)];
      for (const bx of [x0 + 0.2, x0 + w - 0.2]) {
        put(DARK, bx, top - 0.04, zf + 0.15, 0.06, 0.06, 0.3, o); put(DARK, bx, top - 0.2, zf + 0.3, 0.025, 0.3, 0.025, flat); put(DARK, bx + 0.12, top - 0.2, zf + 0.3, 0.025, 0.3, 0.025, flat); put(DARK, bx - 0.12, top - 0.2, zf + 0.3, 0.025, 0.3, 0.025, flat);
        put(WOOD, bx, top - 0.42, zf + 0.3, 0.34, 0.14, 0.3, flat); put('leaves_pale', bx, top - 0.3, zf + 0.3, 0.32, 0.1, 0.28, { plain: true, tint: dim(GREEN, R, 0.8) });
        const c1 = pick(); for (let k = 0; k < 5; k++) put('leaves_pale', bx - 0.12 + (k % 3) * 0.12, top - 0.22 + (k >> 1) * 0.03, zf + 0.22 + (k % 2) * 0.1, 0.13, 0.11, 0.13, { plain: false, bevel: 0.03, gap: 0.005, tint: dim(R() < 0.7 ? c1 : pick(), R, 0.95).map((v) => v * 1.15) });
        for (const sx of [-0.12, 0, 0.12]) { const len = 0.2 + R() * 0.3; put('leaves_pale', bx + sx, top - 0.5 - len / 2, zf + 0.42, 0.05, len, 0.05, { plain: true, tint: dim(GREEN, R, 0.8) }); put('leaves_pale', bx + sx, top - 0.5 - len, zf + 0.42, 0.1, 0.09, 0.1, { bevel: 0.03, gap: 0.005, tint: c1.map((v) => v * 1.15) }); }
      }
      for (const [wx, wy] of windows.slice(0, 2)) for (let k = 0; k < 5; k++) { const len = 0.12 + R() * 0.16, tx2 = wx - 0.24 + k * 0.12; put('leaves_pale', tx2, wy - 0.4 - len / 2, zf + 0.17, 0.05, len, 0.05, { plain: true, tint: dim(GREEN, R, 0.8) }); if (k % 2) put('leaves_pale', tx2, wy - 0.4 - len, zf + 0.17, 0.09, 0.08, 0.09, { bevel: 0.03, gap: 0.005, tint: pick().map((v) => v * 1.15) }); }
      if (kind === 1) { const [wx, wy] = windows[2]; put(WOOD, wx, wy - 0.32, zf + 0.09, 0.6, 0.15, 0.15, flat); for (let k = 0; k < 4; k++) bloom(wx - 0.21 + k * 0.14, wy - 0.24, zf + 0.09, 0.7); }
    }
    // a lantern post by the door, and a tub of flowers on the other side of it
    const lx = doorX + (side < 0 ? 0.62 : -0.62) * (kind === 1 ? 0.9 : 1), tx = doorX - (side < 0 ? 0.62 : -0.62) * (kind === 1 ? 0.9 : 1);
    if (lx > s.a + 0.3 && lx < s.b - 0.3) {
      put(DARK, lx, y0 + 0.62, zf + 0.2, 0.08, 1.24, 0.08, o); put(DARK, lx, y0 + 0.08, zf + 0.2, 0.2, 0.16, 0.2, o); put(DARK, lx, y0 + 1.38, zf + 0.2, 0.3, 0.06, 0.3, o);
      glass.push({ color: '#ffb64a', x: lx, y: y0 + 1.22, z: zf + 0.2, w: 0.18, h: 0.24, d: 0.18 }); lamp('#ffa83a', lx, y0 + 1.22, zf + 0.5, 2.7, 5.2, 1.9);
    }
    if (tx > s.a + 0.3 && tx < s.b - 0.3) { put(WOOD, tx, y0 + 0.17, zf + 0.22, 0.5, 0.3, 0.3, flat); put(DARK, tx, y0 + 0.3, zf + 0.22, 0.54, 0.05, 0.34, flat); for (let k = 0; k < 6; k++) bloom(tx - 0.2 + (k % 3) * 0.2, y0 + 0.3, zf + 0.14 + (k >> 1) * 0.1, 1.2); }
    // what lies about: a barrel and a crate, or sacks, or a bench
    const extra = (n + floorIndex) % 3, ex = side < 0 ? s.x + w / 2 + 0.55 : s.x - w / 2 - 0.55;
    if (ex > s.a + 0.2 && ex < s.b - 0.2) {
      if (extra === 0) { put('planks', ex, y0 + 0.24, zf + 0.12, 0.4, 0.46, 0.4, { tint: [1.1, 0.9, 0.8], bevel: 0.07 }); for (const dy of [0.12, 0.38]) put(DARK, ex, y0 + dy, zf + 0.12, 0.42, 0.04, 0.42, flat); put('planks', ex + 0.4 * (side < 0 ? 1 : -1), y0 + 0.17, zf + 0.15, 0.32, 0.32, 0.32, { tint: [1.1, 1.0, 0.85], bevel: 0.04 }); }
      else if (extra === 1) { put('leaves_pale', ex, y0 + 0.14, zf + 0.15, 0.42, 0.28, 0.34, { bevel: 0.12, tint: [0.95, 0.88, 0.72] }); put('leaves_pale', ex + 0.34 * (side < 0 ? 1 : -1), y0 + 0.12, zf + 0.25, 0.34, 0.24, 0.3, { bevel: 0.12, tint: [0.9, 0.82, 0.68] }); }
      else { put('planks', ex, y0 + 0.3, zf + 0.15, 0.8, 0.07, 0.26, { tint: [1.1, 0.95, 0.85] }); for (const sx of [-0.3, 0.3]) put(DARK, ex + sx, y0 + 0.14, zf + 0.15, 0.07, 0.28, 0.2, o); }
    }
    // a bed of flowers with a low stone edge along the front, on each side of the door where there is room
    for (const sx of [-1, 1]) {
      const bx = doorX + sx * (side * sx > 0 ? 1.12 : 1.1) * (kind === 1 ? 0.8 : 1) + (sx < 0 ? 0 : 0), len = kind === 1 ? 0.7 : 0.95;
      if (bx - len / 2 < s.a + 0.1 || bx + len / 2 > s.b - 0.1 || bx - len / 2 < x0 - 0.3 || bx + len / 2 > x0 + w + 0.3 || (lx !== undefined && Math.abs(bx - lx) < 0.45) || Math.abs(bx - tx) < 0.5) continue;
      put('dirt', bx, y0 + 0.05, zf + 0.34, len, 0.1, 0.34, { tint: [0.8, 0.7, 0.66], bevel: 0.03 });
      for (let k = 0; k <= len / 0.22; k++) put('rock', bx - len / 2 + k * 0.22, y0 + 0.09, zf + 0.52, 0.2, 0.14, 0.12, { plain: true, tint: dim([0.9, 0.9, 0.96], R, 0.85) });
      for (let k = 0; k < 11; k++) bloom(bx - len / 2 + 0.06 + R() * (len - 0.12), y0 + 0.08, zf + 0.22 + R() * 0.24, 1.3);
    }
    // bunting from the lantern post to the eaves
    if (lx > s.a + 0.3 && lx < s.b - 0.3) {
      const ex2 = x0 + (lx > s.x ? w + 0.2 : -0.2), n = 8, ay = y0 + 1.36, by = top + 0.02;
      for (let k = 1; k < n; k++) { const f = k / n, fx = lx + (ex2 - lx) * f, fy = ay + (by - ay) * f - Math.sin(f * Math.PI) * 0.12; put('#' + ['f0506a', 'ffd23c', '3a8ac0', 'fff4dc', '4a9a5a'][k % 5], fx, fy - 0.07, zf + 0.2 + (zf - zf) , 0.1, 0.14, 0.02, flat); }
    }
    // flowers scattered along the front of the house
    for (let k = 0; k < 9; k++) { const fx = s.x - w / 2 - 0.2 + R() * (w + 0.4); if (fx > s.a + 0.15 && fx < s.b - 0.15 && Math.abs(fx - doorX) > 0.5) bloom(fx, y0, zf + 0.1 + R() * 0.26); }
    if (n === 0 && extra.shop !== false) {                    // the first house on a floor is a shop: a striped awning over its window, a counter of goods, a board with its colours over the door
      const id = shopOn(dungeonId, floorIndex), q = DUNGEON_SHOPS[id], wy = y0 + 0.1 + wh * (kind === 1 ? 0.28 : 0.58), cy = Math.min(wy + 0.42, top + 0.02);
      for (let k = 0; k < 7; k++) for (let j = 0; j < 3; j++) put(q.awning[k % 2], winX - 0.6 + k * 0.2, cy - j * 0.07, zf + 0.12 + j * 0.16, 0.2, 0.05, 0.17, flat);
      for (let k = 0; k < 7; k++) put(q.awning[k % 2], winX - 0.6 + k * 0.2, cy - 0.21, zf + 0.53, 0.2, 0.1, 0.03, flat);
      put('planks', winX, y0 + 0.44, zf + 0.46, 1.25, 0.07, 0.4, { tint: [1.15, 0.95, 0.8] }); put('planks', winX, y0 + 0.21, zf + 0.46, 1.1, 0.4, 0.3, { tint: [0.9, 0.7, 0.55] });
      for (let k = 0; k < 7; k++) { const h = 0.09 + (k % 3) * 0.035; put(q.goods[k % q.goods.length], winX - 0.48 + k * 0.16, y0 + 0.48 + h / 2, zf + 0.4 + (k % 2) * 0.13, 0.12, h, 0.12, flat); }
      put(DARK, doorX, y0 + 1.36, zf + 0.12, 0.66, 0.24, 0.05, flat); for (let k = 0; k < 3; k++) put(q.goods[k], doorX - 0.18 + k * 0.18, y0 + 1.36, zf + 0.16, 0.12, 0.12, 0.03, flat);
      lamp('#ffd9a0', winX, y0 + 0.75, zf + 0.9, 1.1, 3.4, 1.0);
      info.shop = { id, name: q.name, x: winX, y: y0, keeperX: clamp1(winX + (doorX > winX ? 1 : -1) * 0.95, s.a + 0.4, s.b - 0.4) };
    }
    info.houses.push({ x: s.x, y: y0, w, doorX, a: s.a + 0.4, b: s.b - 0.4, kind });
  });
  // between neighbouring houses on one floor: a lantern post with flowers round its foot, so the street reads as one place
  const rows = new Map(); for (const h of info.houses) { if (!rows.has(h.y)) rows.set(h.y, []); rows.get(h.y).push(h); }
  for (const [y, hs] of rows) {
    hs.sort((p, q) => p.x - q.x);
    for (let i = 1; i < hs.length; i++) {
      const p = hs[i - 1], q = hs[i], e0 = p.x + p.w / 2, e1 = q.x - q.w / 2, gap = e1 - e0, mx = (e0 + e1) / 2;
      if (gap < 1.1 || gap > 9) continue;
      if (gap >= 1.6) { put(DARK, mx, y + 0.62, 0.3, 0.08, 1.24, 0.08, o); put(DARK, mx, y + 0.08, 0.3, 0.2, 0.16, 0.2, o); put(DARK, mx, y + 1.38, 0.3, 0.3, 0.06, 0.3, o); glass.push({ color: '#ffb64a', x: mx, y: y + 1.22, z: 0.3, w: 0.18, h: 0.24, d: 0.18 }); lamp('#ffa83a', mx, y + 1.22, 0.6, 2.4, 5, 1.8); }
      for (let k = 0; k < 10; k++) bloom(mx + (R() - 0.5) * Math.min(gap - 0.6, 2.2) + (gap >= 1.6 ? 0 : 0), y, 0.1 + R() * 0.4, 1.2);
    }
  }
  for (const r of new Map(spots.map((s) => [s.y * 1000 + s.a, s])).values()) info.runs.push({ y: r.y, a: r.a + 0.4, b: r.b - 0.4 });
  if (extra.floor && extra.dress !== false) info.focus = dressInside({ put, lamp, glass, light: (col, x, y, z, power, range) => lights.push({ color: col, x, y, z, power, range }), floor: extra.floor, dungeonId, floorIndex, theme, houses: info.houses, things: info.things, taken: extra.taken || [], N, busy: !!extra.busy });
  return { bricks: B, glass, lights, halos, info };
}
