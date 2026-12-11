// The High Crags: area three. A third island past the Painted Hills, reached by a long bridge from the north end of the hills.
// Pale crags and spires, broken columns and arches, and five mouths, each in its own style of stone. A mouth whose dungeon is
// not built yet (see index.js) is shut with boards; one that is built has a door, a name and a way for adventurers to walk.
// Built with dice and bricks of its own, so nothing here can disturb the town or the hills.
import * as THREE from 'three';
import { rng } from '../sim/rng.js';
import { MOUTHS3, SLOTS, DUNGEONS3 } from './index.js';

export const X0 = -13, W = 104, D = 60, Z0 = 134, MID = 39.5, X1 = X0 + W;
const tone = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const MEADOW = tone('#a8c8a0'), EARTH = tone('#e8dcc8');

// where each mouth is, and the stone it is made of (a mouth that is built gives its own colours in its module)
export const SPOTS = {
  12: { x: 39, z: Z0 + 41, rx: 7.2, rz: 4.4, high: 8, theme: 'marble', ground: '#e4e0f0', glow: '#ffd8a0', tint: [1, 1, 1] },
  13: { x: 11, z: Z0 + 28, rx: 5.6, rz: 3.6, high: 5.6, theme: 'peach', ground: '#f0c8a0', glow: '#ff9ac0', tint: [1.05, 0.95, 0.85] },
  14: { x: 68, z: Z0 + 28, rx: 5.0, rz: 3.4, high: 7.4, theme: 'obsidian', ground: '#a898c0', glow: '#ffc050', tint: [0.9, 0.85, 1.0] },
  15: { x: 17, z: Z0 + 46, rx: 5.4, rz: 3.4, high: 6.4, theme: 'cistern', ground: '#90d0c0', glow: '#3af0e0', tint: [0.8, 1.05, 0.95] },
  16: { x: 62, z: Z0 + 46, rx: 5.6, rz: 3.6, high: 7.0, theme: 'rose', ground: '#e0a0a8', glow: '#ff6a7a', tint: [1.1, 0.8, 0.82] },
};

