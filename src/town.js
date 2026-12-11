// Builds the town: a big island at dusk. The tavern and the houses stand in the middle, fields run
// outwards from them, and beyond the fields are woods. Thin trails wind out through all of it, past
// ponds and over low hills, to the mouth of each dungeon. Some places are hidden behind the trees. There are empty plots
// for buildings to come, a boarded-up mine, a fire to sit round.
// Same bevelled bricks and pixel surfaces as the dungeons, seen from above at an angle.
import * as THREE from 'three';
import { pixelTex, softTex, PX } from './assets.js';
import { rng } from './sim/rng.js';
import { bevelBoxTris, takesBakedLight } from './world.js';
import { PixelSprite } from './sprite.js';
import { BUILDINGS, PLOTS } from './game/buildings.js';
import { buildHills, FIELD } from './hills.js';
import { buildCrags, SPOTS } from './area3/island.js';
import { buildWilds, SPOTS4 } from './area4/island.js';
import { defenceMark } from './defmark.js';
import { settledMark, markKind, dropMark } from './dressing.js';
import { CROPS, SOIL, plant, scarecrow, cottage, garden, tools, well, windmill, sails, SAILS, barn, hives, HIDDEN, residence } from './country.js';
import { planHouses, planExtras, fenceOf } from './townhouses.js';
import { HOUSE_COUNT } from './game/houses.js';
import { GIVERS } from './game/quests.js';

export const YAW = Math.PI / 4;              // the camera looks along the diagonal of the island
const TEX_UNITS = 4, px = (n) => n / PX;

// A box as twelve triangles, each with the way it faces.
function plainBoxTris(w, h, d) {
  const x = w / 2, y = h / 2, z = d / 2, out = [];
  const face = (n, a, b, c, e) => { out.push({ p: [a, b, c], n }, { p: [a, c, e], n }); };
  face([1, 0, 0], [x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]); face([-1, 0, 0], [-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]);
  face([0, 1, 0], [-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]); face([0, -1, 0], [-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]);
  face([0, 0, 1], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]); face([0, 0, -1], [x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]);
  return out;
}

// Gathers bricks by surface and joins each surface into one mesh.
export class Bricks {
  constructor(rand) { this.rand = rand; this.buckets = new Map(); this.glows = []; this.near = new Map(); this.far = []; }
  // A lamp whose light is worked out once, when the bricks are built, and stored in them. A town
  // has dozens of small coloured lamps; lit this way they cost nothing while the game runs.
  glow(color, x, y, z, power, range) {
    const c = new THREE.Color(color), L = { x, y, z, r: c.r * power, g: c.g * power, b: c.b * power, range };
    this.glows.push(L);
    if (range > 16) { this.far.push(L); return; }             // the big washes reach everything
    for (let gx = Math.floor((x - range) / 8); gx <= Math.floor((x + range) / 8); gx++) for (let gz = Math.floor((z - range) / 8); gz <= Math.floor((z + range) / 8); gz++) {
      const k = gx * 1000 + gz; if (!this.near.has(k)) this.near.set(k, []); this.near.get(k).push(L);
    }
  }
  // Stored light arriving at a point that faces a given way. wrap: lit from both sides, for flat sprites.
  lightAt(x, y, z, nx, ny, nz, out, wrap = false) {
    out[0] = out[1] = out[2] = 0;
    for (const list of [this.far, this.near.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8))]) for (const L of list || []) {
      const dx = L.x - x, dy = L.y - y, dz = L.z - z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > L.range * L.range) continue;
      const d = Math.sqrt(d2) || 0.001; let facing = (nx * dx + ny * dy + nz * dz) / d;
      if (wrap) facing = Math.abs(facing) * 0.7 + 0.3; else if (facing <= 0) continue;
      const w = d / L.range, k = facing * Math.pow(Math.max(0, 1 - w * w * w * w), 2) / Math.max(Math.pow(d, 1.6), 0.01);
      out[0] += L.r * k; out[1] += L.g * k; out[2] += L.b * k;
    }
    return out;
  }
  // o.plain: a simple box with square edges, a quarter of the work, for blocks nobody sees closely
  add(mat, cx, cy, cz, w, h, d, o = {}) {
    const low = -h / 2 + (o.bevel ?? 0.07) * 1.5, tint = o.tint || [1, 1, 1], [uo, vo] = o.uv || [Math.floor(this.rand() * 64) / 64, Math.floor(this.rand() * 64) / 64];
    for (const tri of o.plain ? plainBoxTris(w - 0.035, h - 0.035, d - 0.035) : bevelBoxTris(w - (o.gap ?? 0.035), h - (o.gap ?? 0.035), d - (o.gap ?? 0.035), o.bevel ?? 0.07)) {
      if (o.lid && (tri.n[1] < 0.1 || tri.p[0][1] < low)) continue;        // ground with more ground all round it: only the top can be seen
      const n = tri.n, ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]), name = n[1] > 0.9 && o.top ? o.top : mat;
      if (!this.buckets.has(name)) this.buckets.set(name, []);
      const b = this.buckets.get(name);
      for (const p of tri.p) {
        const x = p[0] + cx, y = p[1] + cy, z = p[2] + cz;
        const [u, v] = ax > ay && ax > az ? [z, y] : ay > az ? [x, -z] : [x, y];
        b.push(x, y, z, n[0], n[1], n[2], u / TEX_UNITS + uo, v / TEX_UNITS + vo, tint[0], tint[1], tint[2]);
      }
    }
  }
  build(parent, extra = {}) {
    for (const [name, data] of this.buckets) {
      const buf = new THREE.InterleavedBuffer(new Float32Array(data), 11), geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.InterleavedBufferAttribute(buf, 3, 0));
      geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(buf, 3, 3));
      geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(buf, 2, 6));
      geo.setAttribute('color', new THREE.InterleavedBufferAttribute(buf, 3, 8));
      const flat = name.startsWith('#');        // '#rrggbb' is a plain colour, anything else a surface in assets/blocks
      let mat = new THREE.MeshStandardMaterial(flat ? { color: name, vertexColors: true, roughness: 0.9, ...(extra[name] || {}) }
        : { map: pixelTex(`blocks/${name}.png`), normalMap: pixelTex(`blocks/${name}_n.png`, { srgb: false }), normalScale: new THREE.Vector2(0.8, 0.8), vertexColors: true, roughness: 0.92 });
      if (this.glows.length) {                               // store the lamps' light at every corner
        const n = data.length / 11, baked = new Float32Array(n * 3), lit = [0, 0, 0];
        for (let i = 0; i < n; i++) { const o = i * 11; this.lightAt(data[o], data[o + 1], data[o + 2], data[o + 3], data[o + 4], data[o + 5], lit); baked.set(lit, i * 3); }
        geo.setAttribute('baked', new THREE.BufferAttribute(baked, 3)); mat = takesBakedLight(mat, true);
      }
      const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
    }
  }
}

