// The Far Wilds: area four. A fourth island past the High Crags, reached by a long bridge from the north end of the crags.
// It is four lands in one: a dark forest, a desert of banded rock, a country of clouds and a corner of night full of stars,
// each round the mouth of its own dungeon (17 to 20). Built with dice and bricks of its own, like the crags (area3/island.js).
import * as THREE from 'three';
import { rng } from '../sim/rng.js';
import { SLOTS, DUNGEONS4 } from './index.js';

export const X0 = -13, W = 104, D = 60, Z0 = 206, MID = 39.5, X1 = X0 + W;
const tone = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// where each mouth is, the stone it is made of, and the land round it
export const SPOTS4 = {
  17: { x: 12, z: Z0 + 24, rx: 5.4, rz: 3.6, high: 5.6, theme: 'wood', ground: '#5f9a48', top: 'grass', glow: '#9af06a', tint: [0.9, 1.0, 0.85] },
  18: { x: 67, z: Z0 + 24, rx: 5.8, rz: 3.6, high: 6.0, theme: 'sand', ground: '#d8ccb0', top: 'sand_top', glow: '#ffb050', tint: [1.05, 0.95, 0.85] },
  19: { x: 18, z: Z0 + 45, rx: 5.6, rz: 3.6, high: 5.0, theme: 'cloud', ground: '#eef2fb', top: 'cloud_top', glow: '#8ad8ff', tint: [1, 1, 1.04] },
  20: { x: 61, z: Z0 + 45, rx: 5.4, rz: 3.6, high: 6.6, theme: 'star', ground: '#4a4270', top: 'star_top', glow: '#c08aff', tint: [0.85, 0.85, 1.1] },
};

