// The Painted Hills: area two. A second island, reached from the town by the road and a long bridge with
// a small islet half way. Six ways underground, each in its own colour of stone with meadow and trees to match.
// Built with dice and bricks of its own, so nothing here can disturb the town.
import * as THREE from 'three';
import { rng } from './sim/rng.js';
import { HIDDEN } from './country.js';

const X0 = -13, W = 104, D = 60, Z0 = 62, MID = 39.5, X1 = X0 + W;                   // the island: where it starts and how wide, how deep
const tone = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const MEADOW = tone('#8ccc84'), EARTH = tone('#f2d8b4');

export const FIELD = [
  { dungeon: 6, name: 'Rosestone Cellars', theme: 'rose', level: 2, x: 15, z: 70, rx: 4.6, rz: 3.0, high: 3.8, ground: '#f4a4b8', leaf: ['#ff9ab4', '#ffc4d0'], other: '#58c89c', glow: '#ff8aa8' },
  { dungeon: 7, name: 'Peachstone Steps', theme: 'peach', level: 2, x: 64, z: 70, rx: 5.4, rz: 3.2, high: 5.4, ground: '#ffcca0', leaf: ['#ffb488', '#ffd8b0'], other: '#74bcec', glow: '#ffb080' },
  { dungeon: 8, name: 'Turquoise Cistern', theme: 'cistern', level: 2, x: -3, z: 87, rx: 4.0, rz: 3.2, high: 3.4, ground: '#74dccc', leaf: ['#3cc4b8', '#8cf0dc'], other: '#ff8c74', glow: '#3af0e0' },
  { dungeon: 9, name: 'Orange Kilns', theme: 'kiln', level: 3, x: 81, z: 87, rx: 4.2, rz: 3.2, high: 4.2, ground: '#f0a058', leaf: ['#f0782c', '#ffa850'], other: '#4c6cd0', glow: '#ff8a34' },
  { dungeon: 10, name: 'Lilac Vaults', theme: 'lilac', level: 3, x: 17, z: 105, rx: 4.4, rz: 3.0, high: 4.6, ground: '#c8a8f0', leaf: ['#b088e8', '#dcc4ff'], other: '#f4e468', glow: '#c49aff' },
  { dungeon: 11, name: 'Citrine Keep', theme: 'citrine', level: 3, x: 61, z: 106, rx: 4.6, rz: 3.2, high: 4.4, ground: '#ecd868', leaf: ['#f0cc3c', '#fff08c'], other: '#8c5cd8', glow: '#ffe25a' },
];