// All the still water there is, as one flat mesh.
function sheetOfWater(cells, mat) {
  const pos = new Float32Array(cells.length * 18), nor = new Float32Array(cells.length * 18);
  cells.forEach(([x, z], i) => { const a = x - 0.01, b = x + 1.01, c = z - 0.01, d = z + 1.01, y = -0.14; pos.set([a, y, c, a, y, d, b, y, d, a, y, c, b, y, d, b, y, c], i * 18); for (let k = 0; k < 6; k++) nor[i * 18 + k * 3 + 1] = 1; });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; return m;
}
// Every soft glow in the air as one mesh: squares that always face the camera.
function manyHalos(list, tex) {
  const geo = new THREE.InstancedBufferGeometry(), at = new Float32Array(list.length * 4), tint = new Float32Array(list.length * 3);
  list.forEach((h, i) => { at.set(h.slice(0, 4), i * 4); tint.set(h.slice(4), i * 3); });
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geo.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); geo.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3)); geo.instanceCount = list.length;
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { map: { value: tex } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 at; attribute vec3 tint; varying vec2 vUv; varying vec3 vT; void main() { vUv = position.xy + 0.5; vT = tint; vec4 mv = modelViewMatrix * vec4(at.xyz, 1.0); mv.xy += position.xy * at.w; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; varying vec3 vT; void main() { vec4 c = texture2D(map, vUv); gl_FragColor = vec4(c.rgb * c.a * vT, 1.0); }' }));
  m.frustumCulled = false; return m;
}

export function buildTown(opts = {}) {
  const X0 = -45, Z0 = -58, W = 168, D = 106, X1 = X0 + W, Z1 = Z0 + D, group = new THREE.Group(), rand = rng(4242), B = new Bricks(rand);
  const shade = (lo = 0.86) => { const k = lo + rand() * (1 - lo); return [k, k, k]; };
  const key = (x, z) => x + ',' + z;

  // ── where things are ──
  // The tavern sits on a square in the middle of the island, with houses round it. A thin trail of
  // its own winds out from the square to each way underground, and they lie far apart: one to each
  // side of the island. First come fields, then woods with ponds and low grassy hills.
  const tavern = { x: 36, z: 1, w: 6, d: 5 }, hub = [39.5, 8.5], fire = { x: 34.5, z: 11.6 };
  const out = (x, z) => Math.hypot((x - hub[0]) / 1.35, z - hub[1]), NEAR = 14.5;        // how far out somewhere is; the houses and the square lie within NEAR
  const hollow = { x: 1, z: -6 };              // Glowcap Hollow: the block its mouth is cut into, facing east
  const mine = { x: 21, z: -27 };               // the boarded mine: the block its door is in, facing south
  const field = [                              // four more ways underground, each a mound with a mouth facing south
    { dungeon: 2, name: 'Mossback Burrow', x: 60, z: -27, rx: 2.6, rz: 2.3, high: 2.6, glow: '#ffa23a' },
    { dungeon: 3, name: 'Dusk Depths', x: 88, z: -5, rx: 2.4, rz: 2.4, high: 4.2, glow: '#9a5cff' },
    { dungeon: 4, name: "Spinner's Deep", x: 80, z: 32, rx: 2.8, rz: 2.2, high: 3.0, glow: '#ff4fa3' },
    { dungeon: 5, name: 'Sporefall', x: -3, z: 32, rx: 2.8, rz: 2.4, high: 3.4, glow: '#93cf6e' },
  ];
  // A thin winding line of points from one place to another: it swings from side to side and comes back to true at each end.
  const wander = (from, to, seed, sway = 3) => {
    const r = rng(seed), dx = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dx, dz), n = Math.max(2, Math.round(len / 2.5)), nx = -dz / len, nz = dx / len;
    const k1 = 1.2 + r() * 1.3, k2 = 2.6 + r() * 2, p1 = r() * 6.28, p2 = r() * 6.28, out = [];
    for (let i = 1; i <= n; i++) {
      const t = i / n, off = (Math.sin(t * 6.28 * k1 + p1) * sway + Math.sin(t * 6.28 * k2 + p2) * sway * 0.45) * Math.sin(Math.PI * t);
      out.push([Math.floor(from[0] + dx * t + nx * off) + 0.5, Math.floor(from[1] + dz * t + nz * off) + 0.5]);
    }
    return out;
  };
  const through = (points, seed, sway) => { const out = [points[0]]; for (let i = 1; i < points.length; i++) out.push(...wander(points[i - 1], points[i], seed + i * 7, sway)); return out; };
  const mouth = (f) => [[f.x + 0.5, f.z + 5.5], [f.x + 0.5, f.z + 2.6]];        // come up to a mound from the south, then to its door
  const ways = {
    1: [...through([hub, [31.5, 7.5], [17.5, 3.5], [hollow.x + 4.5, hollow.z + 0.5]], 11), [hollow.x + 1.6, hollow.z + 0.5]],
    2: [...through([hub, [45.5, 6.5], [54.5, -9.5], mouth(field[0])[0]], 23), mouth(field[0])[1]],
    3: [...through([hub, [47.5, 9.5], [67.5, 7.5], mouth(field[1])[0]], 31), mouth(field[1])[1]],
    4: [...through([hub, [44.5, 13.5], [62.5, 25.5], mouth(field[2])[0]], 43), mouth(field[2])[1]],
    5: [...through([hub, [33.5, 14.5], [16.5, 24.5], mouth(field[3])[0]], 59), mouth(field[3])[1]],
  };
  const roadOut = through([hub, [39.5, 22.5], [39.5, 36.5], [39.5, Z1 - 0.6]], 67, 1.6);
  const others = [roadOut, [...through([[31.5, 7.5], [29.5, -5.5], [mine.x + 0.5, mine.z + 3.5]], 71, 2), [mine.x + 0.5, mine.z + 1.6]], [hub, [38.5, 6.6]], [hub, [36.5, 10.5], [fire.x + 1.1, fire.z - 0.6]]];
  const mounds0 = [[hollow.x, hollow.z], [mine.x, mine.z], ...field.map((f) => [f.x, f.z])], pathCells = new Set();
  const trail = (pts) => {                                 // one block wide, and never joined only at a corner
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 3);
      let px0 = Math.floor(x0), pz0 = Math.floor(z0);
      for (let k = 0; k <= n; k++) {
        const cx = Math.floor(x0 + (x1 - x0) * k / n), cz = Math.floor(z0 + (z1 - z0) * k / n);
        if (cx !== px0 && cz !== pz0) pathCells.add(key(cx, pz0));
        pathCells.add(key(cx, cz)); px0 = cx; pz0 = cz;
      }
    }
  };
  for (const w of [...Object.values(ways), ...others]) trail(w);
  // farms in the fields, each in a yard of its own with a path to it
  const yards = [{ id: 'mill', x: 40.5, z: -12.5, r: 4.4, from: [[45.5, 6.5], [45.5, -3.5]] }, { id: 'barn', x: 67.5, z: -4.5, r: 4.6, from: [[62.5, 8.5]] }, { id: 'hives', x: 25.5, z: 27.5, r: 4.2, from: [[26.5, 19.5]] }];
  const nearestTo = (x, z) => { let best = null, bd = 1e9; for (const w of Object.values(ways)) for (let i = 1; i < w.length - 1; i++) { const d = Math.hypot(w[i][0] - x, w[i][1] - z); if (d < bd) { bd = d; best = [w, i]; } } return [...best, bd]; };
  for (const y of yards) { const [w, i] = nearestTo(...y.from[0]); y.way = [...w.slice(0, i + 1), ...through([w[i], ...y.from.slice(1), [y.x + 0.5, y.z + y.r - 1.4]], 83 + y.x, 1).slice(1)]; trail(y.way.slice(i)); }
  const yardAt = (x, z, pad = 0) => yards.some((y) => Math.hypot(x - y.x, z - y.z) < y.r + pad);
  // ── the land itself ──
  const at = (x, z) => (z - Z0) * W + x - X0, isle = new Uint8Array(W * D), rim = new Uint8Array(W * D);
  for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) {
    const u = (x + 0.5 - X0 - W / 2) / (W / 2), v = (z + 0.5 - Z0 - D / 2) / (D / 2), a = Math.atan2(v, u), jag = ((x * 7 + z * 13) % 5 + 5) % 5 < 2 ? 0.014 : 0;
    isle[at(x, z)] = (Math.abs(x - 39) < 4 && z > 20) || Math.pow(Math.abs(u) ** 3.6 + Math.abs(v) ** 3.6, 1 / 3.6) < 0.97 + 0.02 * Math.sin(a * 5 + 1) + 0.012 * Math.sin(a * 11) - jag ? 1 : 0;
  }
  const land = (x, z) => x >= X0 && z >= Z0 && x < X1 && z < Z1 && isle[at(x, z)] === 1;
  for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) if (land(x, z)) rim[at(x, z)] = Math.min(x > X0 ? rim[at(x - 1, z)] : 0, z > Z0 ? rim[at(x, z - 1)] : 0, 40) + 1;
  for (let z = Z1 - 1; z >= Z0; z--) for (let x = X1 - 1; x >= X0; x--) if (land(x, z)) rim[at(x, z)] = Math.min(rim[at(x, z)], (x < X1 - 1 ? rim[at(x + 1, z)] : 0) + 1, (z < Z1 - 1 ? rim[at(x, z + 1)] : 0) + 1);
  const edge = (x, z) => (land(x, z) ? rim[at(x, z)] - 1 : -1);            // how many blocks in from the edge
  // places behind the trees, each as far from any trail as it can be near where it is wanted, with a lane through the woods to it
  const laneCells = new Set(), secrets = [['orchard', -10, 16], ['shrine', 40, -27], ['cove', 92, 15], ['circle', 78, -24], ['meadow', -2, -24]].map(([id, wx, wz], n) => {
    let best = null, bs = -1e9;
    if (id === 'cove') { let x = X1; while (!land(x, wz) || !land(x, wz + 1)) x--; best = [x - 4.5, wz + 0.5]; }
    else for (let dz = -4; dz <= 4; dz++) for (let dx = -5; dx <= 5; dx++) { const x = wx + dx + 0.5, z = wz + dz + 0.5, d = Math.min(nearestTo(x, z)[2], 9), e = Math.min(edge(wx + dx, wz + dz), 8), s = Math.min(d - 6.5, e - 6) * 3 - Math.hypot(dx, dz) * 0.3 - (mounds0.some((m) => Math.hypot(x - m[0], z - m[1]) < 10) ? 40 : 0); if (s > bs) { bs = s; best = [x, z]; } }
    const [x, z] = best, [w, i] = nearestTo(x, z), lane = through([w[i], [x, z]], 131 + n * 17, 1.4);
    for (const [cx, cz] of lane) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) laneCells.add(key(Math.floor(cx) + a, Math.floor(cz) + b));
    return { id, x, z, r: 5.3, lane, way: [...w.slice(0, i + 1), ...lane.slice(1)] };
  });
  const secretAt = (x, z, pad = 0) => secrets.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + pad);
  const nearTrail = (x, z, r) => { for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) if (pathCells.has(key(Math.floor(x) + dx, Math.floor(z) + dz)) && Math.hypot(Math.floor(x) + dx + 0.5 - x, Math.floor(z) + dz + 0.5 - z) < r) return true; return false; };
  const inTavern = (x, z, pad = 0) => x >= tavern.x - pad && x < tavern.x + tavern.w + pad && z >= tavern.z - pad && z < tavern.z + tavern.d + pad;
  const mounds = [[hollow.x - 1.5, hollow.z, 4.6], [mine.x + 0.5, mine.z, 3.6], ...field.map((f) => [f.x + 0.5, f.z + 0.5, 4.4])];
  // empty plots for buildings to come, staked out round the clearing wherever no trail runs
  const plots = [], lots = [];
  for (let a = 0; a < 400 && plots.length < PLOTS.length; a++) {
    const ang = a * 2.4, dist = 7 + (a % 7) * 1.5, x = Math.round(hub[0] + Math.cos(ang) * dist * 1.25 - 1.5), z = Math.round(hub[1] - 2 + Math.sin(ang) * dist - 1.5);
    let ok = !inTavern(x + 1.5, z + 1.5, 3.2) && Math.hypot(x + 1.5 - fire.x, z + 1.5 - fire.z) > 4.5 && !plots.some((p) => Math.abs(p.x - x) < 5 && Math.abs(p.z - z) < 5);
    for (let dz = -1; dz <= 3 && ok; dz++) for (let dx = -1; dx <= 3; dx++) if (pathCells.has(key(x + dx, z + dz))) ok = false;
    if (ok) plots.push({ id: 'plot:' + PLOTS[plots.length], building: PLOTS[plots.length], name: BUILDINGS[PLOTS[plots.length]].name, x, z });
  }
  for (let a = 0; a < 900 && lots.length < 13; a++) {        // and houses, wherever there is room left between the plots and the fields
    const ang = a * 2.4 + 0.7, dist = 6.5 + (a % 19) * 0.45, x = Math.round(hub[0] + Math.cos(ang) * dist * 1.35 - 1.5), z = Math.round(hub[1] - 1 + Math.sin(ang) * dist - 1);
    let ok = !inTavern(x + 1.5, z + 1, 3) && Math.hypot(x + 1.5 - fire.x, z + 1 - fire.z) > 5 && ![...plots, ...lots].some((p) => Math.abs(p.x - x) < 4.4 && Math.abs(p.z - z) < 4);
    for (let dz = 0; dz <= 2 && ok; dz++) for (let dx = 0; dx <= 3; dx++) if (pathCells.has(key(x + dx, z + dz))) ok = false;
    if (ok) lots.push({ x, z });
  }
  const inPlot = (x, z, pad = 0) => plots.concat(lots).some((p) => x >= p.x - pad && x < p.x + 3 + pad && z >= p.z - pad && z < p.z + 3 + pad);
  // ── residents' houses (src/game/houses.js, src/townhouses.js) ──
  // The ground for every house is staked out at once (after the four big fields, before the rest of the farms), whether or not the house has been bought,
  // so that nothing else is planned onto it. Until it is bought it is woods; when it is, the woods there (and a thinning of the woods round about) go and the house, garden and field appear.
  const mouthRoom = (x, z) => field.some((f) => Math.abs(x - f.x - 0.5) < 6.2 && z > f.z + 1 && z < f.z + 11) || (Math.abs(z - hollow.z - 0.5) < 6.2 && x > hollow.x && x < hollow.x + 11);
  const houseOk = (x, z) => land(x, z) && edge(x, z) >= 2 && !farmAt(x, z, 1) && !pathCells.has(key(x, z)) && !laneCells.has(key(x, z)) && !inTavern(x + 0.5, z + 0.5, 1.5) && !yardAt(x + 0.5, z + 0.5, 1)
    && !secretAt(x + 0.5, z + 0.5, 0.8) && !mounds.some((m) => Math.hypot(x + 0.5 - m[0], z + 0.5 - m[1]) < m[2] + 1.5) && !inPlot(x + 0.5, z + 0.5, 1.3) && Math.hypot(x + 0.5 - fire.x, z + 0.5 - fire.z) > 4 && !mouthRoom(x + 0.5, z + 0.5);
  const GROW = 1.4;                // how far each house pushes the edge of the woods out (the town ends up 1.9 times as wide)
  let zones = [];
  const zoneCell = new Map();           // the cells a zone draws for itself (ground under the house, its lane, its field): zone number
  const stakeZones = () => {
    zones = planHouses({ rand: rng(8181), hub, out, ok: houseOk, trail: (x, z) => pathCells.has(key(x, z)), count: HOUSE_COUNT, near: NEAR, grow: GROW, bounds: { x0: X0 + 3, z0: Z0 + 3, x1: X1 - 8, z1: Z1 - 8 } });
    for (const Z of zones) {
      const F = Z.field; Z.fenceInfo = fenceOf(Z); Z.fence = Z.fenceInfo.fence; Z.gate = Z.fenceInfo.gate;
      for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) zoneCell.set(key(Z.px + dx, Z.pz + dz), Z.n);
      for (const [x, z] of Z.lane) zoneCell.set(key(x, z), Z.n);
      for (let z = F.z0; z <= F.z1; z++) for (let x = F.x0; x <= F.x1; x++) zoneCell.set(key(x, z), Z.n);
      if (Z.gate) zoneCell.set(Z.gate, Z.n);
    }
  };
  // how far a point is from a zone's ground (yard, field and fence, lane); 0 or less is inside it
  const zoneGap = (Z, x, z) => {
    const y = Z.yard, F = Z.field; let d = Math.min(Math.hypot(Math.max(y.x0 - x, 0, x - (y.x1 + 1)), Math.max(y.z0 - z, 0, z - (y.z1 + 1))), Math.hypot(Math.max(F.x0 - 1 - x, 0, x - (F.x1 + 2)), Math.max(F.z0 - 1 - z, 0, z - (F.z1 + 2))));
    for (const [lx, lz] of Z.lane) d = Math.min(d, Math.hypot(Math.max(lx - x, 0, x - (lx + 1)), Math.max(lz - z, 0, z - (lz + 1))));
    for (const E of Z.extras) d = Math.min(d, Math.hypot(Math.max(E.x0 - 1 - x, 0, x - (E.x1 + 2)), Math.max(E.z0 - 1 - z, 0, z - (E.z1 + 2))));
    return d;
  };
  const inZone = (x, z, pad = 0) => zones.some((Z) => zoneGap(Z, x, z) < pad + 0.001);      // within pad of any zone's ground, built or not
  const zoneOf = (x, z, pad = 0) => zones.find((Z) => zoneGap(Z, x, z) < pad + 0.001);
  // the fields: separate plots of their own sizes, small near the houses and large far out, each fenced, some with a corner left out. They are staked out before the ponds, hills and trees, which keep clear of them.
  const frand = rng(5151), farms = [], mound = (x, z, pad) => mounds.some((m) => Math.hypot(x - m[0], z - m[1]) < m[2] + pad);
  const inFarm = (f, x, z) => x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 && !(f.cut && x >= f.cut[0] && x <= f.cut[2] && z >= f.cut[1] && z <= f.cut[3]);
  const farmAt = (x, z, pad = 0) => farms.some((f) => x >= f.x0 - pad && x < f.x1 + 1 + pad && z >= f.z0 - pad && z < f.z1 + 1 + pad);      // inside a plot's block grown by pad
  const CLASSES = [[15, 22, 9, 13, 28, 58], [15, 21, 9, 13, 24, 56], [14, 20, 8, 12, 22, 52], [13, 18, 8, 11, 26, 50], [9, 13, 6, 9, 15, 38], [9, 12, 6, 8, 14, 34], [8, 12, 6, 8, 12, 30], [9, 13, 6, 9, 18, 42], [5, 8, 4, 6, 9, 22], [5, 7, 4, 6, 9, 22], [5, 8, 4, 5, 9, 24], [6, 8, 4, 6, 10, 24], [5, 7, 4, 5, 9, 20], [5, 8, 4, 6, 10, 26]];
  const gateCells = new Set();
  const fits = (f) => {
    if (farms.some((g) => f.x0 - 3 <= g.x1 && f.x1 + 3 >= g.x0 && f.z0 - 3 <= g.z1 && f.z1 + 3 >= g.z0)) return false;
    for (let z = f.z0 - 1; z <= f.z1 + 1; z++) for (let x = f.x0 - 1; x <= f.x1 + 1; x++) {
      const px = x + 0.5, pz = z + 0.5, inside = inFarm(f, x, z);
      if (!land(x, z) || edge(x, z) < 2 || out(px, pz) < 8 || inTavern(px, pz, 1.2) || yardAt(px, pz, 0.6) || inPlot(px, pz, inside ? 1.3 : 0.6) || inZone(px, pz, inside ? 1.4 : 0.8) || secretAt(px, pz, 0.4) || mound(px, pz, 0.6) || (inside && (pathCells.has(key(x, z)) || laneCells.has(key(x, z)) || nearTrail(px, pz, 1.5)))) return false;
    }
    return true;
  };
  CLASSES.forEach(([w0, w1, d0, d1, r0, r1], ci) => {
    for (let t = 0; t < 3000; t++) {
      const ang = frand() * 6.2832, dist = r0 + frand() * (r1 - r0);
      let w = w0 + Math.floor(frand() * (w1 - w0 + 1)), d = d0 + Math.floor(frand() * (d1 - d0 + 1)); if (frand() < 0.5) [w, d] = [d, w];
      const x0 = Math.round(hub[0] + Math.cos(ang) * dist * 1.35 - w / 2), z0 = Math.round(hub[1] + Math.sin(ang) * dist - d / 2); let f = { x0, z0, x1: x0 + w - 1, z1: z0 + d - 1, cut: null };
      if (!fits(f)) continue;
      const room = ci < 4 ? 8 : ci < 8 ? 4 : 0, goal = Math.floor(frand() * (room + 1));      // the big ones spread out into whatever room they find, one block at a time
      for (let g = 0, grown = 0; g < 60 && grown < goal * 2; g++) {
        const side = Math.floor(frand() * 4), h = { ...f, x0: f.x0 - (side === 0), x1: f.x1 + (side === 1), z0: f.z0 - (side === 2), z1: f.z1 + (side === 3) };
        if (fits(h)) { f = h; grown++; }
      }
      const W = f.x1 - f.x0 + 1, D = f.z1 - f.z0 + 1;
      if (W >= 9 && D >= 6 && frand() < 0.45) { const nw = 2 + Math.floor(frand() * 3), nd = 2 + Math.floor(frand() * 2), cx = frand() < 0.5, cz = frand() < 0.5; f.cut = [cx ? f.x0 : f.x1 - nw + 1, cz ? f.z0 : f.z1 - nd + 1, cx ? f.x0 + nw - 1 : f.x1, cz ? f.z0 + nd - 1 : f.z1]; }
    f.fence = new Set();                                    // a ring of cells round the plot
    for (let z = f.z0 - 1; z <= f.z1 + 1; z++) for (let x = f.x0 - 1; x <= f.x1 + 1; x++) {
      if (inFarm(f, x, z)) continue; let near = false;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (inFarm(f, x + dx, z + dz)) near = true;
      if (near && !pathCells.has(key(x, z)) && !laneCells.has(key(x, z))) f.fence.add(key(x, z));       // open where a trail runs through it
    }
    let gate = null, gd = 1e9;                              // and a gate on the side that faces the nearest trail
    for (const c of f.fence) { const [x, z] = c.split(',').map(Number); for (const q of pathCells) { const [a, b] = q.split(',').map(Number), dd = Math.hypot(a - x, b - z); if (dd < gd) { gd = dd; gate = c; } } }
    if (gate) { f.fence.delete(gate); gateCells.add(gate); }
    const n = farms.length, wide = f.x1 - f.x0 >= f.z1 - f.z0; f.n = n; f.crop = CROPS[(n * 5) % CROPS.length]; f.along = frand() < 0.62 ? wide : !wide;
    let gx = (f.x0 + f.x1) >> 1, gz = (f.z0 + f.z1) >> 1; if (!inFarm(f, gx, gz)) gz = f.cut[1] > gz ? f.z0 : f.z1; if ((f.along ? gz : gx) % 2 === 0) { if (f.along) gz += gz < f.z1 ? 1 : -1; else gx += gx < f.x1 ? 1 : -1; }
    f.guard = key(gx, gz); farms.push(f); break;
    }
  });
  stakeZones();      // the houses: on the ground the island has to spare once every old farm is down, with the extra fields beside them
  planExtras({ rand: rng(7373), out, ok: (x, z) => houseOk(x, z) && !inZone(x + 0.5, z + 0.5, 0.9), zones, near: NEAR, grow: GROW, bounds: { x0: X0 + 3, z0: Z0 + 3, x1: X1 - 8, z1: Z1 - 8 } });
  for (const Z of zones) for (const E of Z.extras) {      // fenced like the first, with a gate on the side nearest the house
    E.fenceInfo = fenceOf({ field: E, lane: [], px: Z.px, pz: Z.pz });
    for (let z = E.z0; z <= E.z1; z++) for (let x = E.x0; x <= E.x1; x++) zoneCell.set(key(x, z), Z.n);
    if (E.fenceInfo.gate) zoneCell.set(E.fenceInfo.gate, Z.n);
  }
  // ponds and hills, scattered through the woods clear of everything else (a hill may sit across a trail, which then cuts through it)
  const prand = rng(977), blobs = [];
  const scatter = (count, small, large, off) => {
    const found = [];
    for (let tries = 0; tries < 2600 && found.length < count; tries++) {
      const rx = small + prand() * (large - small), rz = rx * (0.7 + prand() * 0.3), x = X0 + 7 + prand() * (W - 14), z = Z0 + 7 + prand() * (D - 14), r = Math.max(rx, rz);
      if (out(x, z) < NEAR + r || farmAt(x, z, r + 2.2) || inZone(x, z, r + 1.2) ||secretAt(x, z, r + 0.5) || edge(Math.floor(x), Math.floor(z)) < r + 1 || laneCells.has(key(Math.floor(x), Math.floor(z)))) continue;
      if ((off >= 0 && nearTrail(x, z, r + off)) || inTavern(x, z, r + 2.5) || inPlot(x, z, r + 1) || Math.hypot(x - fire.x, z - fire.z) < r + 3.5 || Math.hypot(x - hub[0], z - hub[1]) < r + 3) continue;
      if (mounds.some((m) => Math.hypot(x - m[0], z - m[1]) < r + m[2]) || blobs.some((q) => Math.hypot(x - q.x, z - q.z) < r + Math.max(q.rx, q.rz) + 1.5)) continue;
      const o = { x, z, rx, rz, high: 1.4 + prand() * 1.7 }; found.push(o); blobs.push(o);
    }
    return found;
  };
  const ponds = scatter(10, 2.0, 3.4, 1.3), hills = scatter(24, 2.4, 4.4, -1);
  if (opts.plan) return { land, edge, zones, farms, plots, lots, pathCells, laneCells, gateCells, yards, secrets, mounds, ponds, hills, tavern, hub, fire, out, NEAR, field, hollow, mine, inZone, houseOk, X0, Z0, X1, Z1 };      // for tests and for looking at the layout without drawing it
  const within = (o, x, z, pad = 0) => ((x - o.x) / (o.rx + pad)) ** 2 + ((z - o.z) / (o.rz + pad)) ** 2 < 1;
  const pondAt = (x, z) => !pathCells.has(key(x, z)) && ponds.some((p) => within(p, x + 0.5, z + 0.5));
  const bump = (o, x, z) => Math.round(o.high * (1 - ((x + 0.5 - o.x) / o.rx) ** 2 - ((z + 0.5 - o.z) / o.rz) ** 2));
  // rock: the mounds the caves are cut into
  const rockAt = (x, z) => {
    if (x === hollow.x + 1 && Math.abs(z - hollow.z) <= 1) return 0;
    if (x === hollow.x && Math.abs(z - hollow.z) <= 1) return 3;
    if (x === mine.x && z === mine.z + 1) return 0;
    if (x === mine.x && z === mine.z) return 2;
    let c = Math.max(bump({ x: hollow.x - 1.5, z: hollow.z, rx: 3.6, rz: 3.2, high: 3.4 }, x, z - 0.5), bump({ x: mine.x + 0.5, z: mine.z - 0.2, rx: 2.7, rz: 2.1, high: 2.6 }, x, z));
    for (const f of field) {
      if (x === f.x && z === f.z + 2) return 0;                      // flat ground in front of the mouth
      if (x === f.x && z === f.z + 1) return Math.max(3, Math.round(f.high));
      c = Math.max(c, bump({ x: f.x + 0.5, z: f.z + 0.5, rx: f.rx, rz: f.rz, high: f.high }, x, z));
    }
    return Math.max(0, c);
  };
  // grass: low hills, cut through wherever a trail crosses them
  const hillAt = (x, z) => (pathCells.has(key(x, z)) || inTavern(x, z, 1) || inPlot(x, z) || pondAt(x, z) || laneCells.has(key(x, z)) ? 0 : Math.max(0, ...hills.map((o) => bump(o, x, z))));
  const height = (x, z) => Math.max(rockAt(x, z), hillAt(x, z));
  // the crops: rows in each plot, running along its longer side
  const crops = new Map();
  for (const f of farms) for (let z = f.z0; z <= f.z1; z++) for (let x = f.x0; x <= f.x1; x++) if (inFarm(f, x, z) && !pathCells.has(key(x, z))) crops.set(key(x, z), { n: f.n, crop: f.crop, along: f.along, row: f.along ? z : x, guard: f.guard === key(x, z) });
  const square = (x, z) => Math.hypot(x + 0.5 - hub[0] + 0.4, (z + 0.5 - hub[1] - 0.8) * 1.15) < 4.6 && !inTavern(x, z);
  const kind = (x, z) => {
    if (zoneCell.has(key(x, z))) return 'zone';            // drawn by the house's own views (grass until it is bought)
    if (inTavern(x, z) || inPlot(x, z)) return 'dirt';
    if (square(x, z)) return 'rock_top';
    if (crops.has(key(x, z))) return 'soil' + (crops.get(key(x, z)).crop === 'hay' ? 'hay' : '');
    if (pondAt(x, z) && !rockAt(x, z)) return 'water';
    return pathCells.has(key(x, z)) || gateCells.has(key(x, z)) ? 'dirt' : 'grass';
  };

  // ── the ground: an island of tiles, ragged underneath ──
  const used = new Set(), water = [];
  const level = (x, z) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => land(x + a, z + b) && kind(x + a, z + b) !== 'water');
  for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) {
    if (!land(x, z) || used.has(key(x, z))) continue;
    const k = kind(x, z);
    if (k === 'zone') { used.add(key(x, z)); continue; }
    if (k === 'water') { used.add(key(x, z)); B.add('dirt', x + 0.5, -0.95, z + 0.5, 1, 1, 1, { tint: shade(0.6) }); water.push([x, z]); continue; }      // the bed of a pond
    let w = 1, d = 1; const r = rand();
    const free = (qx, qz) => land(qx, qz) && !used.has(key(qx, qz)) && kind(qx, qz) === k && height(qx, qz) === height(x, z);
    if (r < 0.3 && free(x + 1, z)) w = 2; else if (r < 0.6 && free(x, z + 1)) d = 2;
    for (let dz = 0; dz < d; dz++) for (let dx = 0; dx < w; dx++) used.add(key(x + dx, z + dz));
    const pale = k === 'rock_top' ? [1.25, 1.12, 1.05] : k === 'soilhay' ? SOIL.hay : k === 'soil' ? [0.86, 0.66, 0.6] : (pathCells.has(key(x, z)) || gateCells.has(key(x, z))) && !rockAt(x, z) ? [1.55, 1.42, 1.12] : null, sh = shade();      // trails are of paler, trodden earth, so they show among the trees
    B.add('dirt', x + w / 2, -0.5, z + d / 2, w, 1, d, { gap: 0.02, bevel: 0.045, lid: level(x, z) && (w === 1 || level(x + 1, z)) && (d === 1 || level(x, z + 1)), top: rockAt(x, z) ? 'rock' : k.startsWith('soil') ? 'dirt' : k, tint: pale ? [sh[0] * pale[0], sh[1] * pale[1], sh[2] * pale[2]] : sh });
  }
  const doorway = (x, z, y) => (x === hollow.x && z === hollow.z && y < 2) || (x === mine.x && z === mine.z && y < 1) || field.some((f) => x === f.x && z === f.z + 1 && y < 2);
  const deep = (x, z) => edge(x, z) > 7;
  for (let z = Z0; z < Z1; z += 4) for (let x = X0; x < X1; x += 4) {      // under the middle, where nobody can see: just enough that no light comes through the cracks
    let all = true; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) if (!deep(x + a, z + b)) all = false;
    if (all) B.add('dirt', x + 2, -1.6, z + 2, 4.1, 0.6, 4.1, { plain: true, tint: [0.4, 0.4, 0.4] });
    else for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) if (deep(x + a, z + b)) B.add('dirt', x + a + 0.5, -1.6, z + b + 0.5, 1.1, 0.6, 1.1, { plain: true, tint: [0.4, 0.4, 0.4] });
  }
  for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) {
    if (!land(x, z)) continue;
    const e = edge(x, z);
    const under = (mat, y, lo) => B.add(mat, x + 0.5, y, z + 0.5, 1, 1, 1, { tint: shade(lo), plain: e > 2 });      // only the rim of the underside is ever seen closely
    if (e <= 7 && (e >= 1 || rand() < 0.5)) under('dirt', -1.5, 0.7);
    if (e <= 7 && e >= 2 && rand() < 0.75) under('rock', -2.5, 0.7);
    if (e <= 9 && e >= 4 && rand() < 0.5) under('rock', -3.5, 0.6);
    if (e <= 11 && e >= 6 && rand() < 0.4) under('rock', -4.5, 0.6);
    if (e <= 14 && e >= 9 && rand() < 0.3) under('rock', -5.5, 0.55);
    // the mounds, except where a cave mouth is cut into them; and the hills, which are earth with grass on top
    const stone = rockAt(x, z), top = height(x, z);
    for (let y = 0; y < top; y++) {
      if (doorway(x, z, y)) continue;
      if (y < stone) B.add(rand() < 0.4 ? 'rock_moss' : 'rock', x + 0.5, y + 0.5, z + 0.5, 1, 1, 1, { top: 'rock_top', tint: shade(0.82) });
      else B.add('dirt', x + 0.5, y + 0.5, z + 0.5, 1, 1, 1, { top: 'grass', tint: shade(0.86) });
    }
  }
  // the ponds: still water that catches the light, lily pads, reeds at the rim
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x1f6a96, emissive: 0x0c4a6a, emissiveIntensity: 0.55, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.86 });
  const waterGroup = new THREE.Group(); group.add(waterGroup);
  waterGroup.add(sheetOfWater(water, waterMat));
  for (const [x, z] of water) {
    if (rand() < 0.22) B.add('#5aa84e', x + 0.2 + rand() * 0.6, -0.11, z + 0.2 + rand() * 0.6, 0.34, 0.04, 0.34, { gap: 0, bevel: 0.02 });
    const rim = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !pondAt(x + dx, z + dz));
    if (rim && rand() < 0.5) for (let i = 0; i < 2 + Math.floor(rand() * 3); i++) { const rx = x + 0.15 + rand() * 0.7, rz = z + 0.15 + rand() * 0.7, tall = 0.5 + rand() * 0.6; B.add('#6f9a44', rx, tall / 2 - 0.2, rz, 0.05, tall, 0.05, { gap: 0, bevel: 0.01 }); if (rand() < 0.5) B.add('#8a5c38', rx, tall - 0.14, rz, 0.09, 0.2, 0.09, { gap: 0, bevel: 0.02 }); }
  }

  // ── the tavern ──
  const T = tavern, tx = T.x, tz = T.z;
  for (let x = tx; x < tx + T.w; x++) for (let z = tz; z < tz + T.d; z++) {
    if (x > tx && x < tx + T.w - 1 && z > tz && z < tz + T.d - 1) continue;          // hollow inside
    B.add('rock', x + 0.5, 0.3, z + 0.5, 1, 0.6, 1, { tint: shade(0.8) });
    B.add('plaster', x + 0.5, 1.2, z + 0.5, 1, 1.2, 1, { tint: shade(0.93) });
    B.add('plaster', x + 0.5, 2.4, z + 0.5, 1, 1.2, 1, { tint: shade(0.93) });
  }
  const beam = '#4a3020', o = { gap: 0, bevel: 0.03 };
  for (const [bx, bz] of [[tx, tz], [tx + T.w, tz], [tx, tz + T.d], [tx + T.w, tz + T.d], [tx + 3, tz + T.d], [tx + T.w, tz + 2.5]]) B.add(beam, bx, 1.5, bz, 0.22, 3.0, 0.22, o);
  for (const y of [0.62, 1.82, 3.0]) { B.add(beam, tx + T.w / 2, y, tz + T.d + 0.03, T.w + 0.2, 0.2, 0.16, o); B.add(beam, tx + T.w + 0.03, y, tz + T.d / 2, 0.16, 0.2, T.d + 0.2, o); }
  // a stepped roof with its ridge running east to west, and the gable filled in beneath
  for (let k = 0; k < 5; k++) {
    const depth = T.d + 1.1 - k * 1.25, y = 3.0 + 0.24 + k * 0.48;
    B.add('shingles', tx + T.w / 2, y, tz + T.d / 2, T.w + 0.9, 0.48, depth, { tint: shade(0.9), gap: 0.01 });
  }
  B.add('rock', tx + 4.6, 4.3, tz + 1.5, 0.9, 2.6, 0.9, { tint: shade(0.8) });           // chimney
  B.add(beam, tx + 3.9, 2.55, tz + T.d + 0.45, 0.1, 0.1, 0.9, o);                          // the arm the sign hangs from

  // ── cave mouths, the boarded door, plots, fences ──
  const wood = '#8a5c38', wood2 = '#6f4830', hx = hollow.x, hz = hollow.z, mx = mine.x, mz = mine.z;
  B.add(wood2, hx + 1.04, 1.0, hz - 0.08, 0.2, 2.0, 0.2, o); B.add(wood2, hx + 1.04, 1.0, hz + 1.08, 0.2, 2.0, 0.2, o); B.add(wood2, hx + 1.04, 2.08, hz + 0.5, 0.24, 0.22, 1.5, o);
  B.add('#05040a', hx + 0.45, 1.0, hz + 0.5, 0.9, 2.0, 1.0, { gap: 0, bevel: 0 });                   // the dark inside
  for (const y of [0.25, 0.55, 0.82]) B.add(wood, mx + 0.5, y, mz + 1.04 + y * 0.02, 1.1, 0.16, 0.08, o);
  B.add('#05040a', mx + 0.5, 0.5, mz + 0.6, 1.0, 1.0, 0.9, { gap: 0, bevel: 0 });
  for (const f of field) {                                                   // a dark doorway with a timber frame for each
    B.add('#05040a', f.x + 0.5, 1.0, f.z + 1.45, 1.0, 2.0, 0.9, { gap: 0, bevel: 0 });
    B.add(wood2, f.x - 0.06, 1.0, f.z + 2.04, 0.2, 2.0, 0.2, o); B.add(wood2, f.x + 1.06, 1.0, f.z + 2.04, 0.2, 2.0, 0.2, o); B.add(wood2, f.x + 0.5, 2.08, f.z + 2.04, 1.5, 0.22, 0.24, o);
  }
  const spinner = field[2];
  for (let i = 0; i < 5; i++) B.add('#e8e6f2', spinner.x + 0.5 + (i - 2) * 0.22, 1.0 + (i % 2) * 0.3, spinner.z + 2.06, 0.04, 1.9, 0.02, { gap: 0, bevel: 0 });       // webs across the mouth of Spinner's Deep
  const signpost = (x, z) => { B.add(wood2, x, 0.5, z, 0.12, 1.0, 0.12, o); B.add('planks', x, 0.95, z + 0.02, 0.9, 0.5, 0.08, { gap: 0, bevel: 0.02 }); };
  signpost(hx + 2.3, hz + 2.0); signpost(mx - 0.8, mz + 1.6); signpost(roadOut[roadOut.length - 1][0] + 1.3, Z1 - 2.2);
  for (const f of field) signpost(f.x + 1.7, f.z + 2.6);
  // notice board by the door, logs round the fire, lamp posts where trails part
  B.add(wood2, tx + 4.1, 0.6, tz + 5.55, 0.12, 1.2, 0.12, o); B.add(wood2, tx + 5.3, 0.6, tz + 5.55, 0.12, 1.2, 0.12, o); B.add('planks', tx + 4.7, 0.95, tz + 5.57, 1.3, 0.8, 0.08, { gap: 0, bevel: 0.02 });
  B.add('#f1e8cf', tx + 4.45, 1.02, tz + 5.63, 0.3, 0.38, 0.02, o); B.add('#e8dcba', tx + 4.95, 0.9, tz + 5.63, 0.28, 0.34, 0.02, o);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; B.add('rock', fire.x + Math.cos(a) * 0.5, 0.1, fire.z + Math.sin(a) * 0.5, 0.26, 0.2, 0.26, { bevel: 0.04, tint: shade(0.8) }); }
  B.add('bark', fire.x - 1.3, 0.2, fire.z + 0.3, 0.4, 0.4, 1.3, { bevel: 0.08 }); B.add('bark', fire.x + 0.5, 0.2, fire.z + 1.4, 1.3, 0.4, 0.4, { bevel: 0.08 }); B.add('bark', fire.x + 1.4, 0.2, fire.z - 0.4, 0.4, 0.4, 1.2, { bevel: 0.08 });
  const posts = [[hub[0] + 1.2, hub[1] - 0.9], ...Object.values(ways).flatMap((w) => [w[Math.floor(w.length * 0.2)], w[Math.floor(w.length * 0.45)], w[Math.floor(w.length * 0.75)]]).map(([px0, pz0]) => [px0 + 0.9, pz0 + 0.7])];      // a lamp post by the door, and three along each trail
  for (const [lx, lz] of posts) { B.add(wood2, lx, 1.2, lz, 0.14, 2.4, 0.14, o); B.add(wood2, lx + 0.25, 2.3, lz, 0.6, 0.1, 0.1, o); B.add('#ffd27a', lx + 0.5, 2.05, lz, 0.26, 0.34, 0.26, { gap: 0, bevel: 0.04 }); }
  B.add('#ffd27a', tx + 1.72, 1.72, tz + 5.62, 0.22, 0.3, 0.22, { gap: 0, bevel: 0.04 });
  // the pot by the tavern door, where everything the adventurers bring home ends up
  const pot = { x: tx + 0.7, z: tz + T.d + 1.4 };
  B.add('#2c2733', pot.x, 0.42, pot.z, 0.96, 0.6, 0.96, { bevel: 0.14 }); B.add('#3a3340', pot.x, 0.76, pot.z, 1.08, 0.12, 1.08, { bevel: 0.04 });
  for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [0, 0.34]]) B.add('#2c2733', pot.x + dx, 0.07, pot.z + dz, 0.16, 0.14, 0.16, { gap: 0, bevel: 0.03 });
  // small lanterns on stones along every trail, so each one shows as a winding string of lights
  const lanterns = [];
  for (const w of [...Object.values(ways), ...yards.map((y) => y.way.slice(-5))]) for (let i = 2; i < w.length - 1; i += 2) { const [px0, pz0] = w[i], side = i % 4 ? 0.8 : -0.8, lx = px0 + side, lz = pz0 + side * 0.6; if (pathCells.has(key(Math.floor(lx), Math.floor(lz)))) continue; B.add('rock', lx, 0.14, lz, 0.3, 0.28, 0.3, { bevel: 0.05, tint: shade(0.8) }); B.add('#ffd27a', lx, 0.37, lz, 0.16, 0.18, 0.16, { gap: 0, bevel: 0.03 }); lanterns.push([lx, lz]); }

  // ── the woods: broad trees and dark pines everywhere but the trails, the clearing and the water ──
  const walls = (P, x, z, w, d, high, mat, tint) => { for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) { if (i > 0 && i < w - 1 && k > 0 && k < d - 1) continue; for (let y = 0; y < high; y++) P.add(mat, x + i + 0.5, y + 0.5, z + k + 0.5, 1, 1, 1, { tint: tint || shade(0.86) }); } };
  const roof = (P, x, z, w, d, y, tint, mat = 'shingles') => { for (let k = 0; k < 3; k++) P.add(mat, x + w / 2, y + 0.22 + k * 0.42, z + d / 2, w + 0.7, 0.42, d + 0.8 - k * 1.1, { tint, gap: 0.01 }); };
  // houses, farms and everything growing in the fields
  const bake = (...a) => B.glow(...a);
  lots.forEach((p, i) => cottage(B, rand, p.x, p.z, i, bake));
  { let spot = [hub[0] + 3.4, hub[1] + 3.6]; for (const s of [[3.4, 3.6], [-3.2, -1.2], [2.6, 4.2], [0.4, 4.6], [-1.4, 4.4]]) if (!pathCells.has(key(Math.floor(hub[0] + s[0]), Math.floor(hub[1] + s[1]))) && Math.hypot(hub[0] + s[0] - fire.x, hub[1] + s[1] - fire.z) > 2.6) { spot = [hub[0] + s[0], hub[1] + s[1]]; break; } well(B, ...spot); }
  const yard = Object.fromEntries(yards.map((y) => [y.id, y]));
  windmill(B, rand, yard.mill.x, yard.mill.z, bake); barn(B, rand, yard.barn.x, yard.barn.z, bake); hives(B, rand, yard.hives.x, yard.hives.z, bake);
  for (const [k, f] of crops) { const [x, z] = k.split(',').map(Number); if (f.guard && (f.crop === 'cabbage' || f.crop === 'pumpkin' || f.crop === 'hay')) scarecrow(B, x + 0.5, z + 0.5); else plant(B, rand, f.crop, x, z, f.row, f.along); }
  // a fence of posts and rails round every plot, open at its gate and wherever a trail runs through
  for (const f of farms) {
    const has = (x, z) => f.fence.has(key(x, z));
    for (const c of f.fence) {
      const [x, z] = c.split(',').map(Number), nx = has(x - 1, z) + has(x + 1, z), nz = has(x, z - 1) + has(x, z + 1), end = nx + nz < 2, bend = nx && nz;
      if (end || bend || (x + z) % 3 === 0) { const pale = shade(0.9).map((v) => v * 1.35); B.add(wood, x + 0.5, end ? 0.62 : 0.55, z + 0.5, 0.2, end ? 1.24 : 1.1, 0.2, { gap: 0, bevel: 0.03, tint: pale }); B.add(wood, x + 0.5, end ? 1.28 : 1.14, z + 0.5, 0.28, 0.08, 0.28, { gap: 0, bevel: 0.02, tint: pale }); }
      if (!has(x - 1, z) && has(x + 1, z)) { let n = 1; while (has(x + n, z)) n++; for (const y of [0.45, 0.82]) B.add(wood, x + n / 2, y, z + 0.5, n, 0.13, 0.13, { gap: 0, bevel: 0.03, tint: [1.3, 1.3, 1.3] }); }
      if (!has(x, z - 1) && has(x, z + 1)) { let n = 1; while (has(x, z + n)) n++; for (const y of [0.45, 0.82]) B.add(wood, x + 0.5, y, z + n / 2, 0.13, 0.13, n, { gap: 0, bevel: 0.03, tint: [1.3, 1.3, 1.3] }); }
    }
  }
  // hedgerows: low hedges a little way off some of the fences, with gaps in them. They keep out of the trails, yards and ponds.
  const hedged = new Set();
  const hedgeOk = (x, z) => land(x, z) && edge(x, z) >= 1 && !height(x, z) && !farmAt(x, z, 2) && !pathCells.has(key(x, z)) && !laneCells.has(key(x, z)) && !nearTrail(x + 0.5, z + 0.5, 2.0) && !yardAt(x + 0.5, z + 0.5, 0.8) && !inPlot(x + 0.5, z + 0.5, 1.2) && !inTavern(x + 0.5, z + 0.5, 1.5) && !secretAt(x + 0.5, z + 0.5, 0.8) && !mound(x + 0.5, z + 0.5, 1) && !ponds.some((q) => within(q, x + 0.5, z + 0.5, 1)) && Math.hypot(x + 0.5 - fire.x, z + 0.5 - fire.z) > 3 && out(x + 0.5, z + 0.5) > 9 && !inZone(x + 0.5, z + 0.5, 1.5);
  for (const f of farms) {
    if ((f.x1 - f.x0 + 1) * (f.z1 - f.z0 + 1) < 50 || frand() < 0.12) continue;
    const side = Math.floor(frand() * 4), off = 3 + (frand() < 0.3 ? 1 : 0), horiz = side < 2, lo = (horiz ? f.x0 : f.z0) - 1 + Math.floor(frand() * 3), hi = (horiz ? f.x1 : f.z1) + 1 - Math.floor(frand() * 3);
    let gap = 0;
    for (let t = lo; t <= hi; t++) {
      if (gap > 0) { gap--; continue; } if (frand() < 0.07) { gap = 1 + Math.floor(frand() * 2); continue; }
      const x = horiz ? t : side === 2 ? f.x0 - off : f.x1 + off, z = horiz ? (side === 0 ? f.z0 - off : f.z1 + off) : t;
      if (!hedgeOk(x, z)) continue;
      hedged.add(key(x, z)); B.add('leaves', x + 0.5, 0.3, z + 0.5, 1.02, 0.6 + frand() * 0.16, 1.02, { bevel: 0.12, tint: shade(0.75) });
    }
  }

  // the woods proper
  const groundAt = (x, z) => height(Math.floor(x), Math.floor(z));
  // Trees and bushes in a house's zone, and some of those round the edge of the town, go when the house is bought: each is drawn into the heap of the first house
  // that takes it away (fades[n]; heap 0 is never used), and that heap is hidden when the house stands. Which trees go is fixed by where they are, so what
  // is drawn does not change with the number of houses.
  const fades = Array.from({ length: HOUSE_COUNT + 1 }, () => { const P = new Bricks(rand); P.glows = B.glows; P.near = B.near; P.far = B.far; return P; });
  const hash = (x, z) => { const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return h - Math.floor(h); };
  const fadeFor = (x, z) => {
    let n = HOUSE_COUNT + 1; const Z = zoneOf(x, z, 1.1); if (Z) n = Z.n + 1;
    const o = out(x, z); if (o > NEAR && hash(x, z) > 0.07 && !(copse(x, z) > 2.2 && hash(x, z) > 0.4)) n = Math.min(n, Math.max(1, Math.ceil((o - NEAR) / 2.4)));      // every house pushes the edge of the woods out, felling what is inside it but a few single trees and a copse here and there
    return n <= HOUSE_COUNT ? fades[n] : B;
  };
  const tree = (x, z, s, P = B) => {
    const lean = shade(0.8), y = groundAt(x, z);
    P.add('bark', x, y + 0.6 * s, z, 0.36 * s, 1.2 * s, 0.36 * s, { bevel: 0.06 });
    P.add('leaves', x, y + 1.55 * s, z, 1.9 * s, 0.9 * s, 1.9 * s, { bevel: 0.14, tint: lean });
    P.add('leaves', x + 0.1 * s, y + 2.3 * s, z - 0.05 * s, 1.4 * s, 0.8 * s, 1.4 * s, { bevel: 0.14, tint: lean });
    P.add('leaves', x, y + 2.95 * s, z, 0.8 * s, 0.6 * s, 0.8 * s, { bevel: 0.12, tint: lean });
  };
  const pine = (x, z, s, P = B) => {
    const k = 0.5 + rand() * 0.14, dark = [k * 0.72, k, k * 0.95], y = groundAt(x, z);
    P.add('bark', x, y + 0.5 * s, z, 0.28 * s, 1.0 * s, 0.28 * s, { bevel: 0.05 });
    for (let i = 0; i < 4; i++) P.add('leaves', x, y + (1.1 + i * 0.62) * s, z, (1.5 - i * 0.34) * s, 0.66 * s, (1.5 - i * 0.34) * s, { bevel: 0.12, tint: dark });
  };
  const nearHedge = (x, z) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (hedged.has(key(Math.floor(x) + dx, Math.floor(z) + dz)) && Math.hypot(Math.floor(x) + dx + 0.5 - x, Math.floor(z) + dz + 0.5 - z) < 1.35) return true; return false; };
  const copse = (x, z) => Math.sin(x * 0.21 + 1) + Math.sin(z * 0.27 + 2) + Math.sin((x + z) * 0.13) + Math.sin((x - z) * 0.17 + 4);      // thick here, open there, so the woods come in copses
  const roomFor = (x, z, r) => land(Math.floor(x), Math.floor(z)) && edge(Math.floor(x), Math.floor(z)) >= 1 && !nearTrail(x, z, r) && !inTavern(x, z, 1.4) && !inPlot(x, z, 0.6) && !yardAt(x, z, 0.4) && !secretAt(x, z, 0.9) && !laneCells.has(key(Math.floor(x), Math.floor(z))) && !farmAt(x, z, 2.2) && !nearHedge(x, z) && !rockAt(Math.floor(x), Math.floor(z))
    && !ponds.some((p) => within(p, x, z, 0.5)) && Math.hypot(x - fire.x, z - fire.z) > 3.4 && Math.hypot(x - hub[0], z - hub[1]) > 2.6
    && !field.some((f) => Math.abs(x - f.x - 0.5) < 6.2 && z > f.z + 1 && z < f.z + 11) && !(Math.abs(z - hollow.z - 0.5) < 6.2 && x > hollow.x && x < hollow.x + 11);      // room in front of each mouth for its flowers and defences
  const trunks = [];
  for (let tries = 0; tries < 26000 && trunks.length < 620; tries++) {
    const x = X0 + 1.5 + rand() * (W - 3), z = Z0 + 1.5 + rand() * (D - 3), s = 0.7 + rand() * 0.6;
    if (!roomFor(x, z, 2.1) || trunks.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.55)) continue;
    if (out(x, z) < NEAR && rand() < 0.8) continue;              // only a few among the houses
    if (rand() > Math.min(1, Math.max(0.07, 0.5 + copse(x, z) * 0.2 + (edge(Math.floor(x), Math.floor(z)) < 9 ? 0.08 : 0)))) continue;
    trunks.push([x, z]); const P = fadeFor(x, z); if (rand() < 0.38) pine(x, z, s, P); else tree(x, z, s, P);
  }
  for (let tries = 0, made = 0; tries < 5000 && made < 150; tries++) {                   // bushes, thickest along the trails
    const x = X0 + 1.5 + rand() * (W - 3), z = Z0 + 1.5 + rand() * (D - 3);
    if (!roomFor(x, z, 0.8) || !nearTrail(x, z, 2.2) || trunks.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.1)) continue;
    fadeFor(x, z).add('leaves', x, groundAt(x, z) + 0.3, z, 0.8, 0.6, 0.8, { bevel: 0.14, tint: shade(0.8) }); made++;
  }
  // gardens round the houses, and tools left lying about. Goats walk wherever it is open.
  const clearOf = (x, z, pad) => land(Math.floor(x), Math.floor(z)) && !inTavern(x, z, pad) && !ponds.some((p) => within(p, x, z, 0.4)) && !trunks.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.5 + pad) && Math.hypot(x - fire.x, z - fire.z) > 1.3 + pad;
  const inHouse = (x, z, pad) => lots.some((p) => x > p.x - pad && x < p.x + 3 + pad && z > p.z - pad && z < p.z + 2 + pad), onPlot = (x, z, pad) => plots.some((p) => x > p.x - pad && x < p.x + 3 + pad && z > p.z - pad && z < p.z + 3 + pad);
  const grand = rng(4242);
  lots.forEach((p, i) => garden(B, grand, p.x, p.z, i, (x, z) => clearOf(x, z, 0.1) && !onPlot(x, z, 0.1) && !pathCells.has(key(Math.floor(x), Math.floor(z))) && !lots.some((q) => q !== p && x > q.x - 0.2 && x < q.x + 3.2 && z > q.z - 0.2 && z < q.z + 2.2)));
  tools(B, grand, [['fork', yard.barn.x + 2.3, yard.barn.z + 1.2], ['bucket', yard.barn.x - 0.4, yard.barn.z + 2.6], ['spade', yard.mill.x - 2.0, yard.mill.z + 0.9], ['bucket', hub[0] - 1.9, hub[1] + 0.9]]);
  let houses = 0;                  // how many residents' houses stand (setHouses)
  const houseBuilt = (x, z) => zones.some((Z) => Z.n < houses && (x > Z.px - 0.3 && x < Z.px + 3.3 && z > Z.pz - 0.3 && z < Z.pz + 3.3 || [Z.field, ...Z.extras].some((F) => x > F.x0 - 1 && x < F.x1 + 2 && z > F.z0 - 1 && z < F.z1 + 2)));
  const openTo = (x, z) => clearOf(x, z, 0.35) && !houseBuilt(x, z) && !inHouse(x, z, 1.15) && !onPlot(x, z, 0.4) && out(x, z) < NEAR + 1 && !farmAt(x, z, 1) && Math.hypot(x - pot.x, z - pot.z) > 0.9;
  const TEAL = '#2dffc8', VIOLET = '#9a5cff', PINK = '#ff4fa3', CYAN = '#49c8ff';
  const glow = { '#ffd27a': { emissive: new THREE.Color(0xffb050), emissiveIntensity: 3.0 } };
  for (const c of [TEAL, VIOLET, PINK, CYAN]) glow[c] = { emissive: new THREE.Color(c), emissiveIntensity: 1.1 };
  const mushroom = (x, z, c, s) => {
    const y = groundAt(x, z);
    B.add('#d9d0c2', x, y + px(3) * s, z, px(2), px(6) * s, px(2), { gap: 0, bevel: 0.01 });
    B.add(c, x, y + px(7.5) * s, z, px(8) * s, px(3) * s, px(8) * s, { gap: 0, bevel: 0.03 }); B.add(c, x, y + px(10) * s, z, px(4) * s, px(2) * s, px(4) * s, { gap: 0, bevel: 0.02 });
  };
  for (const [dx, dz, c, s] of [[1.7, -0.8, TEAL, 1], [2.1, -0.4, VIOLET, 0.7], [1.8, 1.8, VIOLET, 1.1], [2.4, 1.4, TEAL, 0.6], [3.1, -0.9, TEAL, 0.5]]) mushroom(hx + dx, hz + dz, c, s);
  // patches of glowing mushrooms beside the trails, each one a small coloured lamp
  const patches = [];
  for (let tries = 0; tries < 6000 && patches.length < 48; tries++) {
    const x = X0 + 2 + rand() * (W - 4), z = Z0 + 2 + rand() * (D - 4);
    if (!roomFor(x, z, 0.9) || !nearTrail(x, z, 2.0) || inZone(x, z, 1.2) || patches.some((q) => Math.hypot(q[0] - x, q[1] - z) < 5)) continue;
    if (out(x, z) < NEAR && rand() < 0.75) continue;                       // the houses have light enough of their own
    patches.push([x, z, [TEAL, VIOLET, PINK, CYAN][patches.length % 4]]);
  }
  const sporefall = field[3], gallery = field[1];
  for (const [dx, dz, s] of [[-1.2, 0.4, 1.6], [0.6, -0.6, 2.2], [1.4, 0.8, 1.3]]) { const x = sporefall.x + 0.5 + dx, z = sporefall.z + 0.5 + dz; B.add(PINK, x, rockAt(Math.floor(x), Math.floor(z)) + 0.5 * s, z, 0.5 * s, 0.3 * s, 0.5 * s, { gap: 0, bevel: 0.05 }); }      // Sporefall wears its mushrooms on top
  for (const [dx, dz, hgt] of [[0.2, 0.2, 1.2], [1.0, 0.9, 0.8]]) B.add(VIOLET, gallery.x + dx, 4 + hgt / 2, gallery.z + dz, 0.22, hgt, 0.22, { gap: 0, bevel: 0.07 });
  for (const [x, z, c] of patches) for (let i = 0; i < 4; i++) mushroom(x + (rand() - 0.5) * 1.2, z + (rand() - 0.5) * 1.2, c, 0.7 + rand() * 1.1);
  // crystals growing out of the rock above the cave, and beside the boarded mine
  for (const [x, y, z, c, hgt] of [[hx - 1.8, 3, hz - 0.4, CYAN, 1.3], [hx - 1.2, 3, hz + 0.4, CYAN, 0.9], [hx - 2.4, 3, hz + 0.6, VIOLET, 1.0], [hx - 0.6, 2, hz - 1.6, CYAN, 0.7], [mx + 0.2, 2, mz - 0.6, PINK, 1.0], [mx + 1.0, 2, mz - 0.1, PINK, 0.7]]) B.add(c, x, y + hgt / 2, z, 0.22, hgt, 0.22, { gap: 0, bevel: 0.07 });
  // ── fittings drawn as sprites ──
  const fittings = [];
  const fitting = (id, x, y, z, turnY, glowAmount = 2.4) => { const s = new PixelSprite(id, { glow: glowAmount }); s.group.position.set(x, y, z); s.group.rotation.y = turnY; s.mesh.castShadow = false; group.add(s.group); fittings.push(s); return s; };
  fitting('door', tx + 2.5, 0, tz + T.d + 0.06, 0, 0);
  fitting('window', tx + 0.9, 1.0, tz + T.d + 0.06, 0); fitting('window', tx + 4.5, 1.0, tz + T.d + 0.06, 0);
  fitting('window', tx + T.w + 0.06, 1.0, tz + 1.2, Math.PI / 2); fitting('window', tx + T.w + 0.06, 1.0, tz + 3.7, Math.PI / 2);
  fitting('sign', tx + 3.9, 2.5, tz + T.d + 0.8, YAW, 0.6);
  const flame = fitting('fire', fire.x, 0.12, fire.z, YAW, 3.2);

  // ── light: a low sun, a cool sky, and small warm and cold lamps ──
  const sun = new THREE.DirectionalLight(0xffb27a, 3.0);
  const MX = X0 + W / 2, MZ = Z0 + D / 2; sun.position.set(MX - 24, 33, MZ + 34.5); sun.target.position.set(MX, 0, MZ);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.05;
  sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;      // nothing that casts a shadow here moves: draw the shadows once
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 62, bottom: -62, near: 1, far: 170 });
  group.add(sun, sun.target, new THREE.HemisphereLight(0x9aa6ff, 0x4a3668, 1.5));
  // Only the fire is a live light (it flickers). Every other lamp is stored in the bricks.
  const lamp = (hex, x, y, z, power, reach) => B.glow(hex, x, y, z, power, reach);
  const live = (hex, x, y, z, power, reach) => { const l = new THREE.PointLight(hex, power, reach, 1.6); l.position.set(x, y, z); group.add(l); return l; };
  lamp(0xffb060, tx + 2.7, 1.3, tz + T.d + 1.0, 11, 8); lamp(0xffb060, tx + T.w + 1.0, 1.3, tz + 2.5, 9, 8);
  lamp(0xffc070, posts[0][0] + 0.5, 2.0, posts[0][1] + 0.3, 7, 8);
  lamp(0x2dffc8, hx + 1.6, 0.9, hz + 0.5, 14, 9);
  const fireLight = live(0xff9a40, fire.x, 0.9, fire.z, 14, 10);
  // the mushroom patches, crystals, lamp posts and ponds light the ground around them
  const haloTex = softTex('fx/halo.png');
  const halos = [], halo = (hex, x, y, z, size, strength = 0.055) => { const c = new THREE.Color(hex); halos.push([x, y, z, size, c.r * strength, c.g * strength, c.b * strength]); };      // gathered up and drawn all at once
  for (const [x, z, c] of patches) halo(c, x, 0.6, z, 3.2);
  for (const [x, z, c] of patches) lamp(c, x, 0.7, z, 7, 6.5);
  for (const [lx, lz] of posts.slice(1)) { halo(0xffb060, lx + 0.5, 2.0, lz, 3.4, 0.07); lamp(0xffc070, lx + 0.5, 2.0, lz + 0.3, 6, 7); }
  for (const [lx, lz] of lanterns) { halo(0xffb060, lx, 0.5, lz, 2.2, 0.09); lamp(0xffb060, lx, 0.55, lz, 2.4, 4); }
  for (const p of ponds) halo(0x49c8ff, p.x, 0.3, p.z, 5.5, 0.05);
  for (const p of ponds) lamp(0x49c8ff, p.x, 0.8, p.z, 7, 7);
  lamp(0x49c8ff, hx - 1.6, 4.4, hz, 9, 8); halo(0x49c8ff, hx - 1.6, 4.0, hz, 4); halo(0x2dffc8, hx + 1.6, 1.0, hz + 0.5, 4.5); halo(0xffb060, tx + 3, 1.4, tz + T.d + 0.8, 6); halo(0xff9a40, fire.x, 0.8, fire.z, 4);
  // broad washes of colour from beyond the edges, as the dungeons have
  lamp(0x7a5cff, X0 - 4, 11, MZ, 190, 76); lamp(0xff4f9a, X1 + 4, 11, MZ - 4, 180, 76); lamp(0x22e0c8, X0 + W * 0.25, 10, Z1 + 6, 150, 64); lamp(0x49a8ff, X0 + W * 0.76, 10, Z1 + 6, 140, 64);
  for (const s of secrets) lamp({ orchard: 0xffb060, shrine: 0x3af0e0, cove: 0xffb060, circle: 0x7ce8ff, meadow: 0xff9ac0 }[s.id], s.x, 1.6, s.z + 0.5, 11, 8);
  for (const f of field) { lamp(f.glow, f.x + 0.5, 0.9, f.z + 2.5, 11, 7); halo(f.glow, f.x + 0.5, 1.0, f.z + 2.4, 3.6); }
  B.build(group, glow);
  const fadeGroups = fades.map((P, n) => { if (!n) return null; const g = new THREE.Group(); P.build(g, glow); group.add(g); return g; });
  const mill = new THREE.Group(), M = new Bricks(rand); M.glows = B.glows; M.near = B.near; M.far = B.far; sails(M); M.build(mill, glow); mill.position.set(yard.mill.x, SAILS.y, yard.mill.z + SAILS.dz); for (const m of mill.children) m.castShadow = false; group.add(mill);
  // ── the plots: staked out and empty, or with their building standing ──
  const FORGE = '#ff9a40', GLASS = '#9fe8d8', flat = { gap: 0, bevel: 0.02 };
  const PELLET = '#ffc040'; glow[PELLET] = { emissive: new THREE.Color(0xffa020), emissiveIntensity: 1.6 };
  glow[FORGE] = { emissive: new THREE.Color(0xff7a20), emissiveIntensity: 2.6 }; glow[GLASS] = { emissive: new THREE.Color(0x2dffc8), emissiveIntensity: 0.5 };
  // every shop its own roof colour, and some turned to face another way (quarter turns: 1 faces east instead of south)
  const ROOFS = { smith: [0.22, 0.24, 0.32], armourer: [0.2, 0.46, 0.3], library: [0.2, 0.28, 0.62], hunter: [1, 0.82, 0.74], pets: [0.62, 0.42, 0.3] };      // the first three painted plaster, the hunter's red tiles
  const TURN = { armourer: 1, library: 1, herbs: 1, trader: 1 };
  const turned = (P, cx, cz, q) => { if (!q) return P; const T = Object.create(P);       // the same bricks, laid a quarter turn round the plot's middle
    T.add = (m, x, y, z, w, h, d, opts) => P.add(m, cx + (z - cz), y, cz - (x - cx), d, h, w, opts); return T; };
  const MODELS = {
    // a stone forge with a glowing mouth, a chimney, an anvil outside
    smith(P, x, z) { walls(P, x, z, 3, 2, 2, 'rock'); roof(P, x, z, 3, 2, 2, ROOFS.smith, 'plaster'); P.add('rock', x + 2.5, 3.4, z + 0.6, 0.7, 1.6, 0.7, { tint: shade(0.7) });
      P.add(FORGE, x + 1.0, 0.7, z + 2.03, 0.9, 0.8, 0.08, flat); P.add('#2a2a34', x + 2.3, 0.22, z + 2.6, 0.5, 0.44, 0.4, o); P.add('#3a3a46', x + 2.3, 0.52, z + 2.6, 0.9, 0.18, 0.36, o); },
    // plaster and timber, a shield on the wall, a suit of armour on a stand
    armourer(P, x, z) { walls(P, x, z, 3, 2, 2, 'plaster', [0.93, 0.93, 0.93]); roof(P, x, z, 3, 2, 2, ROOFS.armourer, 'plaster');
      for (const cx of [x, x + 3]) P.add(beam, cx, 1.0, z + 2, 0.2, 2.0, 0.2, o); P.add('#3f6fb0', x + 0.9, 1.2, z + 2.06, 0.6, 0.7, 0.08, flat); P.add('#ffd27a', x + 0.9, 1.2, z + 2.11, 0.2, 0.24, 0.04, flat);
      P.add(wood2, x + 2.3, 0.5, z + 2.6, 0.1, 1.0, 0.1, o); P.add('#9c9aa6', x + 2.3, 0.85, z + 2.6, 0.5, 0.55, 0.3, flat); P.add('#d6d4dc', x + 2.3, 1.28, z + 2.6, 0.3, 0.3, 0.3, flat); },
    // an open stall: striped awning, a counter, crates and wares
    trader(P, x, z) { for (const [cx, cz] of [[x + 0.2, z + 0.4], [x + 2.8, z + 0.4], [x + 0.2, z + 2.2], [x + 2.8, z + 2.2]]) P.add(wood2, cx, 1.1, cz, 0.14, 2.2, 0.14, o);
      for (let i = 0; i < 6; i++) P.add(i % 2 ? '#f6efd8' : '#c8402f', x + 0.25 + i * 0.5, 2.25 - i * 0 , z + 1.3, 0.5, 0.12, 2.4, flat);
      P.add('planks', x + 1.5, 0.45, z + 2.0, 2.6, 0.9, 0.6, { bevel: 0.04 }); for (const [dx, c] of [[0.5, '#ff4fa3'], [1.1, '#49c8ff'], [1.7, '#ffd27a'], [2.3, '#9a5cff']]) P.add(c, x + dx, 1.0, z + 2.0, 0.26, 0.2, 0.26, flat);
      P.add('planks', x + 0.6, 0.3, z + 0.8, 0.7, 0.6, 0.7, { bevel: 0.06 }); P.add('planks', x + 2.2, 0.35, z + 0.9, 0.8, 0.7, 0.8, { bevel: 0.06 }); },
    // tall and narrow, two storeys of lit windows under a blue roof
    library(P, x, z) { walls(P, x + 0.5, z, 2, 2, 4, 'plaster', [0.9, 0.92, 1.0]); roof(P, x + 0.5, z, 2, 2, 4, ROOFS.library, 'plaster');
      for (const y of [1.2, 3.0]) for (const dx of [1.0, 2.0]) P.add('#ffd27a', x + dx, y, z + 2.04, 0.4, 0.6, 0.06, flat); P.add(beam, x + 1.5, 2.05, z + 2.03, 2.1, 0.16, 0.1, o); P.add(wood2, x + 1.5, 0.5, z + 2.05, 0.5, 1.0, 0.06, o); },
    // a glasshouse on a low wall, pots of green, glowing caps
    herbs(P, x, z) { walls(P, x, z, 3, 2, 1, 'rock'); for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) P.add(GLASS, x + i + 0.5, 1.5, z + k + 0.5, 0.94, 0.96, 0.94, flat);
      P.add(GLASS, x + 1.5, 2.2, z + 1, 2.2, 0.5, 1.3, flat); for (const [dx, c] of [[0.5, TEAL], [1.5, '#5aa84e'], [2.5, VIOLET]]) { P.add('#8a5c38', x + dx, 0.15, z + 2.6, 0.34, 0.3, 0.34, flat); P.add(c, x + dx, 0.45, z + 2.6, 0.3, 0.3, 0.3, flat); } },
    // a log hut under a green roof: antlers over the door, a net on the wall, a barrel of glowing pellets (the cages are added by setCaught)
    hunter(P, x, z) { const cord = '#d8c898', horn = '#eadfc0'; walls(P, x, z, 3, 2, 2, 'plaster', [1, 0.9, 0.76]); roof(P, x, z, 3, 2, 2, ROOFS.hunter);
      for (const cx of [x, x + 1.5, x + 3]) P.add(beam, cx, 1.0, z + 2.03, 0.16, 2.0, 0.16, o); P.add(beam, x + 1.5, 1.95, z + 2.03, 3.1, 0.14, 0.14, o); P.add(beam, x + 1.5, 0.08, z + 2.03, 3.1, 0.14, 0.14, o);
      P.add(wood2, x + 0.8, 0.55, z + 2.05, 0.62, 1.1, 0.06, o); P.add('#ffd27a', x + 0.8, 0.8, z + 2.1, 0.12, 0.12, 0.04, flat);
      P.add('#ffd27a', x + 2.3, 1.15, z + 2.04, 0.42, 0.42, 0.06, flat); for (const [dx, dy, w, h] of [[0, 0, 0.46, 0.05], [0, 0, 0.05, 0.46]]) P.add(beam, x + 2.3, 1.15 + dy, z + 2.08, w, h, 0.05, o);
      P.add('planks', x + 0.8, 1.5, z + 2.06, 0.46, 0.14, 0.08, { bevel: 0.02 });
      for (const s of [-1, 1]) { P.add(horn, x + 0.8 + s * 0.24, 1.72, z + 2.08, 0.07, 0.38, 0.07, flat); P.add(horn, x + 0.8 + s * 0.34, 1.98, z + 2.08, 0.07, 0.3, 0.07, flat); P.add(horn, x + 0.8 + s * 0.2, 2.0, z + 2.08, 0.18, 0.06, 0.06, flat); P.add(horn, x + 0.8 + s * 0.42, 2.14, z + 2.08, 0.06, 0.2, 0.06, flat); }
      for (let k = 0; k < 6; k++) P.add(cord, x + 1.55 + k * 0.14, 0.95, z + 2.04, 0.03, 0.9, 0.03, flat); for (let j = 0; j < 5; j++) P.add(cord, x + 1.97, 0.58 + j * 0.2, z + 2.04, 0.85, 0.03, 0.03, flat);
      P.add(wood2, x + 1.5, 1.45, z + 2.05, 0.04, 0.04, 0.1, flat);
      // the barrel, on the left, heaped with pellets
      P.add('planks', x - 0.5, 0.36, z + 1.1, 0.72, 0.72, 0.72, { bevel: 0.07 }); for (const y of [0.16, 0.58]) P.add('#3a3a46', x - 0.5, y, z + 1.1, 0.76, 0.06, 0.76, o);
      for (const [dx, dz, dy] of [[-0.15, -0.12, 0.8], [0.12, -0.08, 0.82], [0, 0.14, 0.82], [-0.18, 0.1, 0.8], [0.18, 0.15, 0.8], [0.02, -0.02, 0.92]]) P.add(PELLET, x - 0.5 + dx, dy, z + 1.1 + dz, 0.2, 0.18, 0.2, { gap: 0, bevel: 0.07 });
      P.add('planks', x - 0.35, 0.18, z + 1.85, 0.5, 0.36, 0.42, { bevel: 0.05 }); P.add(PELLET, x - 0.35, 0.44, z + 1.85, 0.16, 0.14, 0.16, { gap: 0, bevel: 0.06 }); },
    // the Dungeon Hiring Hall: a long cream hall under a mossy green roof, window boxes in every colour, two banners, paint pots and a cart of flowers outside
    hall(P, x, z) { walls(P, x, z, 3, 2, 2, 'plaster', [1, 0.94, 0.78]); roof(P, x, z, 3, 2, 2, [0.28, 0.6, 0.34]);
      for (const cx of [x, x + 1.5, x + 3]) P.add(beam, cx, 1.0, z + 2.03, 0.16, 2.0, 0.16, o); P.add(beam, x + 1.5, 1.95, z + 2.03, 3.1, 0.14, 0.14, o); P.add(beam, x + 1.5, 0.08, z + 2.03, 3.1, 0.14, 0.14, o);
      P.add(wood2, x + 1.5, 0.55, z + 2.05, 0.7, 1.1, 0.06, o); P.add('#ffd27a', x + 1.5, 0.95, z + 2.1, 0.5, 0.22, 0.04, flat);
      for (const dx of [0.65, 2.35]) { P.add('#ffd27a', x + dx, 1.25, z + 2.04, 0.5, 0.5, 0.06, flat); P.add(wood2, x + dx, 0.88, z + 2.14, 0.66, 0.16, 0.2, o); ['#ff5a8a', '#ffd23a', '#9a6aff', '#46c8e8', '#ff8a2a'].forEach((c, k) => P.add(c, x + dx - 0.26 + k * 0.13, 1.02 + (k % 2) * 0.05, z + 2.14, 0.1, 0.16, 0.1, flat)); }
      for (const [dx, c] of [[0.1, '#e8453c'], [2.9, '#3b7be0']]) { P.add(c, x + dx, 1.5, z + 2.08, 0.34, 0.8, 0.05, flat); P.add('#ffd23a', x + dx, 1.05, z + 2.1, 0.34, 0.08, 0.05, flat); }
      P.add(wood2, x + 1.5, 2.35, z + 2.1, 0.9, 0.34, 0.06, o); P.add('#ff5a8a', x + 1.3, 2.35, z + 2.15, 0.14, 0.14, 0.04, flat); P.add('#46c8e8', x + 1.55, 2.35, z + 2.15, 0.14, 0.14, 0.04, flat); P.add('#ffd23a', x + 1.8, 2.35, z + 2.15, 0.14, 0.14, 0.04, flat);
      [['#e8453c', 0], ['#46c8e8', 1], ['#ffd23a', 2], ['#58d058', 3]].forEach(([c, k]) => { P.add('#8a8a94', x + 3.55, 0.16, z + 0.6 + k * 0.38, 0.3, 0.32, 0.3, { gap: 0, bevel: 0.05 }); P.add(c, x + 3.55, 0.34, z + 0.6 + k * 0.38, 0.26, 0.06, 0.26, flat); });
      P.add('planks', x - 0.55, 0.3, z + 1.5, 0.8, 0.5, 0.9, { bevel: 0.05 }); [['#ff5a8a', 0], ['#ffd23a', 1], ['#9a6aff', 2], ['#fff', 3]].forEach(([c, k]) => P.add(c, x - 0.75 + (k % 2) * 0.35, 0.62, z + 1.25 + (k >> 1) * 0.5, 0.26, 0.24, 0.26, flat)); },
    // the Creature Shop: a low barn under an orange roof with a hutch, a hanging birdcage, and a pen of small animals out the front
    creatures(P, x, z) { walls(P, x, z, 3, 2, 2, 'plaster', [0.95, 0.84, 0.66]); roof(P, x, z, 3, 2, 2, [1, 0.62, 0.3]);
      for (const cx of [x, x + 3]) P.add(beam, cx, 1.0, z + 2.03, 0.16, 2.0, 0.16, o); P.add(beam, x + 1.5, 1.95, z + 2.03, 3.1, 0.14, 0.14, o);
      P.add(wood2, x + 0.8, 0.55, z + 2.05, 0.62, 1.1, 0.06, o); P.add('#ffd27a', x + 2.2, 1.2, z + 2.04, 0.5, 0.5, 0.06, flat); P.add(beam, x + 2.2, 1.2, z + 2.08, 0.5, 0.04, 0.05, o); P.add(beam, x + 2.2, 1.2, z + 2.08, 0.04, 0.5, 0.05, o);
      P.add(wood2, x + 3.35, 1.2, z + 1.3, 0.05, 0.05, 0.9, o); P.add('#c8a040', x + 3.35, 0.85, z + 1.5, 0.34, 0.4, 0.34, flat); P.add('#ffd23a', x + 3.35, 0.7, z + 1.5, 0.16, 0.16, 0.16, flat);
      for (let i = 0; i <= 3; i++) for (const cz of [z + 2.7, z + 3.9]) if (i % 1 === 0) P.add('#f6efd8', x + i, 0.3, cz, 0.1, 0.6, 0.1, o); for (const cz of [z + 2.7, z + 3.9]) P.add('#f6efd8', x + 1.5, 0.42, cz, 3, 0.07, 0.07, o); for (const cx of [x, x + 3]) P.add('#f6efd8', cx, 0.42, z + 3.3, 0.07, 0.07, 1.2, o);
      [['#f4f0e8', 0.5, 0.3], ['#b07840', 1.4, 0.34], ['#e89a4a', 2.2, 0.28], ['#8a8a96', 2.7, 0.24]].forEach(([c, dx, s], k) => { P.add(c, x + dx, s / 2, z + 3.2 + (k % 2) * 0.3, s * 1.2, s, s * 0.8, flat); P.add(c, x + dx + s * 0.55, s * 0.9, z + 3.2 + (k % 2) * 0.3, s * 0.5, s * 0.5, s * 0.5, flat); });
      P.add('planks', x - 0.5, 0.3, z + 0.7, 0.8, 0.6, 0.7, { bevel: 0.05 }); P.add('#ffd27a', x - 0.5, 0.35, z + 1.06, 0.4, 0.3, 0.04, flat); P.add(wood2, x - 0.5, 0.64, z + 0.7, 0.9, 0.06, 0.8, o); },
    // the Pet shop: a roofed shed with hay bales, a fenced yard in front with a water trough, and a sign with a paw print
    pets(P, x, z) { const hay = '#e0b84c', hay2 = '#c89a38', rail = '#c9b98a';
      walls(P, x, z, 3, 1, 2, 'plaster', [1, 0.93, 0.8]); roof(P, x, z, 3, 2, 2, ROOFS.pets);
      for (const cx of [x + 0.1, x + 2.9]) P.add(wood2, cx, 1.0, z + 1.9, 0.14, 2.0, 0.14, o);
      P.add(hay, x + 0.8, 0.3, z + 0.6, 0.9, 0.6, 0.7, { bevel: 0.05 }); P.add(hay2, x + 1.9, 0.3, z + 0.6, 0.8, 0.6, 0.7, { bevel: 0.05 }); P.add(hay, x + 1.3, 0.8, z + 0.6, 0.8, 0.4, 0.6, { bevel: 0.05 });
      P.add('planks', x + 1.5, 1.7, z + 1.95, 1.3, 0.42, 0.08, { gap: 0, bevel: 0.02 }); for (const [dx, dy, w, h] of [[0, -0.06, 0.2, 0.16], [-0.2, 0.07, 0.07, 0.09], [-0.07, 0.1, 0.07, 0.09], [0.07, 0.1, 0.07, 0.09], [0.2, 0.07, 0.07, 0.09]]) P.add(rail, x + 1.5 + dx, 1.7 + dy, z + 2.02, w, h, 0.04, flat);
      for (const cx of [x + 0.1, x + 1.5, x + 2.9]) P.add(wood2, cx, 0.35, z + 2.9, 0.12, 0.7, 0.12, o); for (const cz of [z + 2.2, z + 2.55]) { P.add(wood2, x + 0.1, 0.35, cz, 0.12, 0.7, 0.12, o); P.add(wood2, x + 2.9, 0.35, cz, 0.12, 0.7, 0.12, o); }
      P.add(rail, x + 0.75, 0.5, z + 2.9, 1.3, 0.07, 0.07, o); P.add(rail, x + 2.2, 0.5, z + 2.9, 1.3, 0.07, 0.07, o); P.add(rail, x + 0.1, 0.5, z + 2.5, 0.07, 0.07, 0.8, o); P.add(rail, x + 2.9, 0.5, z + 2.5, 0.07, 0.07, 0.8, o);
      P.add('planks', x + 2.2, 0.2, z + 2.4, 0.9, 0.34, 0.4, { bevel: 0.04 }); P.add('#49c8ff', x + 2.2, 0.38, z + 2.4, 0.74, 0.05, 0.26, flat); P.add('#f6efd8', x + 0.8, 0.12, z + 2.45, 0.34, 0.24, 0.34, flat); },
    // a fenced garden: a bench, a tree, flowers, and the cat
    park(P, x, z) { for (let i = 0; i <= 3; i++) for (const [cx, cz] of [[x + i, z], [x + i, z + 3], [x, z + i], [x + 3, z + i]]) if (!(cz === z + 3 && i === 1) && !(cz === z + 3 && i === 2)) P.add('#f6efd8', cx, 0.3, cz, 0.1, 0.6, 0.1, o);
      P.add('#f6efd8', x + 1.5, 0.42, z, 3, 0.07, 0.07, o); P.add('#f6efd8', x, 0.42, z + 1.5, 0.07, 0.07, 3, o); P.add('#f6efd8', x + 3, 0.42, z + 1.5, 0.07, 0.07, 3, o);
      P.add('bark', x + 0.8, 0.7, z + 0.8, 0.3, 1.4, 0.3, { bevel: 0.06 }); P.add('leaves', x + 0.8, 1.9, z + 0.8, 1.6, 1.1, 1.6, { bevel: 0.14, tint: shade(0.85) });
      P.add(wood, x + 2.0, 0.3, z + 1.2, 1.1, 0.1, 0.4, o); P.add(wood2, x + 2.0, 0.5, z + 1.02, 1.1, 0.4, 0.08, o); P.add('#2a2433', x + 2.2, 0.45, z + 1.2, 0.3, 0.2, 0.2, flat); P.add('#2a2433', x + 2.34, 0.6, z + 1.2, 0.14, 0.16, 0.16, flat);
      for (const [dx, dz, c] of [[0.5, 2.3, PINK], [1.0, 2.6, '#ffd27a'], [2.5, 2.4, PINK], [2.2, 0.4, CYAN], [1.4, 1.9, '#ffd27a']]) P.add(c, x + dx, 0.12, z + dz, 0.16, 0.24, 0.16, flat); },
    // a wooden deck with an easel, stools and a jar of brushes
    green(P, x, z) { P.add('planks', x + 1.5, 0.06, z + 1.5, 2.8, 0.12, 2.8, { bevel: 0.03 });
      for (const dx of [-0.25, 0.25]) P.add(wood2, x + 1.2 + dx, 0.75, z + 1.0, 0.06, 1.4, 0.06, o); P.add('#f6efd8', x + 1.2, 1.0, z + 1.06, 0.7, 0.8, 0.05, flat); P.add(PINK, x + 1.1, 1.1, z + 1.1, 0.2, 0.2, 0.02, flat); P.add(CYAN, x + 1.35, 0.9, z + 1.1, 0.24, 0.16, 0.02, flat);
      P.add(wood2, x + 1.2, 0.3, z + 1.8, 0.4, 0.36, 0.4, o); P.add(wood2, x + 2.3, 0.3, z + 1.6, 0.4, 0.36, 0.4, o); P.add('#49c8ff', x + 2.3, 0.56, z + 1.6, 0.14, 0.18, 0.14, flat); },
  };
  const plotViews = plots.map((p) => {
    const staked = new THREE.Group(), built = new THREE.Group(), S = new Bricks(rand), H = new Bricks(rand);
    for (const P of [S, H]) { P.glows = B.glows; P.near = B.near; P.far = B.far; }       // lit by the same stored lamps
    for (const [cx, cz] of [[p.x + 0.1, p.z + 0.1], [p.x + 2.9, p.z + 0.1], [p.x + 0.1, p.z + 2.9], [p.x + 2.9, p.z + 2.9]]) S.add(wood2, cx, 0.3, cz, 0.12, 0.6, 0.12, o);
    S.add('#c9b98a', p.x + 1.5, 0.45, p.z + 0.1, 2.8, 0.04, 0.04, o); S.add('#c9b98a', p.x + 0.1, 0.45, p.z + 1.5, 0.04, 0.04, 2.8, o);
    S.add('#c9b98a', p.x + 1.5, 0.45, p.z + 2.9, 2.8, 0.04, 0.04, o); S.add('#c9b98a', p.x + 2.9, 0.45, p.z + 1.5, 0.04, 0.04, 2.8, o);
    S.add(wood2, p.x + 1.5, 0.5, p.z + 3.25, 0.12, 1.0, 0.12, o); S.add('planks', p.x + 1.5, 0.95, p.z + 3.27, 0.9, 0.5, 0.08, { gap: 0, bevel: 0.02 });
    if (p.building === 'hall' || p.building === 'creatures') { lamp(0xffc880, p.x + 1.5, 1.4, p.z + 3.4, 8, 6); lamp(p.building === 'hall' ? 0xff7ac0 : 0xffb050, p.x + 3.4, 0.9, p.z + 1.4, 4, 4); }
    if (p.building === 'hunter') { lamp(0xffc070, p.x + 0.8, 1.5, p.z + 3.6, 8, 6); lamp(0xffb040, p.x - 0.5, 1.1, p.z + 1.1 + 1, 3.5, 3.5); lamp(0xffc070, p.x + 3.4, 1.4, p.z + 2.6, 6, 5); }
    MODELS[p.building](turned(H, p.x + 1.5, p.z + 1.5, TURN[p.building] || 0), p.x, p.z + (p.building === 'hunter' ? 1 : 0));      // the hunter's hut stands a tile forward, so that it shows
    S.build(staked, glow); H.build(built, glow); built.visible = false; group.add(staked, built);
    return { building: p.building, staked, built };
  });
  // ── residents' houses: each zone shows grass (the woods came down; the house is not bought), stakes (the next house to buy) or the house, its garden, lane and field ──
  const turn = (P, cx, cz, q) => { let T = P; for (let i = 0; i < q; i++) T = turned(T, cx, cz, 1); return T; };      // q quarter turns: the way the door faces
  const toWorld = (q, cx, cz, a, b) => { for (let i = 0; i < q; i++) [a, b] = [cx + (b - cz), cz - (a - cx)]; return [a, b]; };      // a point in the house's own frame (door south), where it is in the town
  const SIDEWAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const houseViews = zones.map((Z) => {
    const before = new THREE.Group(), staked = new THREE.Group(), built = new THREE.Group(), G = new Bricks(rand), S = new Bricks(rand), H = new Bricks(rand), zr = rng(9100 + Z.n * 31);
    for (const P of [G, S, H]) { P.glows = B.glows; P.near = B.near; P.far = B.far; }
    const cx = Z.px + 1.5, cz = Z.pz + 1.5, F = Z.field, inF = (x, z) => x >= F.x0 && x <= F.x1 && z >= F.z0 && z <= F.z1, laneSet = new Set(Z.lane.map(([x, z]) => key(x, z)));
    const plotCells = []; for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) plotCells.push([Z.px + dx, Z.pz + dz]);
    const fieldCells = []; for (let z = F.z0; z <= F.z1; z++) for (let x = F.x0; x <= F.x1; x++) fieldCells.push([x, z]);
    const gateCell = Z.gate ? Z.gate.split(',').map(Number) : null;
    const tile = (P, x, z, top, tint) => P.add('dirt', x + 0.5, -0.5, z + 0.5, 1, 1, 1, { gap: 0.02, bevel: 0.045, lid: level(x, z), top, tint });
    for (const [x, z] of [...plotCells, ...Z.lane, ...fieldCells, ...(gateCell ? [gateCell] : [])]) tile(G, x, z, 'grass', shade());      // while it is woods
    Z.crop = CROPS[(Z.n * 3 + 7) % CROPS.length];
    const pale = [1.55, 1.42, 1.12], soil = Z.crop === 'hay' ? SOIL.hay : [0.86, 0.66, 0.6], tinted = (t) => { const k = shade(); return [k[0] * t[0], k[1] * t[1], k[2] * t[2]]; };
    for (const [x, z] of plotCells) tile(H, x, z, 'dirt', shade());
    for (const [x, z] of [...Z.lane, ...(gateCell ? [gateCell] : [])]) tile(H, x, z, 'dirt', tinted(pale));
    for (const [x, z] of fieldCells) tile(H, x, z, 'dirt', tinted(soil));
    // the house, turned to face its door, with its garden
    const lampAt = (hex, x, y, z, power, reach) => { const [wx, wz] = toWorld(Z.dir, cx, cz, x, z); B.glow(hex, wx, y, wz, power, reach); };
    const HT = turn(H, cx, cz, Z.dir);
    residence(HT, zr, Z.px, Z.pz, Z.n, lampAt);
    const openG = (a, b) => { const [wx, wz] = toWorld(Z.dir, cx, cz, a, b), ix = Math.floor(wx), iz = Math.floor(wz); return land(ix, iz) && !laneSet.has(key(ix, iz)) && !inF(ix, iz) && !(ix >= Z.px && ix < Z.px + 3 && iz >= Z.pz && iz < Z.pz + 3); };
    garden(HT, zr, Z.px, Z.pz, Z.n + 7, openG);
    // an apple tree at the back of the yard, and a lamp post by the lane
    { const [ax, az] = toWorld(Z.dir, cx, cz, cx + (Z.n % 2 ? 2.0 : -2.0), cz - 2.0);
      H.add('bark', ax, 0.5, az, 0.3, 1.0, 0.3, { bevel: 0.06 }); H.add('leaves', ax, 1.45, az, 1.5, 0.9, 1.5, { bevel: 0.14, tint: shade(0.8) }); H.add('leaves', ax, 2.1, az, 0.95, 0.7, 0.95, { bevel: 0.12, tint: shade(0.8) });
      for (const [dx, dy, dz] of [[0.55, 1.3, 0.3], [-0.5, 1.5, -0.4], [0.2, 1.1, -0.65], [-0.3, 1.9, 0.5]]) H.add('#e84a4a', ax + dx, dy, az + dz, 0.16, 0.16, 0.16, { gap: 0, bevel: 0.04 }); }
    { const [dx, dz] = SIDEWAYS[(Z.dir + 1) % 4], lc = Z.lane[Math.min(1, Z.lane.length - 1)], lx = lc[0] + 0.5 + dx * 0.95, lz = lc[1] + 0.5 + dz * 0.95;
      H.add(wood2, lx, 0.6, lz, 0.12, 1.2, 0.12, o); H.add(wood2, lx + 0.2, 1.15, lz, 0.4, 0.08, 0.08, o); H.add('#ffd27a', lx + 0.35, 0.98, lz, 0.22, 0.3, 0.22, { gap: 0, bevel: 0.04 });
      B.glow(0xffc070, lx + 0.35, 1.0, lz, 5, 6); }
    // the field: crops in rows, a scarecrow in some, and a fence of posts and rails with a gate
    let gx = (F.x0 + F.x1) >> 1, gz = (F.z0 + F.z1) >> 1; if ((Z.along ? gz : gx) % 2 === 0) { if (Z.along) gz += gz < F.z1 ? 1 : -1; else gx += gx < F.x1 ? 1 : -1; }
    for (const [x, z] of fieldCells) { if (x === gx && z === gz && (Z.crop === 'cabbage' || Z.crop === 'pumpkin' || Z.crop === 'hay')) scarecrow(H, x + 0.5, z + 0.5); else plant(H, rand, Z.crop, x, z, Z.along ? z : x, Z.along); }
    const drawFence = (fence, hedge) => { const has = (x, z) => fence.has(key(x, z));
    for (const c of fence) {
      const [x, z] = c.split(',').map(Number);
      if (hedge && hedge(x, z)) { H.add('leaves', x + 0.5, 0.45, z + 0.5, 1.0, 0.9, 1.0, { bevel: 0.16, tint: shade(0.75) }); continue; }
      const nx = has(x - 1, z) + has(x + 1, z), nz = has(x, z - 1) + has(x, z + 1), end = nx + nz < 2, bend = nx && nz;
      if (end || bend || (x + z) % 3 === 0) { const light = shade(0.9).map((v) => v * 1.35); H.add(wood, x + 0.5, end ? 0.62 : 0.55, z + 0.5, 0.2, end ? 1.24 : 1.1, 0.2, { gap: 0, bevel: 0.03, tint: light }); H.add(wood, x + 0.5, end ? 1.28 : 1.14, z + 0.5, 0.28, 0.08, 0.28, { gap: 0, bevel: 0.02, tint: light }); }
      if (!has(x - 1, z) && has(x + 1, z)) { let n = 1; while (has(x + n, z)) n++; for (const y of [0.45, 0.82]) H.add(wood, x + n / 2, y, z + 0.5, n, 0.13, 0.13, { gap: 0, bevel: 0.03, tint: [1.3, 1.3, 1.3] }); }
      if (!has(x, z - 1) && has(x, z + 1)) { let n = 1; while (has(x, z + n)) n++; for (const y of [0.45, 0.82]) H.add(wood, x + 0.5, y, z + n / 2, 0.13, 0.13, n, { gap: 0, bevel: 0.03, tint: [1.3, 1.3, 1.3] }); }
    }
    };
    drawFence(Z.fence);
    // the extra fields
    Z.extras.forEach((E, i) => {
      const cells = []; for (let z = E.z0; z <= E.z1; z++) for (let x = E.x0; x <= E.x1; x++) cells.push([x, z]);
      const g = E.fenceInfo.gate ? E.fenceInfo.gate.split(',').map(Number) : null, crop = CROPS[(Z.n * 3 + 7 + (i + 1) * 5) % CROPS.length], sc = crop === 'hay' ? SOIL.hay : [0.86, 0.66, 0.6];
      for (const [x, z] of [...cells, ...(g ? [g] : [])]) { tile(G, x, z, 'grass', shade()); tile(H, x, z, 'dirt', tinted(g && x === g[0] && z === g[1] ? pale : sc)); }
      for (const [x, z] of cells) plant(H, rand, crop, x, z, E.along ? z : x, E.along);
      drawFence(E.fenceInfo.fence, (x, z) => E.hedge && z === E.z0 - 1 && x > E.x0 - 1 && x < E.x1 + 1);
    });
    // staked out: the corners of the house and of its field, strung with cord, and a sign
    const stakes = (x0, z0, x1, z1) => { for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) S.add(wood2, px, 0.4, pz, 0.14, 0.8, 0.14, o); for (const [ax, az, w, d] of [[(x0 + x1) / 2, z0, x1 - x0, 0.04], [(x0 + x1) / 2, z1, x1 - x0, 0.04], [x0, (z0 + z1) / 2, 0.04, z1 - z0], [x1, (z0 + z1) / 2, 0.04, z1 - z0]]) S.add('#c9b98a', ax, 0.6, az, w, 0.04, d, o); };
    stakes(Z.px + 0.1, Z.pz + 0.1, Z.px + 2.9, Z.pz + 2.9); stakes(F.x0, F.z0, F.x1 + 1, F.z1 + 1);
    { const [dx, dz] = SIDEWAYS[Z.dir], sx = cx + dx * 2.1 + SIDEWAYS[(Z.dir + 1) % 4][0] * 0.9, sz = cz + dz * 2.1 + SIDEWAYS[(Z.dir + 1) % 4][1] * 0.9;
      S.add(wood2, sx, 0.55, sz, 0.12, 1.1, 0.12, o); S.add('planks', sx, 1.05, sz, 0.9, 0.55, 0.08, { gap: 0, bevel: 0.02 }); S.add('#f1e8cf', sx, 1.05, sz + 0.05, 0.6, 0.3, 0.02, o); }
    G.build(before, glow); S.build(staked, glow); H.build(built, glow); staked.visible = built.visible = false; group.add(before, staked, built);
    // where the resident stands: on the grass in front of the house, off to one side of the door
    const [fdx, fdz] = SIDEWAYS[Z.dir], [pdx, pdz] = SIDEWAYS[(Z.dir + 3) % 4];
    return { Z, before, staked, built, stand: [cx + fdx * 2.3 + pdx * 1.3, cz + fdz * 2.3 + pdz * 1.3] };
  });
  // the people who move in stand in their own gardens (quests.js says which house each lives in)
  const houseFolk = Object.fromEntries(Object.entries(GIVERS).filter(([, g]) => g.home).map(([id, g]) => [id, (houseViews[g.home - 1] || { stand: [hub[0] + 2, hub[1] + 2] }).stand]));
  const houseSites = zones.map((Z) => ({ id: 'house:' + (Z.n + 1), name: "Residents' house " + (Z.n + 1), house: Z.n + 1, area: 1, at: new THREE.Vector3(Z.px + 1.5, 0.9, Z.pz + 1.5), reach: 2.4 }));
  // ── the monster hunter's cages: one for each monster waiting to be sold, six at most, stacked beside the hut ──
  const HUNTED = { slime: '#5aff9a', slimelet: '#5aff9a', bat: '#a890e0', spider: '#e0704a', beetle: '#9ad040', sporeling: '#ff7ac0', wasp: '#ffd830', frog: '#80e050', crab: '#ff8a68', mimic: '#d8a460', salamander: '#ff8a30', wisp: '#8ae8ff', golem: '#d8c090' };
  const hut = plots.find((p) => p.building === 'hunter'), pens = hut ? Array.from({ length: 6 }, () => ({ group: new THREE.Group(), made: {}, shown: null })) : [];
  for (const [i, pen] of pens.entries()) { pen.group.visible = false; group.add(pen.group); pen.at = [hut.x + 4.0, Math.floor(i / 3) * 0.8, hut.z + 1.9 + (i % 3) * 1.2]; }
  const makeCage = (kind, [cx, y0, cz]) => {
    const K = new Bricks(rand), iron = '#8a8aa2', bar = '#c4c4dc', s = 1.35; K.glows = B.glows; K.near = B.near; K.far = B.far;
    const add = (m, dx, y, dz, w, h, d, op) => K.add(m, cx + dx * s, y0 + y * s, cz + dz * s, w * s, h * s, d * s, op);
    add(iron, 0, 0.04, 0, 0.76, 0.08, 0.86, o);
    for (const k of [-1, 1]) { add(iron, k * 0.35, 0.57, 0, 0.07, 0.07, 0.86, o); add(iron, 0, 0.57, k * 0.4, 0.76, 0.07, 0.07, o); }
    for (const d of [-0.12, 0.12]) add(bar, d, 0.57, 0, 0.035, 0.05, 0.8, o);
    for (const [dx, dz] of [[-0.35, -0.4], [0.35, -0.4], [-0.35, 0.4], [0.35, 0.4]]) add(iron, dx, 0.3, dz, 0.07, 0.5, 0.07, o);
    for (let k = 0; k < 4; k++) { add(bar, 0.37, 0.31, -0.3 + k * 0.2, 0.035, 0.5, 0.035, o); add(bar, -0.35 + k * 0.23, 0.31, 0.42, 0.035, 0.5, 0.035, o); }
    const col = HUNTED[kind] || '#8ac49a'; add(col, 0, 0.28, 0, 0.42, 0.36, 0.46, { gap: 0, bevel: 0.08 });
    for (const k of [-1, 1]) { add('#fff7d0', 0.2, 0.34, k * 0.1, 0.03, 0.07, 0.07, flat); add('#2a1a22', 0.22, 0.33, k * 0.1, 0.02, 0.04, 0.04, flat); }
    const g = new THREE.Group(); K.build(g, glow); return g;
  };
  for (const col of Object.values(HUNTED)) glow[col] = { emissive: new THREE.Color(col), emissiveIntensity: 0.55 };
  const caughtKinds = (caught) => Object.entries(caught || {}).sort((a, b) => b[1].gold - a[1].gold).flatMap(([k, c]) => Array(c.n).fill(k)).slice(0, 6);
  // ── the hidden places: a thicket over each until somebody looks behind it ──
  const secretViews = secrets.map((s) => {
    const cover = new THREE.Group(), open = new THREE.Group(), K = new Bricks(rand), H = new Bricks(rand), glowing = (hex, k = 1.1) => { glow[hex] = { emissive: new THREE.Color(hex), emissiveIntensity: k }; return hex; }, parts = {};
    for (const P of [K, H]) { P.glows = B.glows; P.near = B.near; P.far = B.far; }
    for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.4 + Math.sqrt(i / 46) * s.r, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (!land(Math.floor(x), Math.floor(z))) continue; if (i % 4 === 3) K.add('leaves', x, 0.4, z, 1.2, 0.8, 1.2, { bevel: 0.14, tint: shade(0.75) }); else if ((i + s.id.length) % 3) pine(x, z, 0.8 + rand() * 0.4, K); else tree(x, z, 0.8 + rand() * 0.4, K); }
    s.lane.slice(1, -1).forEach(([x, z], i) => { if (Math.hypot(x - s.x, z - s.z) > 2.6) for (const k of [0, 0.5]) { const n = s.lane[i + 2] || [s.x, s.z]; H.add('rock', x + (n[0] - x) * k, 0.03, z + (n[1] - z) * k, 0.6, 0.1, 0.5, { bevel: 0.04, tint: [1.2, 1.12, 1.05] }); } });
    HIDDEN[s.id](H, rand, s.x, s.z, glowing); K.build(cover, glow); H.build(open, glow); open.visible = false; group.add(cover, open);
    if (s.id === 'circle') [1, 4, 7].forEach((i, n) => { const g = new THREE.Group(), P = new Bricks(rand); P.glows = B.glows; P.near = B.near; P.far = B.far; HIDDEN.stone(P, rand, s.x, s.z, i, '#7ce8ff'); P.build(g, glow); g.visible = false; open.add(g); parts['stone' + (n + 1)] = g; });
    return { id: s.id, cover, open, parts };
  });
  let hillLand = null, cragLand = null, wildLand = null; const lightHere = (...a) => B.lightAt(...a);
  // sprites take the same stored light, softened as the lantern's is in the dungeons
  const spriteLight = (x, y, z, out) => { (wildLand && z > wildLand.edge ? wildLand.lightAt : cragLand && z > cragLand.edge ? cragLand.lightAt : hillLand && z > hillLand.edge ? hillLand.lightAt : lightHere)(x, y, z, 0, 0, 1, out, true); const k = 0.7 / (1 + 0.3 * Math.max(out[0], out[1], out[2])); out[0] *= k; out[1] *= k; out[2] *= k; return out; };
  for (const s of fittings) s.setLight(spriteLight(s.group.position.x, s.group.position.y + 0.6, s.group.position.z, [0, 0, 0]));

  // the heap of gold in the pot: it grows with what is in it
  const heap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1, 0.76), new THREE.MeshStandardMaterial({ color: 0xffcb52, emissive: 0xffa020, emissiveIntensity: 1.1, roughness: 0.35 }));
  heap.position.set(pot.x, 0.8, pot.z); heap.scale.y = 0.04; group.add(heap);
  halo(0xffcb52, pot.x, 1.0, pot.z, 2.4, 0.07);
  // walks an adventurer might take when left to themselves: each a line of points out from the clearing
  const nearestOn = (way, x, z) => way.reduce((best, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(way[best][0] - x, way[best][1] - z) ? i : best), 0);
  const strolls = { road: roadOut.slice(0, -1), mine: [hub, ...others[1].slice(0, -1)], ...Object.fromEntries(yards.map((y) => [y.id, y.way])), ...Object.fromEntries(secrets.map((s) => [s.id, s.way.slice(0, -1).concat([[s.x - 1.2, s.z + 2.4]])])) };
  for (const [n, w] of Object.entries(ways)) strolls['trail' + n] = w.slice(0, Math.floor(w.length * 0.68));
  { let best = null; for (const p of ponds) for (const w of Object.values(ways)) { const i = nearestOn(w, p.x, p.z), d = Math.hypot(w[i][0] - p.x, w[i][1] - p.z); if (!best || d < best.d) best = { d, w, i, p }; }
    if (best) { const k = (best.p.rx + 0.9) / Math.max(0.01, best.d); strolls.pond = [...best.w.slice(0, best.i + 1), [best.p.x + (best.w[best.i][0] - best.p.x) * k, best.p.z + (best.w[best.i][1] - best.p.z) * k]]; } }

  // fireflies
  const N = 420, pos = new Float32Array(N * 3), seed = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos.set([X0 + rand() * W, 0.3 + rand() * 2.6, Z0 + rand() * D], i * 3); seed.set([rand(), 0.5 + rand(), 0.07 + rand() * 0.08], i * 3); }
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); flyGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  const flies = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 seed; uniform float uTime, uScale; varying float vTw;
      void main() { vec3 p = position; p.x += sin(uTime * seed.y * 0.4 + seed.x * 6.28) * 0.7; p.y += sin(uTime * seed.y * 0.3 + seed.x * 17.0) * 0.3; p.z += cos(uTime * seed.y * 0.35 + seed.x * 3.0) * 0.7;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = seed.z * uScale / -mv.z; vTw = max(0.0, sin(uTime * seed.y * 1.3 + seed.x * 40.0)); }`,
    fragmentShader: `varying float vTw; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.9, 1.8, 0.7), pow(max(0.0, 1.0 - d), 2.0) * vTw); }`,
  });
  const points = new THREE.Points(flyGeo, flies); points.frustumCulled = false; group.add(points);

  // ── area two, over the bridge at the end of the road ──
  hillLand = buildHills({ Bricks, through, road: roadOut, group, halo, flies, sheetOfWater }); strolls.bridge = hillLand.stroll; for (const s of hillLand.secrets) strolls[s.id] = s.way;
  cragLand = buildCrags({ Bricks, through, fromWay: hillLand.northWay, group, halo, flies });       // area three, over the bridge at the north end of the hills
  wildLand = buildWilds({ Bricks, through, fromWay: cragLand.northWay, group, halo, flies });       // area four, over the bridge at the north end of the crags
  group.add(manyHalos(halos, haloTex));
  // The sun's shadows reach over one island at a time: whichever is being looked at.
  let shadowed = 1; const sunAt = sun.position.clone(), aimAt = sun.target.position.clone();
  const lookAt = (z) => { const area = z > wildLand.edge ? 4 : z > cragLand.edge ? 3 : z > hillLand.edge ? 2 : 1; if (area !== shadowed) { shadowed = area; const off = area === 4 ? wildLand.centre.z - 2 - MZ : area === 3 ? cragLand.centre.z - 2 - MZ : area === 2 ? hillLand.centre.z - 2 - MZ : 0; sun.position.set(sunAt.x, sunAt.y, sunAt.z + off); sun.target.position.set(aimAt.x, 0, aimAt.z + off); sun.shadow.needsUpdate = true; } return area; };

  return {
    group, size: { w: W, d: D }, bounds: { x0: X0, x1: X1, z0: Z0 }, view: 56, centre: new THREE.Vector3(hub[0] + 1, 0, hub[1] + 1.5), home: new THREE.Vector3(hub[0], 0, hub[1] - 1), chimney: new THREE.Vector3(tx + 4.6, 5.7, tz + 1.5),
    // things the player can point at
    sites: [
      { id: 'tavern', name: 'The tavern', at: new THREE.Vector3(tx + 3, 2.2, tz + 3.2), reach: 3.4 },
      { id: 'cave', name: 'Glowcap Hollow', at: new THREE.Vector3(hx + 1.4, 1.4, hz + 0.5), reach: 2.2, level: 1, dungeon: 1 },
      { id: 'boarded', name: 'Boarded-up mine', at: new THREE.Vector3(mx + 0.5, 1.0, mz + 1.2), reach: 1.8 },
      { id: 'pot', name: 'Gold pot', at: new THREE.Vector3(pot.x, 0.9, pot.z), reach: 0.9 },
      { id: 'road', name: 'The road out', area: 1, at: new THREE.Vector3(roadOut[roadOut.length - 1][0], 0.6, Z1 - 1.6), reach: 1.7 },
      ...field.map((f) => ({ id: 'cave' + f.dungeon, name: f.name, at: new THREE.Vector3(f.x + 0.5, 1.4, f.z + 2.2), reach: 2.0, level: 1, dungeon: f.dungeon })),
      ...plots.map((p) => ({ id: p.id, name: p.name, at: new THREE.Vector3(p.x + 1.5, 0.5, p.z + 1.5), reach: 1.9, plot: true, building: p.building })),
      ...secrets.map((s) => ({ id: 'secret:' + s.id, secret: s.id, area: 1, at: new THREE.Vector3(s.x, 1.2, s.z), reach: 4.2 })),
      ...houseSites, ...hillLand.sites, ...cragLand.sites, ...wildLand.sites,
    ],
    // where adventurers stand about, the way to each dungeon's mouth by dungeon number, and the way in from the road
    spots: [[fire.x - 1.1, fire.z - 0.9], [fire.x + 1.2, fire.z - 1.0], [fire.x - 0.9, fire.z + 1.2], [fire.x + 1.4, fire.z + 0.8], [hub[0] + 0.3, hub[1] - 1.2]],
    hills: hillLand, crags: cragLand, wilds: wildLand, lookAt, openTo, turn(yaw) { flame.group.rotation.y = yaw; },
    // where the people with something to ask stand
    // where the collectors of artefacts stand (src/game/artefacts.js): about the front of the tavern
    collectors: { wynn: [tx - 1.4, tz + T.d + 1.6], rosa: [tx + T.w * 0.35, tz + T.d + 3.0], quill: [tx + T.w * 0.75, tz + T.d + 3.2], nova: [tx - 1.8, tz + T.d + 3.4] },
    folk: { jory: [tx + T.w + 1.5, tz + T.d + 1.4], agnes: [yard.mill.x + 1.6, yard.mill.z + 2.0], dill: [yard.barn.x + 1.2, yard.barn.z + 2.6], hettie: [yard.hives.x + 1.0, yard.hives.z + 1.6],
      ...Object.fromEntries(secrets.map((s) => [{ orchard: 'orla', shrine: 'moss', cove: 'nan', circle: 'ivo' }[s.id], [s.x + (s.id === 'cove' ? 0.2 : 2.5), s.z + (s.id === 'cove' ? 1.2 : 2.6)]]).filter(([k]) => k)), ...hillLand.folk, ...houseFolk },
    setFound(found = [], done = {}) { let changed = false; for (const v of [...secretViews, ...hillLand.secrets]) { const open = found.includes(v.id); if (v.open.visible !== open) { v.open.visible = open; v.cover.visible = !open; changed = true; } for (const [q, g] of Object.entries(v.parts || {})) if (g.visible !== !!done[q]) { g.visible = !!done[q]; changed = true; } } if (changed) sun.shadow.needsUpdate = true; },
    houseSites, zones,
    setHouses(n = 0) {      // how many residents' houses stand: show them, hide the woods they replaced, stake out the next
      houses = n; let changed = false;
      for (const v of houseViews) { const up = v.Z.n < n, next = v.Z.n === n; if (v.built.visible !== up) { v.built.visible = up; v.before.visible = !up; changed = true; } if (v.staked.visible !== next) { v.staked.visible = next; changed = true; } }
      fadeGroups.forEach((g, i) => { if (g && g.visible !== n < i) { g.visible = n < i; changed = true; } });
      if (changed) sun.shadow.needsUpdate = true;
    },
    wayToCave: ways[1], ways: { ...ways, ...hillLand.ways, ...cragLand.ways, ...wildLand.ways }, roadIn: roadOut.slice().reverse(), spriteLight, strolls, hub, door: [tx + 2.5, tz + T.d + 0.6],
    pot: new THREE.Vector3(pot.x, 1.0, pot.z), setGold(n) { const high = 0.04 + 0.5 * Math.min(1, n / 800); heap.scale.y = high; heap.position.y = 0.8 + high / 2; },
    // where someone stands when they are at a building, and which buildings are standing
    places: Object.fromEntries(plots.map((p) => [p.building, [p.x + 1.5, p.building === 'park' || p.building === 'green' ? p.z + 1.9 : p.z + 3.5 + (p.building === 'hunter' ? 1 : 0)]])),
    // a settled dungeon: a white flag at its mouth and flowers round it (made the first time it is needed)
    setSettled(ids = [], decor = {}) {
      const want = new Set(ids.map(Number)); let changed = false;
      for (const site of this.sites) {
        if (!site.dungeon) continue;
        const on = want.has(site.dungeon), owned = Number((decor || {})[site.dungeon]) || 0;
        if (on && (!site.flag || site.flagOwned !== owned)) { if (site.flag) dropMark(site.flag); site.flag = settledMark(group, site, markKind(site), site.dungeon, owned, Bricks); site.flagOwned = owned; changed = true; }
        if (site.flag && site.flag.visible !== on) { site.flag.visible = on; changed = true; }      // overrun: the dressing is put away until it is settled again
      }
      if (changed) sun.shadow.needsUpdate = true;
    },
    setCaught(caught = {}) {
      const kinds = caughtKinds(caught); let changed = false;
      pens.forEach((pen, i) => { const k = kinds[i] || null; if (pen.shown === k) return; if (pen.shown && pen.made[pen.shown]) pen.made[pen.shown].visible = false; if (k) { if (!pen.made[k]) { pen.made[k] = makeCage(k, pen.at); pen.group.add(pen.made[k]); } pen.made[k].visible = true; } pen.group.visible = !!k; pen.shown = k; changed = true; });
      if (changed) sun.shadow.needsUpdate = true;
    },
    // what has been put up to keep monsters out (defmark.js): by dungeon, { gate, fort, tower, traps, guards, warn }. Rebuilt only when something new is bought.
    setDefences(map = {}) {
      let changed = false;
      for (const site of this.sites) {
        if (!site.dungeon) continue;
        const h = map[site.dungeon] || {}, any = h.gate || h.tower || h.traps || h.guards, key = any ? [h.gate, h.fort, h.tower, h.traps, !!h.guards].join() : '';
        if (site.defKey !== key) {
          if (site.def) { group.remove(site.def); site.def.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); site.def = null; }
          site.defKey = key; changed = true;
          if (any) { const f = field.find((q) => q.dungeon === site.dungeon) || FIELD.find((q) => q.dungeon === site.dungeon) || SPOTS[site.dungeon] || SPOTS4[site.dungeon] || {}; site.def = defenceMark(group, site, site.id === 'cave' ? 'hollow' : site.area >= 2 ? 'hills' : 'town', h, site.id === 'cave' ? '#2dffc8' : f.glow, site.area >= 2 ? f.ground : null); }
        }
        site.guardSpots = site.def && h.guards ? site.def.userData.spots : null;
        if (site.def && site.def.userData.beacon.visible !== !!h.warn) { site.def.userData.beacon.visible = !!h.warn; changed = true; }
      }
      if (changed) sun.shadow.needsUpdate = true;
    },
    setBuilt(built = {}) { let changed = false; for (const v of plotViews) { const up = !!built[v.building]; if (v.built.visible !== up) { v.built.visible = up; v.staked.visible = !up; changed = true; } } if (changed) sun.shadow.needsUpdate = true; },
    update(t, dt, viewHeightPx, fovDeg) {
      flame.update(dt); mill.rotation.z = -t * 0.35;
      for (const site of this.sites) { const b = site.def && site.def.userData.beacon; if (b && b.visible) for (const m of b.userData.pulse) m.emissiveIntensity = 4.5 + 2.2 * Math.sin(t * 2.2); }      // a slow pulse in a warning (defmark.js)
      fireLight.intensity = 11 * (1 + 0.08 * Math.sin(t * 12.1) + 0.06 * Math.sin(t * 19.3 + 1) + 0.05 * Math.sin(t * 5.3));
      waterGroup.position.y = Math.sin(t * 0.7) * 0.015;
      flies.uniforms.uTime.value = t; flies.uniforms.uScale.value = viewHeightPx / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2));
    },
  };
}