// through: winding paths (from town.js). fromWay: the way up to the north end of the crags.
export function buildWilds({ Bricks, through, fromWay, group, halo, flies }) {
  const rand = rng(2020), B = new Bricks(rand), key = (x, z) => x + ',' + z, o = { gap: 0, bevel: 0.03 }, flat = { gap: 0, bevel: 0.02 };
  const shade = (t, lo = 0.86) => { const k = lo + rand() * (1 - lo); return [t[0] * k, t[1] * k, t[2] * k]; };
  const hub = [MID, Z0 + 15], gate = [MID, Z0 + 1.5], glows = {};
  const glowing = (hex, k = 1.1) => { glows[hex] = { emissive: new THREE.Color(hex), emissiveIntensity: k }; return hex; };
  const LAMP = '#ffd27a'; glows[LAMP] = { emissive: new THREE.Color(0xffb050), emissiveIntensity: 3.0 };
  const slots = Object.entries(SPOTS4).map(([id, s]) => ({ dungeon: Number(id), ...s, name: SLOTS[id].name }));

  // ── the ways: the bridge, up the middle to a crossing, then out to each mouth ──
  const bridge = [[MID, Z0 - 12], [MID, Z0 - 8], [MID, Z0 - 4], [MID, Z0 - 0.5]];
  const spine = through([gate, [MID, Z0 + 8], hub], 801, 1.2);
  const mouth = (f) => [[f.x + 0.5, f.z + 6.5], [f.x + 0.5, f.z + 2.6]];
  const ways = {}, trails = [spine];
  for (const f of slots) {
    const own = [...through([hub, [MID + Math.sign(f.x - MID) * 9, f.z > Z0 + 30 ? Z0 + 30 : f.z + 9], mouth(f)[0]], 820 + f.dungeon * 13, 1.5), mouth(f)[1]];
    trails.push(own); ways[f.dungeon] = [...fromWay, ...bridge, ...spine, ...own.slice(1)];
  }
  const pathCells = new Set();
  for (const pts of trails) for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 3); let ox = Math.floor(x0), oz = Math.floor(z0);
    for (let k = 0; k <= n; k++) { const cx = Math.floor(x0 + (x1 - x0) * k / n), cz = Math.floor(z0 + (z1 - z0) * k / n); if (cx !== ox && cz !== oz) pathCells.add(key(cx, oz)); pathCells.add(key(cx, cz)); ox = cx; oz = cz; }
  }
  const nearTrail = (x, z, r) => { const n = Math.ceil(r); for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) if (pathCells.has(key(Math.floor(x) + dx, Math.floor(z) + dz)) && Math.hypot(Math.floor(x) + dx + 0.5 - x, Math.floor(z) + dz + 0.5 - z) < r) return true; return false; };

  // ── the lie of the land: which of the four lands a cell is in goes by the nearest mouth, with a ragged edge ──
  const edge = (x, z) => Math.min(x - X0, X1 - 1 - x, z - Z0, Z0 + D - 1 - z);
  const land = (x, z) => { const a = Math.min(x - X0, X1 - 1 - x), b = Math.min(z - Z0, Z0 + D - 1 - z); return a >= 0 && b >= 0 && !(a + b < 9 + Math.round(Math.sin(x * 0.31) * 1.4 + Math.sin(z * 0.43) * 1.4) + (a * b < 16 ? 3 : 0)); };
  const whose = (x, z) => { let best = null, bd = 1e9; for (const f of slots) { const d = Math.hypot(x - f.x - 0.5, (z - f.z - 2) * 1.2) + Math.sin(x * 0.7 + z * 0.3) * 2.2 + Math.sin(z * 0.9 - x * 0.2) * 1.6; if (d < bd) { bd = d; best = f; } } return best; };
  const bump = (q, x, z) => Math.round(q.high * (1 - ((x + 0.5 - q.x) / q.rx) ** 2 - ((z + 0.5 - q.z) / q.rz) ** 2));
  const inFront = (f, x, z) => Math.abs(x - f.x) <= 1 && z >= f.z + 2 && z <= f.z + 6;
  const stoneAt = (x, z) => {
    for (const f of slots) {
      if (inFront(f, x, z)) return [null, 0];
      if (Math.abs(x - f.x) <= 1 && z === f.z + 1) return [f, 3];
      const h = bump({ x: f.x + 0.5, z: f.z + 0.2, rx: f.rx, rz: f.rz, high: f.high }, x, z); if (h > 0 && z <= f.z + 1) return [f, h];
    }
    return [null, 0];
  };
  const blobs = [];
  for (let tries = 0; tries < 3000 && blobs.length < 22; tries++) {      // mounds: mossy knolls in the wood, mesas in the desert, cloud banks, star rock
    const rx = 2.2 + rand() * 2.2, rz = rx * (0.7 + rand() * 0.3), x = X0 + 7 + rand() * (W - 14), z = Z0 + 6 + rand() * (D - 12), r = Math.max(rx, rz);
    if (nearTrail(x, z, r + 0.5) || Math.hypot(x - hub[0], z - hub[1]) < r + 3 || slots.some((f) => Math.hypot(x - f.x - 0.5, z - f.z - 1) < r + f.rx + 1.5) || blobs.some((q) => Math.hypot(x - q.x, z - q.z) < r + Math.max(q.rx, q.rz) + 1)) continue;
    const f = whose(x, z), high = { wood: [2, 4], sand: [4, 8], cloud: [2, 4], star: [3, 7] }[f.theme];
    blobs.push({ x, z, rx, rz, high: high[0] + rand() * (high[1] - high[0]) });
  }
  const knollAt = (x, z) => (pathCells.has(key(x, z)) || stoneAt(x, z)[0] || slots.some((f) => inFront(f, x, z)) ? 0 : Math.max(0, ...blobs.map((q) => bump(q, x, z))));
  const level = (x, z) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => land(x + a, z + b));
  const ROCK = { wood: 'rock_moss', sand: 'sand_rock', cloud: 'cloud_rock', star: 'star_rock' };
  for (let z = Z0; z < Z0 + D; z++) for (let x = X0; x < X1; x++) {
    if (!land(x, z)) continue;
    const e = edge(x, z), [f, stone] = stoneAt(x, z), top = knollAt(x, z), path = pathCells.has(key(x, z)), q = whose(x, z);
    B.add('dirt', x + 0.5, -0.5, z + 0.5, 1, 1, 1, path ? { gap: 0.02, bevel: 0.045, lid: level(x, z), tint: shade(q.theme === 'star' ? [0.9, 0.85, 1.1] : [1.5, 1.4, 1.3]) } : { gap: 0.02, bevel: 0.045, lid: level(x, z), top: q.top, tint: shade(tone(q.ground), 0.88) });
    const under = (mat, y, lo) => B.add(mat, x + 0.5, y, z + 0.5, 1, 1, 1, { tint: shade(q.theme === 'star' ? [0.6, 0.55, 0.8] : [1, 0.94, 1], lo), plain: e > 2 });
    if (e > 8) { if (!((x - X0) % 2) && !((z - Z0) % 2)) B.add('dirt', x + 1, -1.6, z + 1, 2.1, 0.6, 2.1, { plain: true, tint: [0.4, 0.4, 0.45] }); }
    else if (e >= 1 || rand() < 0.5) under(q.theme === 'cloud' ? 'cloud_rock' : 'dirt', -1.5, 0.7);
    if (e <= 9 && e >= 2 && rand() < 0.8) under(q.theme === 'cloud' ? 'cloud_rock' : 'rock', -2.5, 0.7);
    if (e <= 11 && e >= 3 && rand() < 0.6) under(q.theme === 'cloud' ? 'cloud_rock' : 'rock', -3.5, 0.6);
    if (e <= 14 && e >= 5 && rand() < 0.5) under('rock', -4.5, 0.55);
    if (stone) for (let y = 0; y < stone; y++) {             // the mounds over the mouths, in bricks of their own stone
      if (x === f.x && z === f.z + 1 && y < 2) continue;
      const mat = `${f.theme}_${rand() < 0.15 ? 'moss' : rand() < 0.1 ? 'cracked' : 'rock'}`, t = { top: `${f.theme}_top`, tint: shade(f.tint, 0.84) };
      if (y % 2) for (const dx of [0.25, 0.75]) B.add(mat, x + dx, y + 0.5, z + 0.5, 0.5, 1, 1, t); else B.add(mat, x + 0.5, y + 0.5, z + 0.5, 1, 1, 1, t);
    } else if (top) for (let y = 0; y < top; y++) {          // the knolls: banded in the desert, soft in the clouds
      const band = q.theme === 'sand' ? tone(['#e8b070', '#d89060', '#f0c890', '#c87850'][y % 4]) : q.theme === 'star' ? [0.7 + y * 0.04, 0.65 + y * 0.03, 1] : [1, 1, 1];
      B.add(ROCK[q.theme], x + 0.5, y + 0.5, z + 0.5, 1, 1, 1, y === top - 1 ? { top: q.theme === 'wood' ? 'grass' : q.top, tint: shade(q.theme === 'wood' ? tone('#7ab860') : band, 0.9) } : { tint: shade(band, 0.86), bevel: q.theme === 'cloud' ? 0.2 : undefined });
    }
  }

  // ── the bridge: long, and it sways a little in the wind ──
  const wood = '#8a5c38', wood2 = '#6f4830', lanterns = [];
  { const from = Z0 - 12.4, to = Z0 + 0.4;
    for (let z = from; z < to; z += 0.5) B.add('planks', MID + (rand() - 0.5) * 0.1, -0.1 + Math.sin(z * 0.5) * 0.04, z + 0.25, 2.0, 0.18, 0.5, { gap: 0.05, bevel: 0.03, tint: shade([1.1, 1.05, 1], 0.8) });
    for (const s of [-1, 1]) { B.add(wood2, MID + s * 0.8, -0.28, (from + to) / 2, 0.18, 0.2, to - from, o); for (const y of [0.45, 0.78]) B.add('#c9b98a', MID + s * 1.0, y, (from + to) / 2, 0.05, 0.05, to - from, flat);
      for (let z = from + 0.3, i = 0; z < to; z += 1.7, i++) { B.add(wood, MID + s * 1.0, 0.3, z, 0.14, 1.2, 0.14, o); if ((i + (s > 0 ? 1 : 0)) % 2) { B.add(LAMP, MID + s * 1.0, 1.0, z, 0.18, 0.2, 0.18, flat); lanterns.push([MID + s * 1.0, 1.0, z]); } } } }
  // the gate at the wilds' end: a post of each of the four lands, and a plank arch
  for (const [s, mat] of [[-1, 'wood_rock'], [1, 'star_rock']]) for (let k = 0; k < 6; k++) B.add(mat, MID + s * 1.5, k * 0.5 + 0.25, Z0 + 1.2, 0.7, 0.5, 0.7);
  B.add('planks', MID, 3.25, Z0 + 1.2, 3.8, 0.4, 0.7); B.add('sand_carved', MID - 0.9, 3.6, Z0 + 1.2, 1.4, 0.3, 0.6); B.add('cloud_carved', MID + 0.9, 3.6, Z0 + 1.2, 1.4, 0.3, 0.6);
  B.add(LAMP, MID - 1.5, 3.7, Z0 + 1.2, 0.3, 0.36, 0.3, flat); B.add(LAMP, MID + 1.5, 3.7, Z0 + 1.2, 0.3, 0.36, 0.3, flat); lanterns.push([MID - 1.5, 3.7, Z0 + 1.2], [MID + 1.5, 3.7, Z0 + 1.2]);

  // ── the mouths ──
  const panes = ['#e03a4a', '#f08a30', '#f0d030', '#38b86a', '#3a8ae0', '#7a4ad8'].map((c) => glowing(c, 1.2));
  for (const f of slots) {
    const cx = f.x + 0.5, fz = f.z + 2, rock = `${f.theme}_rock`, carved = `${f.theme}_carved`, g = glowing(f.glow, 1.6);
    B.add('#05040a', cx, 1.0, f.z + 1.45, 1.0, 2.0, 0.9, { gap: 0, bevel: 0 });
    for (const s of [-1, 1]) { for (let y = 0; y < 5; y++) B.add(rock, cx + s * 0.82, y * 0.5 + 0.25, fz + 0.1, 0.56, 0.5, 0.6); B.add(g, cx + s * 1.5, 0.75, fz + 0.5, 0.22, 0.3, 0.22, flat); B.add(rock, cx + s * 1.5, 0.3, fz + 0.5, 0.4, 0.6, 0.4); }
    B.add(rock, cx, 2.65, fz + 0.1, 2.5, 0.36, 0.7); for (const s of [-1, 0, 1]) B.add(carved, cx + s, 3.33, fz + 0.05, 1, 1, 0.6, { uv: [0, -2.83 / 4] });
    B.add(wood2, f.x + 2.4, 0.5, f.z + 3.4, 0.12, 1.0, 0.12, o); B.add('planks', f.x + 2.4, 0.95, f.z + 3.42, 0.9, 0.5, 0.08, flat);
    B.glow(f.glow, cx, 1.1, fz + 0.9, 13, 8); halo(f.glow, cx, 1.2, fz + 0.5, 4.2);
    if (f.dungeon === 17) {                                  // the Tangled Wood: one huge old tree grows out of the mound
      const tx = cx, tz = f.z - 1.2;
      for (let k = 0; k < 18; k++) B.add('bark', tx, f.high - 2 + k * 0.5 + 0.25, tz, 1.6 - k * 0.03, 0.5, 1.6 - k * 0.03, { bevel: 0.08 });
      for (const [dx, dz, y, w] of [[0, 0, f.high + 7.4, 7], [-2.2, 0.6, f.high + 6, 4.4], [2.4, -0.4, f.high + 6.2, 4.6], [0.4, 1.8, f.high + 5.4, 3.8], [-0.8, -1.8, f.high + 8.4, 4.4], [0, 0, f.high + 9.2, 3.2]]) B.add('leaves', tx + dx, y, tz + dz, w, 1.6, w * 0.9, { bevel: 0.3, tint: shade(tone('#4a8a3a'), 0.8) });
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) B.add('bark', cx + s * (1.6 + k * 0.5), 0.2 + (3 - k) * 0.12, f.z + 1.6 + k * 0.3, 0.5, 0.3, 0.4, { bevel: 0.06 });      // roots
    } else if (f.dungeon === 18) {                          // the Wave Rock Desert: a great wave of banded rock curls over the mouth
      for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI * 1.15, r = 4.2, y = f.high - 1 + Math.sin(a) * r, z = f.z - 1 + (1 - Math.cos(a)) * r * 0.75; for (let i = -3; i <= 3; i++) B.add('sand_rock', cx + i * 0.9, y, z, 0.95, 0.9, 1.0, { tint: shade(tone(['#e8b070', '#d89060', '#f0c890', '#c87850'][(k + 8) % 4]), 0.88) }); }
      B.add(glowing('#40b8e0', 0.5), f.x - 6, 0.02, f.z + 4, 3.2, 0.06, 2.2, flat);      // an oasis pool
      for (const [dx, dz] of [[-7.8, 3], [-4.6, 5.4]]) { for (let k = 0; k < 7; k++) B.add('bark', f.x + dx + k * 0.06, k * 0.5 + 0.25, f.z + dz, 0.28, 0.5, 0.28, { bevel: 0.06 }); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) B.add('leaves', f.x + dx + 0.4 + a * 0.8, 3.7, f.z + dz + b * 0.8, a ? 1.6 : 0.5, 0.2, b ? 1.6 : 0.5, { bevel: 0.08, tint: shade(tone('#5aa040'), 0.85) }); }
    } else if (f.dungeon === 19) {                          // the Cloud Fields: puffs piled on the mound and a rainbow over the way in
      for (let i = 0; i < 9; i++) B.add('cloud_rock', cx + Math.sin(i * 2.1) * 3.2, f.high + 0.6 + (i % 3) * 0.7, f.z - 0.4 + Math.cos(i * 1.7) * 1.4, 2.2 - (i % 3) * 0.4, 1.3, 1.8, { bevel: 0.45, tint: [1.05, 1.05, 1.1] });
      for (const [i, c] of panes.entries()) { const r = 4.6 - i * 0.28; for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI; B.add(c, cx + Math.cos(a) * r, Math.sin(a) * r, f.z + 5.6, 0.34, 0.34, 0.3, flat); } }
      B.glow('#ffffff', cx, 3, f.z + 5.6, 10, 9);
    } else {                                                 // the Star Reaches: a ring of stars about the mouth and a small planet over it
      const star = glowing('#fff4c0', 2.4);
      for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; B.add(k % 2 ? star : g, cx + Math.cos(a) * 2.6, 1.4 + Math.sin(a) * 2.6, fz + 0.4, 0.26, 0.26, 0.2, flat); }
      const px = cx + 0.4, py = f.high + 4.4, pz = f.z - 0.6;
      for (let y = -2; y <= 2; y++) { const w = Math.sqrt(Math.max(0, 6.5 - y * y)) * 0.9; B.add(glowing('#7a5ad0', 0.35), px, py + y * 0.6, pz, w * 1.1, 0.6, w * 1.1, { bevel: 0.2 }); }
      for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2; B.add('#e8d8a0', px + Math.cos(a) * 3.4, py - 0.2 + Math.sin(a) * 0.5, pz + Math.sin(a) * 1.6, 0.5, 0.1, 0.5, flat); }
      B.glow('#c08aff', px, py, pz + 2, 16, 12);
    }
  }

  // ── what grows and stands in each land ──
  const free = (x, z, r) => { const cx = Math.floor(x), cz = Math.floor(z); return land(cx, cz) && edge(cx, cz) >= 2 && !knollAt(cx, cz) && !stoneAt(cx, cz)[0] && !nearTrail(x, z, r) && Math.hypot(x - hub[0], z - hub[1]) > 3.2 && !slots.some((f) => Math.abs(x - f.x - 0.5) < f.rx + 2 && z > f.z - f.rz - 2 && z < f.z + 7.5); };
  const placed = [], starLight = glowing('#fff4c0', 2.6), starBlue = glowing('#8ad0ff', 2.2);
  for (let tries = 0, made = 0; tries < 9000 && made < 260; tries++) {
    const x = X0 + 1.5 + rand() * (W - 3), z = Z0 + 1.5 + rand() * (D - 3), q = whose(x, z);
    if (!free(x, z, q.theme === 'wood' ? 1.0 : 1.3) || placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < (q.theme === 'wood' ? 1.4 : 2.6))) continue;
    made++; placed.push([x, z]); const s = 0.7 + rand() * 0.6;
    if (q.theme === 'wood') {                                // tall dark pines and broad oaks, close together
      if (rand() < 0.6) { B.add('bark', x, 0.6 * s, z, 0.3 * s, 1.2 * s, 0.3 * s, { bevel: 0.06 }); for (let k = 0; k < 5; k++) B.add('leaves', x, (1.2 + k * 0.75) * s, z, (2.0 - k * 0.36) * s, 0.8 * s, (2.0 - k * 0.36) * s, { bevel: 0.12, tint: shade(tone('#3a7a38'), 0.75) }); }
      else { B.add('bark', x, 0.8 * s, z, 0.4 * s, 1.6 * s, 0.4 * s, { bevel: 0.06 }); B.add('leaves', x, 2.2 * s, z, 2.6 * s, 1.6 * s, 2.4 * s, { bevel: 0.4, tint: shade(tone('#5a9a40'), 0.8) }); }
      if (rand() < 0.25) B.add(glowing('#e05040', 0.4), x + 0.7, 0.12, z + 0.4, 0.22, 0.24, 0.22, { bevel: 0.08 });      // a red toadstool
    } else if (q.theme === 'sand') {                         // cacti, bleached stones and the odd banded pillar
      if (rand() < 0.55) { B.add('#4a8a48', x, 0.7 * s, z, 0.36, 1.4 * s, 0.36, { bevel: 0.1 }); B.add('#4a8a48', x + 0.35, 0.9 * s, z, 0.5, 0.24, 0.24, { bevel: 0.08 }); B.add('#4a8a48', x + 0.5, 1.2 * s, z, 0.24, 0.6, 0.24, { bevel: 0.08 }); }
      else if (rand() < 0.5) for (let k = 0; k < 6; k++) B.add('sand_rock', x, k * 0.5 + 0.25, z, 0.9 - k * 0.05, 0.5, 0.9 - k * 0.05, { tint: shade(tone(['#e8b070', '#d89060', '#f0c890', '#c87850'][k % 4]), 0.88) });
      else B.add('sand_cracked', x, 0.2, z, 0.8 * s, 0.4, 0.6 * s, { tint: shade([1.1, 1, 0.9], 0.85) });
    } else if (q.theme === 'cloud') {                        // puffs of cloud drifting low over the grass, some to stand on
      const y = 1.5 + rand() * 4; for (let k = 0; k < 4; k++) B.add('cloud_rock', x + (k - 1.5) * 0.7 * s, y + (k % 2) * 0.3, z + Math.sin(k * 2) * 0.4, 1.2 * s, 0.8 * s, 1.0 * s, { bevel: 0.35, tint: [1.08, 1.08, 1.12] });
    } else {                                                 // stars on the ground and in the air, crystals, floating rocks
      if (rand() < 0.45) { B.add(rand() < 0.6 ? starLight : starBlue, x, 0.6 + rand() * 5, z, 0.18, 0.18, 0.18, flat); B.add(starLight, x + 1.1, 0.1, z - 0.6, 0.12, 0.12, 0.12, flat); }
      else if (rand() < 0.5) for (let k = 0; k < 5; k++) B.add(k > 2 ? glowing('#a070f0', 1.2) : 'star_rock', x, k * 0.5 + 0.25, z, 0.6 - k * 0.08, 0.5, 0.6 - k * 0.08, { tint: shade([0.8, 0.8, 1.1], 0.85) });
      else { const y = 2 + rand() * 3; B.add('star_rock', x, y, z, 1.1 * s, 0.7 * s, 0.9 * s, { tint: shade([0.75, 0.7, 1], 0.85) }); B.add('star_rock', x + 0.3, y - 0.5 * s, z, 0.6 * s, 0.4 * s, 0.5 * s, { tint: shade([0.7, 0.65, 0.95], 0.85) }); }
    }
  }
  // lamps along the paths, in the style of the land they stand in
  for (const pts of trails) for (let i = 2; i < pts.length - 1; i += 3) {
    const [x, z] = pts[i], s = i % 2 ? 0.9 : -0.9, lx = x + s, lz = z + s * 0.5; if (pathCells.has(key(Math.floor(lx), Math.floor(lz)))) continue;
    const q = whose(lx, lz); B.add(q.theme === 'star' ? 'star_rock' : wood2, lx, 0.6, lz, 0.12, 1.2, 0.12, o); B.add(q.theme === 'star' ? starBlue : LAMP, lx, 1.3, lz, 0.2, 0.24, 0.2, flat); lanterns.push([lx, 1.3, lz]);
  }
  for (const [x, y, z] of lanterns) { halo(0xffb060, x, y, z, 2.2, 0.09); B.glow(0xffb060, x, y + 0.1, z, 2.6, 4.5); }
  B.add(wood2, hub[0] + 1.6, 0.8, hub[1] - 1.2, 0.14, 1.6, 0.14, o); slots.forEach((f, i) => B.add(`${f.theme}_rock`, hub[0] + 1.6 + (f.x < MID ? -0.3 : 0.3), 0.7 + i * 0.2, hub[1] - 1.1, 0.9, 0.16, 0.08, flat));      // the signpost at the crossing
  // the light of each land: green under the trees, warm over the sand, white over the clouds, violet among the stars
  B.glow(0xb0e890, X0 + 18, 12, Z0 + 18, 90, 50); B.glow(0xffc880, X1 - 18, 12, Z0 + 18, 100, 50); B.glow(0xf0f8ff, X0 + 20, 12, Z0 + D - 10, 100, 50); B.glow(0x9a80ff, X1 - 20, 12, Z0 + D - 10, 110, 50);
  B.glow(0xfff0c0, X0 + W * 0.5, 11, Z0 + D + 6, 120, 60);
  B.build(group, glows);

  // fireflies in the wood, sparks over the stars
  const N = 260, pos = new Float32Array(N * 3), seed = new Float32Array(N * 3), geo = new THREE.BufferGeometry();
  for (let i = 0; i < N; i++) { pos.set([X0 + rand() * W, 0.5 + rand() * 6, Z0 + rand() * D], i * 3); seed.set([rand(), 0.5 + rand(), 0.07 + rand() * 0.08], i * 3); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  const points = new THREE.Points(geo, flies); points.frustumCulled = false; group.add(points);

  return {
    ways, lightAt: (...a) => B.lightAt(...a), secrets: [], folk: {}, centre: new THREE.Vector3(X0 + W / 2 + 1.5, 0, Z0 + D / 2 + 2), edge: Z0 - 10, far: Z0 + D, stroll: [],
    sites: [
      { id: 'roadback4', name: 'The bridge to the High Crags', area: 4, at: new THREE.Vector3(MID, 0.6, Z0 + 1.6), reach: 1.7 },
      ...slots.map((f) => ({ id: 'cave' + f.dungeon, name: f.name, area: 4, at: new THREE.Vector3(f.x + 0.5, 1.6, f.z + 2.2), reach: 2.4, level: DUNGEONS4[f.dungeon].level, dungeon: f.dungeon })),
    ],
  };
}