// through: winding paths (from town.js). road: the town's own road out, which these ways carry on from.
export function buildHills({ Bricks, through, road, group, halo, flies, sheetOfWater }) {
  const rand = rng(9191), B = new Bricks(rand), key = (x, z) => x + ',' + z, o = { gap: 0, bevel: 0.03 }, flat = { gap: 0, bevel: 0.02 };
  const shade = (t, lo = 0.86) => { const k = lo + rand() * (1 - lo); return [t[0] * k, t[1] * k, t[2] * k]; };
  const hub = [MID, 92.5], gate = [MID, Z0 + 1.5], glows = {};
  const glowing = (hex, k = 1.1) => { glows[hex] = { emissive: new THREE.Color(hex), emissiveIntensity: k }; return hex; };
  const LAMP = '#ffd27a'; glows[LAMP] = { emissive: new THREE.Color(0xffb050), emissiveIntensity: 3.0 };

  // ── the ways: over the bridge, up the middle to a crossing, then out to each mouth from the south ──
  const spine = through([gate, [MID, 77.5], hub], 301, 1.6), bridge = [[MID, 49.5], [MID, 52.5], [MID, 55.5], [MID, 58.5], [MID, 61]];
  const mouth = (f) => [[f.x + 0.5, f.z + 6.5], [f.x + 0.5, f.z + 2.6]], join = { 6: 0.55, 7: 0.55 };
  const north = through([hub, [MID, 108.5], [MID, 121.4]], 777, 1.2), ways = {}, trails = [spine, north];           // the way on to the High Crags (src/area3/island.js)
  for (const f of FIELD) {
    const cut = join[f.dungeon] ? Math.round(spine.length * join[f.dungeon]) : spine.length - 1, start = spine[cut];
    const bend = f.dungeon === 8 ? [[18.5, 93.5]] : f.dungeon === 9 ? [[60.5, 93.5]] : f.dungeon > 9 ? [[MID + Math.sign(f.x - MID) * 5, 106.5]] : [];
    const own = [...through([start, ...bend, mouth(f)[0]], 320 + f.dungeon * 13, f.dungeon > 9 ? 1.2 : 1.8), mouth(f)[1]];
    trails.push(own); ways[f.dungeon] = [...road, ...bridge, ...spine.slice(0, cut + 1), ...own.slice(1)];
  }
  const pathCells = new Set();
  for (const pts of trails) for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 3); let ox = Math.floor(x0), oz = Math.floor(z0);
    for (let k = 0; k <= n; k++) { const cx = Math.floor(x0 + (x1 - x0) * k / n), cz = Math.floor(z0 + (z1 - z0) * k / n); if (cx !== ox && cz !== oz) pathCells.add(key(cx, oz)); pathCells.add(key(cx, cz)); ox = cx; oz = cz; }
  }
  // two places behind the trees, one in each far corner, with a lane to each
  const laneCells = new Set(), secrets = [['lake', 80.5, 108.5, 9], ['garden', -0.5, 108.5, 8]].map(([id, x, z, d], n) => {
    const own = ways[d]; let i = 1; own.forEach((p, k) => { if (k > 0 && k < own.length - 1 && Math.hypot(p[0] - x, p[1] - z) < Math.hypot(own[i][0] - x, own[i][1] - z)) i = k; });
    const lane = through([own[i], [x, z]], 431 + n * 17, 1.2); for (const [cx, cz] of lane) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) laneCells.add(key(Math.floor(cx) + a, Math.floor(cz) + b));
    return { id, x, z, r: 5.4, lane, way: [...own.slice(0, i + 1), ...lane.slice(1, -1), [x - 1.2, z + 4.2]] };
  }), secretAt = (x, z, pad = 0) => secrets.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + pad);
  const nearTrail = (x, z, r) => { const n = Math.ceil(r); for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) if (pathCells.has(key(Math.floor(x) + dx, Math.floor(z) + dz)) && Math.hypot(Math.floor(x) + dx + 0.5 - x, Math.floor(z) + dz + 0.5 - z) < r) return true; return false; };

  // ── the lie of the land ──
  const edge = (x, z) => Math.min(x - X0, X1 - 1 - x, z - Z0, Z0 + D - 1 - z);
  const land = (x, z) => { const a = Math.min(x - X0, X1 - 1 - x), b = Math.min(z - Z0, Z0 + D - 1 - z); return a >= 0 && b >= 0 && !(a + b < 8 + Math.round(Math.sin(x * 0.37) * 1.2 + Math.sin(z * 0.41) * 1.2) + (a * b < 14 ? 3 : 0) + ((x * 5 + z * 11) % 5 < 2 ? 1 : 0) + ((x * 3 + z * 7) % 6 === 0 ? 1 : 0)); };
  const bump = (q, x, z) => Math.round(q.high * (1 - ((x + 0.5 - q.x) / q.rx) ** 2 - ((z + 0.5 - q.z) / q.rz) ** 2));
  const inFront = (f, x, z) => Math.abs(x - f.x) <= 1 && z >= f.z + 2 && z <= f.z + 6;
  const stoneAt = (x, z) => {                                // whose mound is here, and how high
    for (const f of FIELD) {
      if (inFront(f, x, z)) return [null, 0];
      if (Math.abs(x - f.x) <= 1 && z === f.z + 1) return [f, 3];
      const h = bump({ x: f.x + 0.5, z: f.z + 0.2, rx: f.rx, rz: f.rz, high: f.high }, x, z); if (h > 0 && z <= f.z + 1) return [f, f.theme === 'peach' ? Math.ceil(h / 2) * 2 - (h > 4 ? 1 : 0) : h];
    }
    return [null, 0];
  };
  const blobs = [], scatter = (count, small, large, off) => {
    const out = [];
    for (let tries = 0; tries < 2600 && out.length < count; tries++) {
      const rx = small + rand() * (large - small), rz = rx * (0.7 + rand() * 0.3), x = X0 + 7 + rand() * (W - 14), z = Z0 + 6 + rand() * (D - 12), r = Math.max(rx, rz);
      if (secretAt(x, z, r + 0.6) || laneCells.has(key(Math.floor(x), Math.floor(z)))) continue;
      if (nearTrail(x, z, r + off) || Math.hypot(x - hub[0], z - hub[1]) < r + 3 || FIELD.some((f) => Math.hypot(x - f.x - 0.5, z - f.z - 1) < r + 5.6) || blobs.some((q) => Math.hypot(x - q.x, z - q.z) < r + Math.max(q.rx, q.rz) + 1.2)) continue;
      const q = { x, z, rx, rz, high: 1.8 + rand() * 2.2 }; out.push(q); blobs.push(q);
    }
    return out;
  };
  const pools = scatter(7, 2.0, 3.4, 1.3), hills = scatter(22, 2.5, 4.6, 0.2);
  const poolAt = (x, z) => !pathCells.has(key(x, z)) && pools.some((p) => ((x + 0.5 - p.x) / p.rx) ** 2 + ((z + 0.5 - p.z) / p.rz) ** 2 < 1);
  const hillAt = (x, z) => (pathCells.has(key(x, z)) || laneCells.has(key(x, z)) || poolAt(x, z) || stoneAt(x, z)[0] || FIELD.some((f) => inFront(f, x, z)) ? 0 : Math.max(0, ...hills.map((q) => bump(q, x, z))));
  const height = (x, z) => Math.max(stoneAt(x, z)[1], hillAt(x, z));
  // each mouth colours the country round it; further off it is plain meadow, with the two mixed tile by tile between
  const zoneAt = (x, z) => { let best = null, bd = 99; for (const f of FIELD) { const d = Math.hypot(x - f.x - 0.5, (z - f.z - 2) * 1.15); if (d < bd) { bd = d; best = f; } } return [best, bd]; };
  const inks = Object.fromEntries(FIELD.map((f) => [f.dungeon, { ground: tone(f.ground), leaf: f.leaf.map(tone), other: tone(f.other) }]));
  const groundTint = (x, z) => { const [f, d] = zoneAt(x, z); return rand() < (15.5 - d) / 6 ? inks[f.dungeon].ground : MEADOW; };

  const water = [], used = new Set(), waterMat = new THREE.MeshStandardMaterial({ color: 0x2a9ab0, emissive: 0x0f6a7c, emissiveIntensity: 0.6, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.86 });
  const level = (x, z) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => land(x + a, z + b) && !poolAt(x + a, z + b));
  for (let z = Z0; z < Z0 + D; z++) for (let x = X0; x < X1; x++) {
    if (!land(x, z)) continue;
    const e = edge(x, z), [f, stone] = stoneAt(x, z), top = height(x, z), path = pathCells.has(key(x, z));
    if (poolAt(x, z) && !stone) { B.add('dirt', x + 0.5, -0.95, z + 0.5, 1, 1, 1, { tint: shade([0.7, 0.8, 0.8], 0.6) }); water.push([x, z]); }
    else if (!used.has(key(x, z))) {
      let w = 1; if (!top && !path && rand() < 0.35 && land(x + 1, z) && !height(x + 1, z) && !poolAt(x + 1, z) && !pathCells.has(key(x + 1, z))) { w = 2; used.add(key(x + 1, z)); }
      B.add('dirt', x + w / 2, -0.5, z + 0.5, w, 1, 1, path ? { gap: 0.02, bevel: 0.045, lid: level(x, z), tint: shade([1.6, 1.42, 1.18]) } : { gap: 0.02, bevel: 0.045, lid: level(x, z) && (w === 1 || level(x + 1, z)), top: 'grass_pale', tint: shade(top ? EARTH : groundTint(x, z), 0.9) });
    }
    const under = (mat, y, lo) => B.add(mat, x + 0.5, y, z + 0.5, 1, 1, 1, { tint: shade([1, 0.9, 0.94], lo), plain: e > 2 });
    if (e > 8) { if (!((x - X0) % 2) && !((z - Z0) % 2)) B.add('dirt', x + 1, -1.6, z + 1, 2.1, 0.6, 2.1, { plain: true, tint: [0.4, 0.4, 0.4] }); }
    else if (e >= 1 || rand() < 0.5) under('dirt', -1.5, 0.7);
    if (e <= 8 && e >= 2 && rand() < 0.75) under('rock', -2.5, 0.7);
    if (e <= 10 && e >= 4 && rand() < 0.5) under('rock', -3.5, 0.6);
    if (e <= 13 && e >= 7 && rand() < 0.4) under('rock', -4.5, 0.6);
    if (stone) for (let y = 0; y < stone; y++) {             // the mounds, in bricks of the same shapes as underneath them
      if (x === f.x && z === f.z + 1 && y < 2) continue;
      const mat = `${f.theme}_${rand() < 0.2 ? 'moss' : 'rock'}`, t = { top: `${f.theme}_top`, tint: shade([1, 1, 1], 0.82) };
      if (f.theme === 'rose' || f.theme === 'citrine') for (const dy of [0.25, 0.75]) B.add(mat, x + 0.5, y + dy, z + 0.5, 1, 0.5, 1, t);
      else if (f.theme === 'cistern') for (const dx of [0.25, 0.75]) B.add(mat, x + dx, y + 0.5, z + 0.5, 0.5, 1, 1, t);
      else B.add(mat, x + 0.5, y + 0.5, z + 0.5, 1, 1, 1, t);
    } else if (top) {                                        // the hills themselves: bands of colour, one to each step up
      const zone = inks[zoneAt(x, z)[0].dungeon], bands = [zone.ground, EARTH, zone.leaf[0], zone.leaf[1]];
      for (let y = 0; y < top; y++) B.add('plaster', x + 0.5, y + 0.5, z + 0.5, 1, 1, 1, y === top - 1 ? { top: 'grass_pale', tint: shade(bands[y % 4], 0.9) } : { tint: shade(bands[y % 4], 0.88) });
    }
  }
  const pool = new THREE.Group(); group.add(pool);
  pool.add(sheetOfWater(water, waterMat));

  // ── the bridge, with an islet half way and a gate on it ──
  const wood = '#8a5c38', wood2 = '#6f4830', lanterns = [];
  const islet = (x, z) => Math.hypot(x + 0.5 - MID, (z + 0.5 - 55.5) * 1.1) < 3.1;
  for (let z = 52; z < 59; z++) for (let x = 36; x < 43; x++) if (islet(x, z)) {
    const mid = Math.hypot(x + 0.5 - MID, z + 0.5 - 55.5) < 2; B.add('dirt', x + 0.5, -0.5, z + 0.5, 1, 1, 1, x === 39 ? { tint: shade([1.6, 1.42, 1.18]) } : { top: 'grass_pale', tint: shade(MEADOW, 0.9) });
    if (mid || rand() < 0.6) B.add('rock', x + 0.5, -1.5, z + 0.5, 1, 1, 1, { tint: shade([1, 1, 1], 0.7) });
    if (mid) B.add('rock', x + 0.5, -2.5, z + 0.5, 1, 1, 1, { tint: shade([1, 1, 1], 0.6) });
    if (mid && rand() < 0.6) B.add('rock', x + 0.5, -3.5, z + 0.5, 1, 1, 1, { tint: shade([1, 1, 1], 0.55) });
  }
  for (const [from, to] of [[47.2, 52.9], [58.1, 63.4]]) {
    for (let z = from; z < to; z += 0.5) B.add('planks', MID + (rand() - 0.5) * 0.08, -0.1, z + 0.25, 2.0, 0.18, 0.5, { gap: 0.05, bevel: 0.03, tint: shade([1.1, 1.05, 1], 0.8) });
    for (const s of [-1, 1]) { B.add(wood2, MID + s * 0.8, -0.28, (from + to) / 2, 0.18, 0.2, to - from, o); for (const y of [0.45, 0.78]) B.add('#c9b98a', MID + s * 1.0, y, (from + to) / 2, 0.05, 0.05, to - from, flat);
      for (let z = from + 0.3, i = 0; z < to; z += 1.7, i++) { B.add(wood, MID + s * 1.0, 0.3, z, 0.14, 1.2, 0.14, o); if ((i + (s > 0 ? 1 : 0)) % 2) { B.add(LAMP, MID + s * 1.0, 1.0, z, 0.18, 0.2, 0.18, flat); lanterns.push([MID + s * 1.0, 1.0, z]); } } }
  }
  for (const s of [-1, 1]) { for (const [y, t] of [[0.25, 'rose'], [0.75, 'peach'], [1.25, 'cistern'], [1.75, 'kiln'], [2.25, 'lilac'], [2.75, 'citrine']]) B.add(`${t}_rock`, MID + s * 1.45, y, 55.5, 0.7, 0.5, 0.7); B.add(LAMP, MID + s * 1.45, 3.2, 55.5, 0.3, 0.36, 0.3, flat); lanterns.push([MID + s * 1.45, 3.2, 55.5]); }       // one course for each dungeon beyond
  B.add(wood2, MID, 2.82, 55.5, 2.4, 0.26, 0.4, o); B.add('planks', MID, 2.35, 55.6, 1.6, 0.5, 0.08, flat);

  // ── the mouths ──
  for (const f of FIELD) {
    const cx = f.x + 0.5, fz = f.z + 2, carved = `${f.theme}_carved`, rock = `${f.theme}_rock`, g = glowing(f.glow, 1.6), ot = glowing(f.other, 0.5);
    B.add('#05040a', cx, 1.0, f.z + 1.45, 1.0, 2.0, 0.9, { gap: 0, bevel: 0 });
    for (const s of [-1, 1]) { for (let y = 0; y < 5; y++) B.add(rock, cx + s * 0.82, y * 0.5 + 0.25, fz + 0.1, 0.56, 0.5, 0.6); B.add(g, cx + s * 1.5, 0.75, fz + 0.5, 0.22, 0.3, 0.22, flat); B.add(rock, cx + s * 1.5, 0.3, fz + 0.5, 0.4, 0.6, 0.4); }
    B.add(rock, cx, 2.65, fz + 0.1, 2.5, 0.36, 0.7); for (const s of [-1, 0, 1]) B.add(carved, cx + s, 3.33, fz + 0.05, 1, 1, 0.6, { uv: [0, -2.83 / 4] });
    B.add(wood2, f.x + 2.4, 0.5, f.z + 3.4, 0.12, 1.0, 0.12, o); B.add('planks', f.x + 2.4, 0.95, f.z + 3.42, 0.9, 0.5, 0.08, flat);
    B.glow(f.glow, cx, 1.1, fz + 0.9, 13, 8); halo(f.glow, cx, 1.2, fz + 0.5, 4.2);
    const peak = stoneAt(f.x, f.z)[1];
    if (f.theme === 'rose') for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, x = cx + Math.cos(a) * 5.4, z = f.z + 1 + Math.sin(a) * 4.2; if (nearTrail(x, z, 1.2) || inFront(f, Math.floor(x), Math.floor(z))) continue; B.add('leaves', x, 0.4, z, 1.2, 0.8, 1.0, { bevel: 0.12 }); for (let k = 0; k < 4; k++) B.add(g, x + (rand() - 0.5), 0.8 + rand() * 0.1, z + (rand() - 0.5) * 0.9, 0.18, 0.18, 0.18, flat); }      // a ring of rose bushes
    if (f.theme === 'peach') for (const [dx, dz, c] of [[-3.2, 3.2, f.other], [-2.6, 3.8, '#d88a5c'], [3.6, 2.8, '#d88a5c'], [4.2, 3.4, f.other]]) { B.add(c, cx + dx, 0.35, f.z + dz, 0.6, 0.7, 0.6, { gap: 0, bevel: 0.16 }); B.add(c, cx + dx, 0.78, f.z + dz, 0.34, 0.2, 0.34, flat); }        // tall jars by the steps
    if (f.theme === 'cistern') for (const s of [-1, 1]) { B.add('#e08060', cx + s * 2.4, 1.6, fz - 0.2, 0.3, 3.2, 0.3, o); B.add('#e08060', cx + s * 2.4, 3.1, fz - 0.9, 0.3, 0.3, 1.6, o); B.add('#e08060', cx + s * 2.4, 0.5, fz + 0.3, 0.3, 0.3, 1.2, o); B.add(g, cx + s * 2.4, 0.2, fz + 1.2, 0.9, 0.1, 0.9, flat); }       // copper pipes, still running
    if (f.theme === 'kiln') for (const [dx, dz, h] of [[-1.6, 0, 2.6], [1.9, -0.6, 3.4], [0.2, -1.2, 2.0]]) { const x = cx + dx, z = f.z + dz, y = stoneAt(Math.floor(x), Math.floor(z))[1]; for (let k = 0; k < h * 2; k++) B.add(rock, x, y + k * 0.5 + 0.25, z, 0.9 - k * 0.04, 0.5, 0.9 - k * 0.04); B.add(g, x, y + h + 0.1, z, 0.5, 0.2, 0.5, flat); }      // chimneys
    if (f.theme === 'lilac') for (const [dx, dz] of [[-3, 3], [3.4, 4.4], [-2.6, 6], [4.4, 1.6], [-4.4, 1.4]]) { const x = cx + dx, z = f.z + dz; if (pathCells.has(key(Math.floor(x), Math.floor(z)))) continue; B.add('#5e4494', x, 1.3, z, 0.14, 2.6, 0.14, o); B.add('#5e4494', x, 2.95, z, 0.46, 0.08, 0.46, flat); B.add(ot, x, 2.75, z, 0.3, 0.34, 0.3, flat); B.glow(f.other, x, 2.6, z, 5, 6); halo(f.other, x, 2.7, z, 2.4, 0.08); }       // tall lamps
    if (f.theme === 'citrine') for (const [dx, dz, h] of [[-3.2, 0.6, 4.5], [3.4, 0.6, 4.5], [0, -1.4, 6]]) {      // three towers with battlements and a flag on each
      const x = cx + dx, z = f.z + dz; for (let k = 0; k < h * 2; k++) B.add(k % 5 === 4 ? `${f.theme}_moss` : rock, x, k * 0.5 + 0.25, z, 1.5, 0.5, 1.5); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.add(rock, x + a * 0.6, h + 0.25, z + b * 0.6, 0.5, 0.5, 0.5);
      B.add(wood2, x, h + 1.0, z, 0.08, 2.0, 0.08, o); B.add(ot, x + 0.45, h + 1.65, z, 0.8, 0.5, 0.05, flat); B.add(LAMP, x, h * 0.6, z + 0.77, 0.26, 0.5, 0.05, flat); }
    void peak;
  }

  // ── lanterns, trees, bushes ──
  for (const pts of trails) for (let i = 2; i < pts.length - 1; i += 2) { const [x, z] = pts[i], s = i % 4 ? 0.85 : -0.85, lx = x + s, lz = z + s * 0.6; if (pathCells.has(key(Math.floor(lx), Math.floor(lz)))) continue; B.add('rock', lx, 0.14, lz, 0.3, 0.28, 0.3, { bevel: 0.05 }); B.add(LAMP, lx, 0.37, lz, 0.16, 0.18, 0.16, flat); lanterns.push([lx, 0.5, lz]); }
  for (const [x, y, z] of lanterns) { halo(0xffb060, x, y, z, 2.2, 0.09); B.glow(0xffb060, x, y + 0.1, z, 2.6, 4.5); }
  B.add(wood2, hub[0] + 1.6, 0.8, hub[1] - 1.2, 0.14, 1.6, 0.14, o); FIELD.forEach((f, i) => B.add(`${f.theme}_rock`, hub[0] + 1.6 + (f.x < MID ? -0.3 : 0.3), 0.7 + i * 0.2, hub[1] - 1.1, 0.9, 0.16, 0.08, flat));        // a signpost with six coloured arms
  const crown = { 6: 'round', 7: 'round', 8: 'flat', 9: 'tall', 10: 'round', 11: 'tall' };
  const tree = (x, z, s, shape, t, P = B) => {
    const y = height(Math.floor(x), Math.floor(z)), add = (dy, w, h) => P.add('leaves_pale', x, y + dy * s, z, w * s, h * s, w * s, { bevel: 0.13, tint: t });
    const trunk = shape === 'flat' ? 2.2 : shape === 'tall' ? 0.7 : 1.2; P.add('bark', x, y + trunk / 2 * s, z, 0.32 * s, trunk * s, 0.32 * s, { bevel: 0.06 });
    if (shape === 'flat') { add(2.3, 2.5, 0.5); add(2.7, 1.6, 0.4); } else if (shape === 'tall') { add(1.2, 1.1, 1.0); add(2.1, 1.25, 1.0); add(3.0, 0.95, 0.9); add(3.8, 0.5, 0.8); } else { add(1.55, 1.9, 0.9); add(2.3, 1.45, 0.8); add(2.95, 0.8, 0.6); }
  };
  const room = (x, z, r) => { const cx = Math.floor(x), cz = Math.floor(z); return land(cx, cz) && edge(cx, cz) >= 1 && !secretAt(x, z, 0.9) && !laneCells.has(key(cx, cz)) && !nearTrail(x, z, r) && !poolAt(cx, cz) && !stoneAt(cx, cz)[0] && Math.hypot(x - hub[0], z - hub[1]) > 3.4 && !FIELD.some((f) => Math.abs(x - f.x - 0.5) < 6.5 && z > f.z - 2 && z < f.z + 11); };
  const trunks = [];
  for (let tries = 0; tries < 14000 && trunks.length < 420; tries++) {
    const x = X0 + 1.5 + rand() * (W - 3), z = Z0 + 1.5 + rand() * (D - 3); if (!room(x, z, 1.9) || trunks.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.8)) continue;
    const [f, d] = zoneAt(x, z), ink = inks[f.dungeon], far = d > 13 + rand() * 5;
    trunks.push([x, z]); tree(x, z, 0.7 + rand() * 0.55, far ? 'round' : crown[f.dungeon], shade(far ? tone('#6cb470') : rand() < 0.1 ? ink.other : ink.leaf[rand() < 0.65 ? 0 : 1], 0.82));
  }
  for (let tries = 0, made = 0; tries < 3000 && made < 130; tries++) {
    const x = X0 + 1.5 + rand() * (W - 3), z = Z0 + 1.5 + rand() * (D - 3); if (!room(x, z, 0.9) || !nearTrail(x, z, 2.6) || trunks.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.2)) continue;
    const ink = inks[zoneAt(x, z)[0].dungeon], y = height(Math.floor(x), Math.floor(z)), big = rand(); B.add('leaves_pale', x, y + 0.2 + big * 0.12, z, 0.5 + big * 0.4, 0.4 + big * 0.24, 0.5 + big * 0.4, { bevel: 0.12, tint: shade(rand() < 0.5 ? ink.other : ink.leaf[1], 0.85) }); made++;
  }
  for (const p of pools) { B.glow(0x3ad8e0, p.x, 0.8, p.z, 7, 7); halo(0x3ad8e0, p.x, 0.3, p.z, 5, 0.05); }
  B.glow(0xff9ab8, X0 - 4, 11, Z0 + D * 0.4, 135, 66); B.glow(0x8a9aff, X1 + 4, 11, Z0 + D * 0.4, 125, 66); B.glow(0xffd8a0, X0 + W * 0.28, 10, Z0 + D + 6, 120, 60); B.glow(0x8affe8, X0 + W * 0.74, 10, Z0 + D + 6, 110, 60);
  B.glow(0x7ce8ff, secrets[0].x, 1.6, secrets[0].z, 10, 8); B.glow(0xffc0a0, secrets[1].x, 1.6, secrets[1].z + 1, 10, 8);
  B.build(group, glows);
  for (const s of secrets) {                                 // a thicket over each until somebody looks behind it
    const K = new Bricks(rand), H = new Bricks(rand), ink = inks[zoneAt(s.x, s.z)[0].dungeon]; s.cover = new THREE.Group(); s.open = new THREE.Group();
    for (const P of [K, H]) { P.glows = B.glows; P.near = B.near; P.far = B.far; }
    for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.4 + Math.sqrt(i / 46) * s.r, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (land(Math.floor(x), Math.floor(z))) tree(x, z, 0.8 + rand() * 0.4, i % 3 ? 'round' : 'tall', shade(i % 5 ? ink.leaf[i % 2] : ink.other, 0.8), K); }
    s.lane.slice(1, -1).forEach(([x, z]) => { if (Math.hypot(x - s.x, z - s.z) > 4.6) H.add('rock', x, 0.03, z, 0.7, 0.1, 0.6, { bevel: 0.04, tint: [1.3, 1.2, 1.1] }); });
    HIDDEN[s.id](H, rand, s.x, s.z, glowing); K.build(s.cover, glows); H.build(s.open, glows); s.open.visible = false; group.add(s.cover, s.open);
  }

  // petals and fireflies over the meadows
  const N = 340, pos = new Float32Array(N * 3), seed = new Float32Array(N * 3), geo = new THREE.BufferGeometry();
  for (let i = 0; i < N; i++) { pos.set([X0 + rand() * W, 0.3 + rand() * 3, Z0 + rand() * D], i * 3); seed.set([rand(), 0.5 + rand(), 0.07 + rand() * 0.08], i * 3); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  const points = new THREE.Points(geo, flies); points.frustumCulled = false; group.add(points);

  const kiln = FIELD[3];
  return {
    northWay: [...road, ...bridge, ...spine, ...north.slice(1)], ways, lightAt: (...a) => B.lightAt(...a), secrets, folk: { celeste: [hub[0] - 2.2, hub[1] + 2.4], rusk: [MID + 2.4, Z0 + 4.5] }, centre: new THREE.Vector3(X0 + W / 2 + 1.5, 0, Z0 + D / 2 + 2), edge: 54, far: Z0 + D, chimney: new THREE.Vector3(kiln.x + 2.4, stoneAt(kiln.x + 2, kiln.z - 1)[1] + 3.8, kiln.z - 0.6),
    stroll: [...road, ...bridge.slice(0, 2), [MID + 1.2, 56.4]],
    sites: [
      ...secrets.map((s) => ({ id: 'secret:' + s.id, secret: s.id, area: 2, at: new THREE.Vector3(s.x, 1.2, s.z), reach: 4.4 })),
      { id: 'roadnorth', name: 'The bridge to the High Crags', area: 2, at: new THREE.Vector3(MID, 0.6, Z0 + D - 2), reach: 1.7 },
      { id: 'roadback', name: 'The road to town', area: 2, at: new THREE.Vector3(MID, 0.6, Z0 + 1.6), reach: 1.7 },
      ...FIELD.map((f) => ({ id: 'cave' + f.dungeon, name: f.name, area: 2, at: new THREE.Vector3(f.x + 0.5, 1.6, f.z + 2.2), reach: 2.4, level: f.level, dungeon: f.dungeon })),
    ],
  };
}