// through: winding paths (from town.js). fromWay: the way up to the north end of the hills.
export function buildCrags({ Bricks, through, fromWay, group, halo, flies }) {
  const rand = rng(1717), B = new Bricks(rand), key = (x, z) => x + ',' + z, o = { gap: 0, bevel: 0.03 }, flat = { gap: 0, bevel: 0.02 };
  const shade = (t, lo = 0.86) => { const k = lo + rand() * (1 - lo); return [t[0] * k, t[1] * k, t[2] * k]; };
  const hub = [MID, Z0 + 16], gate = [MID, Z0 + 1.5], glows = {};
  const glowing = (hex, k = 1.1) => { glows[hex] = { emissive: new THREE.Color(hex), emissiveIntensity: k }; return hex; };
  const LAMP = '#ffd27a'; glows[LAMP] = { emissive: new THREE.Color(0xffb050), emissiveIntensity: 3.0 };
  const slots = Object.entries(SPOTS).map(([id, s]) => ({ dungeon: Number(id), ...s, name: (MOUTHS3[id] && SLOTS[id].name) || SLOTS[id].name, built: !!MOUTHS3[id] }));

  // ── the ways: the bridge, up the middle to a crossing, then out to each mouth ──
  const bridge = [[MID, 123], [MID, 126], [MID, 129], [MID, 132], [MID, Z0 - 0.5]];
  const spine = through([gate, [MID, Z0 + 8], hub], 601, 1.2);
  const mouth = (f) => [[f.x + 0.5, f.z + 6.5], [f.x + 0.5, f.z + 2.6]];
  const ways = {}, trails = [spine];
  for (const f of slots) {
    const own = [...through([hub, ...(f.dungeon > 12 ? [[MID + Math.sign(f.x - MID) * 6, Z0 + 24]] : []), mouth(f)[0]], 620 + f.dungeon * 13, 1.5), mouth(f)[1]];
    trails.push(own); ways[f.dungeon] = [...fromWay, ...bridge, ...spine.slice(0), ...own.slice(1)];
  }
  // on to the Far Wilds (area4/island.js): out past the front of the Glass Cathedral to a bridge at the north end
  const north = through([mouth(slots.find((f) => f.dungeon === 12))[0], [MID, Z0 + D - 0.6]], 640, 1.0); trails.push(north);
  const northWay = [...ways[12].slice(0, -1), ...north.slice(1)];
  const pathCells = new Set();
  for (const pts of trails) for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 3); let ox = Math.floor(x0), oz = Math.floor(z0);
    for (let k = 0; k <= n; k++) { const cx = Math.floor(x0 + (x1 - x0) * k / n), cz = Math.floor(z0 + (z1 - z0) * k / n); if (cx !== ox && cz !== oz) pathCells.add(key(cx, oz)); pathCells.add(key(cx, cz)); ox = cx; oz = cz; }
  }
  const nearTrail = (x, z, r) => { const n = Math.ceil(r); for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) if (pathCells.has(key(Math.floor(x) + dx, Math.floor(z) + dz)) && Math.hypot(Math.floor(x) + dx + 0.5 - x, Math.floor(z) + dz + 0.5 - z) < r) return true; return false; };

  // ── the lie of the land ──
  const edge = (x, z) => Math.min(x - X0, X1 - 1 - x, z - Z0, Z0 + D - 1 - z);
  const land = (x, z) => { const a = Math.min(x - X0, X1 - 1 - x), b = Math.min(z - Z0, Z0 + D - 1 - z); return a >= 0 && b >= 0 && !(a + b < 9 + Math.round(Math.sin(x * 0.33) * 1.4 + Math.sin(z * 0.39) * 1.4) + (a * b < 16 ? 3 : 0)); };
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
  const blobs = [], crags = [], scatter = (count, small, large, high, off) => {
    for (let tries = 0; tries < 3000 && crags.length < count; tries++) {
      const rx = small + rand() * (large - small), rz = rx * (0.7 + rand() * 0.3), x = X0 + 7 + rand() * (W - 14), z = Z0 + 6 + rand() * (D - 12), r = Math.max(rx, rz);
      if ((crags.length < 16 && edge(Math.floor(x), Math.floor(z)) > 15) || nearTrail(x, z, r + off) || Math.hypot(x - hub[0], z - hub[1]) < r + 3 || slots.some((f) => Math.hypot(x - f.x - 0.5, z - f.z - 1) < r + f.rx + 1.5) || blobs.some((q) => Math.hypot(x - q.x, z - q.z) < r + Math.max(q.rx, q.rz) + 0.8)) continue;
      const q = { x, z, rx, rz, high: high[0] + rand() * (high[1] - high[0]) }; crags.push(q); blobs.push(q);
    }
  };
  scatter(26, 2.4, 4.6, [4.5, 12], 0.5);
  const cragAt = (x, z) => (pathCells.has(key(x, z)) || stoneAt(x, z)[0] || slots.some((f) => inFront(f, x, z)) ? 0 : Math.max(0, ...crags.map((q) => bump(q, x, z))));
  const height = (x, z) => Math.max(stoneAt(x, z)[1], cragAt(x, z));
  const whose = (x, z) => { let best = null, bd = 99; for (const f of slots) { const d = Math.hypot(x - f.x - 0.5, (z - f.z - 2) * 1.15); if (d < bd) { bd = d; best = f; } } return [best, bd]; };
  const level = (x, z) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => land(x + a, z + b));
  const used = new Set();
  for (let z = Z0; z < Z0 + D; z++) for (let x = X0; x < X1; x++) {
    if (!land(x, z)) continue;
    const e = edge(x, z), [f, stone] = stoneAt(x, z), top = cragAt(x, z), path = pathCells.has(key(x, z));
    if (!used.has(key(x, z))) {
      let w = 1; if (!top && !path && rand() < 0.35 && land(x + 1, z) && !cragAt(x + 1, z) && !stoneAt(x + 1, z)[0] && !pathCells.has(key(x + 1, z))) { w = 2; used.add(key(x + 1, z)); }
      const [near, d] = whose(x, z), tint = rand() < (13 - d) / 6 ? tone(near.ground) : MEADOW;
      B.add('dirt', x + w / 2, -0.5, z + 0.5, w, 1, 1, path ? { gap: 0.02, bevel: 0.045, lid: level(x, z), tint: shade([1.5, 1.4, 1.3]) } : { gap: 0.02, bevel: 0.045, lid: level(x, z) && (w === 1 || level(x + 1, z)), top: 'grass_pale', tint: shade(top ? EARTH : tint, 0.9) });
    }
    const under = (mat, y, lo) => B.add(mat, x + 0.5, y, z + 0.5, 1, 1, 1, { tint: shade([1, 0.94, 1], lo), plain: e > 2 });
    if (e > 8) { if (!((x - X0) % 2) && !((z - Z0) % 2)) B.add('dirt', x + 1, -1.6, z + 1, 2.1, 0.6, 2.1, { plain: true, tint: [0.4, 0.4, 0.45] }); }
    else if (e >= 1 || rand() < 0.5) under('dirt', -1.5, 0.7);
    if (e <= 9 && e >= 2 && rand() < 0.8) under('rock', -2.5, 0.7);
    if (e <= 11 && e >= 3 && rand() < 0.6) under('rock', -3.5, 0.6);
    if (e <= 14 && e >= 5 && rand() < 0.5) under('rock', -4.5, 0.55);
    if (e <= 14 && e >= 8 && rand() < 0.4) under('rock', -5.5, 0.5);
    if (stone) for (let y = 0; y < stone; y++) {             // the mounds, in bricks of their own stone, with courses of the same shape as the facade
      if (x === f.x && z === f.z + 1 && y < 2) continue;
      const mat = `${f.theme}_${rand() < 0.15 ? 'moss' : rand() < 0.1 ? 'cracked' : 'rock'}`, t = { top: `${f.theme}_top`, tint: shade(f.tint, 0.84) };
      if (y % 2) for (const dx of [0.25, 0.75]) B.add(mat, x + dx, y + 0.5, z + 0.5, 0.5, 1, 1, t); else B.add(mat, x + 0.5, y + 0.5, z + 0.5, 1, 1, 1, t);
    } else if (top) {                                        // the crags: grey and lilac stone in courses, getting paler up
      const q = whose(x, z)[0];
      for (let y = 0; y < top; y++) B.add(y % 3 === 2 ? 'rock_moss' : y % 4 === 3 ? 'rock_cracked' : 'rock', x + 0.5, y + 0.5, z + 0.5, 1, 1, 1, y === top - 1 ? { top: 'grass_pale', tint: shade(tone('#b8c8b0'), 0.9) } : { tint: shade([0.88 + y * 0.012, 0.86 + y * 0.012, 0.98], 0.88) });
      void q;
    }
  }

  // ── the bridge: long, and it sways a little in the wind, so the planks are not quite in line ──
  const wood = '#8a5c38', wood2 = '#6f4830', lanterns = [];
  for (const [from, to] of [[121.6, 134.4]]) {
    for (let z = from; z < to; z += 0.5) B.add('planks', MID + (rand() - 0.5) * 0.1, -0.1 + Math.sin(z * 0.5) * 0.04, z + 0.25, 2.0, 0.18, 0.5, { gap: 0.05, bevel: 0.03, tint: shade([1.1, 1.05, 1], 0.8) });
    for (const s of [-1, 1]) { B.add(wood2, MID + s * 0.8, -0.28, (from + to) / 2, 0.18, 0.2, to - from, o); for (const y of [0.45, 0.78]) B.add('#c9b98a', MID + s * 1.0, y, (from + to) / 2, 0.05, 0.05, to - from, flat);
      for (let z = from + 0.3, i = 0; z < to; z += 1.7, i++) { B.add(wood, MID + s * 1.0, 0.3, z, 0.14, 1.2, 0.14, o); if ((i + (s > 0 ? 1 : 0)) % 2) { B.add(LAMP, MID + s * 1.0, 1.0, z, 0.18, 0.2, 0.18, flat); lanterns.push([MID + s * 1.0, 1.0, z]); } } }
  }
  // the gate at the crags' end: two marble posts and a lintel
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) B.add('marble_rock', MID + s * 1.5, k * 0.5 + 0.25, Z0 + 1.2, 0.7 - (k > 4 ? 0.1 : 0), 0.5, 0.7);
  B.add('marble_carved', MID, 3.25, Z0 + 1.2, 3.8, 0.5, 0.7); B.add(LAMP, MID - 1.5, 3.7, Z0 + 1.2, 0.3, 0.36, 0.3, flat); B.add(LAMP, MID + 1.5, 3.7, Z0 + 1.2, 0.3, 0.36, 0.3, flat); lanterns.push([MID - 1.5, 3.7, Z0 + 1.2], [MID + 1.5, 3.7, Z0 + 1.2]);

  // ── the mouths ──
  const marble = (n) => (n % 7 === 6 ? 'marble_moss' : 'marble_rock');
  for (const f of slots) {
    const cx = f.x + 0.5, fz = f.z + 2, mine = MOUTHS3[f.dungeon], rock = `${f.theme}_rock`, carved = `${f.theme}_carved`, g = glowing(mine && mine.glow || f.glow, 1.6);
    if (f.built) B.add('#05040a', cx, 1.0, f.z + 1.45, 1.0, 2.0, 0.9, { gap: 0, bevel: 0 });
    else { B.add('#2a2430', cx, 1.0, f.z + 1.45, 1.0, 2.0, 0.9, { gap: 0, bevel: 0 }); for (const y of [0.4, 1.0, 1.6]) B.add('planks', cx, y, f.z + 1.95, 1.3, 0.28, 0.12, { gap: 0.04, bevel: 0.03, tint: shade([0.9, 0.8, 0.8], 0.8) }); }
    for (const s of [-1, 1]) { for (let y = 0; y < 5; y++) B.add(rock, cx + s * 0.82, y * 0.5 + 0.25, fz + 0.1, 0.56, 0.5, 0.6); if (f.built) B.add(g, cx + s * 1.5, 0.75, fz + 0.5, 0.22, 0.3, 0.22, flat); B.add(rock, cx + s * 1.5, 0.3, fz + 0.5, 0.4, 0.6, 0.4); }
    B.add(rock, cx, 2.65, fz + 0.1, 2.5, 0.36, 0.7); for (const s of [-1, 0, 1]) B.add(carved, cx + s, 3.33, fz + 0.05, 1, 1, 0.6, { uv: [0, -2.83 / 4] });
    B.add(wood2, f.x + 2.4, 0.5, f.z + 3.4, 0.12, 1.0, 0.12, o); B.add('planks', f.x + 2.4, 0.95, f.z + 3.42, 0.9, 0.5, 0.08, flat);
    if (f.built) { B.glow(f.glow, cx, 1.1, fz + 0.9, 13, 8); halo(f.glow, cx, 1.2, fz + 0.5, 4.2); }
    if (f.dungeon === 12) {                                  // the Glass Cathedral: a great window over the door, and two spires
      const panes = ['#e03a4a', '#3a6ae0', '#f0b030', '#38b86a', '#9a4ad8'].map((c) => glowing(c, 1.3)), y0 = f.high + 0.3;
      for (let k = 0; k < 8; k++) for (let i = -1; i <= 1; i++) { if (k > 5 && i !== 0) continue; B.add(panes[(k + i + 3) % 5], cx + i * 0.5, 4.2 + k * 0.5, f.z + 1.62, 0.44, 0.44, 0.1, flat); }
      for (const s of [-1, 1]) for (let k = 0; k < 9; k++) B.add(marble(k), cx + s * 1.05, 4.2 + k * 0.5, f.z + 1.55, 0.3, 0.5, 0.3);
      for (const s of [-1, 1]) { const x = cx + s * 4.6, z = f.z - 0.6; for (let k = 0; k < 28; k++) { const w = Math.max(0.5, 1.5 - k * 0.04); B.add(marble(k), x, y0 - 3 + k * 0.5 + 0.25, z, w, 0.5, w); if (k % 6 === 4) B.add(panes[(k + (s > 0 ? 2 : 0)) % 5], x, y0 - 3 + k * 0.5 + 0.25, z + w / 2, 0.3, 0.36, 0.08, flat); } B.add('#f0f0f8', x, y0 + 11.4, z, 0.12, 1.4, 0.12, flat); B.glow('#ffd8a0', x, y0 + 4, z + 1, 8, 8); }
      for (const [k, c] of panes.entries()) B.glow(c, cx + (k - 2) * 1.2, 5.5, f.z + 3, 11, 9); B.glow('#ffd8a0', cx, 3, fz + 1.5, 22, 10); halo('#ffd8a0', cx, 4.5, fz + 1, 6);
    } else if (f.dungeon === 13) for (let i = 0; i < 18; i++) B.add(['#ff9ac0', '#ffd23c', '#58c8d8', '#a47cf0', '#ff7a4a'][i % 5], cx + Math.sin(i * 1.7) * 4, 0.1, f.z + 2.5 + Math.cos(i * 2.3) * 2, 0.5, 0.12, 0.5, flat);
    else if (f.dungeon === 14) for (let k = 0; k < 16; k++) B.add(rock, cx, f.high + 0.25 + k * 0.5, f.z - 1.2, 1.1 - k * 0.04, 0.5, 1.1 - k * 0.04);
    else if (f.dungeon === 15) for (const s of [-1, 1]) for (let k = 0; k < 8; k++) B.add('#3ab8a0', cx + s * 3.2, k * 0.5 + 0.25, f.z + 2.4, 0.3, 0.5, 0.3);
    else if (f.dungeon === 16) for (const s of [-1, 0, 1]) for (const dx of [-0.4, 0.4]) B.add(rock, cx + s * 2.4 + dx, f.high + 0.25, f.z - 0.2, 0.7, 0.5, 0.7);
  }

  // ── ruins, spires and lanterns ──
  const free = (x, z, r) => { const cx = Math.floor(x), cz = Math.floor(z); return land(cx, cz) && edge(cx, cz) >= 2 && !cragAt(cx, cz) && !stoneAt(cx, cz)[0] && !nearTrail(x, z, r) && Math.hypot(x - hub[0], z - hub[1]) > 3.2 && !slots.some((f) => Math.abs(x - f.x - 0.5) < 5 && z > f.z - 4 && z < f.z + 8); };
  const placed = [];
  for (let tries = 0; tries < 4000 && placed.length < 46; tries++) {
    const x = X0 + 3 + rand() * (W - 6), z = Z0 + 3 + rand() * (D - 6); if (!free(x, z, 1.3) || placed.some((q) => Math.hypot(q[0] - x, q[1] - z) < 4.2)) continue;
    placed.push([x, z]); const kind = placed.length % 4, h = kind === 0 ? 7 + Math.floor(rand() * 6) : 2 + Math.floor(rand() * 4);
    if (kind === 0) {                                        // a thin spire, stepped, with one lit window
      for (let k = 0; k < h * 2; k++) { const w = Math.max(0.55, 1.4 - k * 0.035); B.add(k % 5 === 4 ? 'marble_moss' : 'marble_rock', x, k * 0.5 + 0.25, z, w, 0.5, w, { tint: shade([1, 1, 1], 0.84) }); }
      B.add(glowing(['#e03a4a', '#3a6ae0', '#f0b030', '#38b86a'][placed.length % 4], 1.4), x, h * 0.45, z + 0.5, 0.2, 0.5, 0.1, flat); B.glow('#ffe0a0', x, h * 0.5, z + 0.8, 4, 6);
    } else if (kind === 1 || kind === 2) {                   // a broken column, and what fell from it
      for (let k = 0; k < h * 2; k++) B.add(k === 0 ? 'marble_carved' : 'marble_rock', x, k * 0.5 + 0.25, z, k === 0 ? 1.1 : 0.8, 0.5, k === 0 ? 1.1 : 0.8, { tint: shade([1, 1, 1], 0.84) });
      for (let k = 0; k < 3; k++) B.add('marble_cracked', x + 0.8 + k * 0.7, 0.2, z + (rand() - 0.5) * 1.4, 0.7, 0.4, 0.7, { tint: shade([0.95, 0.95, 1], 0.8) });
    } else {                                                 // an arch: two piers and a lintel, a lamp hung beneath
      for (const s of [-1, 1]) for (let k = 0; k < 8; k++) B.add(k % 5 === 4 ? 'marble_moss' : 'marble_rock', x + s * 1.2, k * 0.5 + 0.25, z, 0.7, 0.5, 0.7);
      for (let k = -2; k <= 2; k++) B.add('marble_rock', x + k * 0.52, 4.25 - Math.abs(k) * 0.05, z, 0.55, 0.5, 0.7); B.add(LAMP, x, 3.6, z + 0.1, 0.2, 0.26, 0.2, flat); lanterns.push([x, 3.6, z + 0.1]);
    }
  }
  for (const pts of trails) for (let i = 2; i < pts.length - 1; i += 2) { const [x, z] = pts[i], s = i % 4 ? 0.85 : -0.85, lx = x + s, lz = z + s * 0.6; if (pathCells.has(key(Math.floor(lx), Math.floor(lz)))) continue; B.add('marble_rock', lx, 0.14, lz, 0.3, 0.28, 0.3, { bevel: 0.05 }); B.add(LAMP, lx, 0.37, lz, 0.16, 0.18, 0.16, flat); lanterns.push([lx, 0.4, lz]); }
  for (const [x, y, z] of lanterns) { halo(0xffb060, x, y, z, 2.2, 0.09); B.glow(0xffb060, x, y + 0.1, z, 2.6, 4.5); }
  B.add(wood2, hub[0] + 1.6, 0.8, hub[1] - 1.2, 0.14, 1.6, 0.14, o); slots.forEach((f, i) => B.add(`${f.theme}_rock`, hub[0] + 1.6 + (f.x < MID ? -0.3 : 0.3), 0.7 + i * 0.2, hub[1] - 1.1, 0.9, 0.16, 0.08, flat));
  for (let tries = 0, made = 0; tries < 4000 && made < 150; tries++) {           // a few pale pines and bushes, mostly on the sheltered side
    const x = X0 + 1.5 + rand() * (W - 3), z = Z0 + 1.5 + rand() * (D - 3); if (!free(x, z, made % 3 ? 1.5 : 0.9) || placed.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.6)) continue; made++; placed.push([x, z]);
    const s = 0.6 + rand() * 0.5, tint = shade(tone(rand() < 0.2 ? '#d8a0c0' : '#7cb890'), 0.82);
    if (made % 3) { B.add('bark', x, 0.5 * s, z, 0.28 * s, s, 0.28 * s, { bevel: 0.06 }); for (let k = 0; k < 4; k++) B.add('leaves_pale', x, (1.0 + k * 0.7) * s, z, (1.6 - k * 0.35) * s, 0.8 * s, (1.6 - k * 0.35) * s, { bevel: 0.12, tint }); }
    else B.add('leaves_pale', x, 0.3, z, 0.6 + rand() * 0.4, 0.5, 0.6 + rand() * 0.4, { bevel: 0.12, tint });
  }
  B.glow(0xffd8c0, X0 - 4, 12, Z0 + D * 0.4, 135, 66); B.glow(0x9aaaff, X1 + 4, 12, Z0 + D * 0.4, 125, 66); B.glow(0xfff0c0, X0 + W * 0.3, 11, Z0 + D + 6, 120, 60); B.glow(0xb0c8ff, X0 + W * 0.74, 11, Z0 + D + 6, 110, 60);
  B.build(group, glows);

  // petals and fireflies drifting over the crags
  const N = 260, pos = new Float32Array(N * 3), seed = new Float32Array(N * 3), geo = new THREE.BufferGeometry();
  for (let i = 0; i < N; i++) { pos.set([X0 + rand() * W, 0.5 + rand() * 6, Z0 + rand() * D], i * 3); seed.set([rand(), 0.5 + rand(), 0.07 + rand() * 0.08], i * 3); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  const points = new THREE.Points(geo, flies); points.frustumCulled = false; group.add(points);

  const first = slots.find((f) => f.built) || slots[0];
  return {
    ways, northWay, lightAt: (...a) => B.lightAt(...a), secrets: [], folk: {}, centre: new THREE.Vector3(X0 + W / 2 + 1.5, 0, Z0 + D / 2 + 2), edge: 124, far: Z0 + D, chimney: new THREE.Vector3(first.x + 2.4, 6, first.z),
    stroll: [],
    sites: [
      { id: 'roadback3', name: 'The bridge to the hills', area: 3, at: new THREE.Vector3(MID, 0.6, Z0 + 1.6), reach: 1.7 },
      { id: 'roadnorth4', name: 'The bridge to the Far Wilds', area: 3, at: new THREE.Vector3(MID, 0.6, Z0 + D - 2), reach: 1.7 },
      ...slots.filter((f) => f.built).map((f) => ({ id: 'cave' + f.dungeon, name: f.name, area: 3, at: new THREE.Vector3(f.x + 0.5, 1.6, f.z + 2.2), reach: 2.4, level: DUNGEONS3[f.dungeon].level, dungeon: f.dungeon })),
    ],
  };
}
