// Builds the look of a dungeon from its layout: a slab of bevelled stone bricks with the rooms
// carved out of it, glowing plants and crystals, the ladder, daylight at the entrance.
//
// A dungeon has dozens of glowing things. Lighting every one of them live would be slow, more so
// with several dungeon windows open, so their light is worked out once here and stored in the
// stone ("baked"). Only the lantern and the daylight are live lights.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pixelTex, softTex, PX } from './assets.js';
import { rng } from './sim/rng.js';
import { THEMES } from './themes.js';
import { BONDS, layBricks, cutTris } from './masonry.js';
import { planHills } from './hillprops.js';
import { plan3 } from './area3/props3.js';
import { plan4 } from './area4/props4.js';

export const GLOW = {
  teal: new THREE.Color(0x2dffc8), violet: new THREE.Color(0x9a5cff), pink: new THREE.Color(0xff4fa3),
  cyan: new THREE.Color(0x49c8ff), magenta: new THREE.Color(0xff5cf0), gold: new THREE.Color(0xffc45a),
  amber: new THREE.Color(0xffa23a), lime: new THREE.Color(0xa8ff4a), ice: new THREE.Color(0xbcd6ff),
  rose: new THREE.Color(0xff5c86), blush: new THREE.Color(0xffa0b4), mint: new THREE.Color(0x7affc0), peach: new THREE.Color(0xffb080), coral: new THREE.Color(0xff7a62), sky: new THREE.Color(0x74c4ff),
  aqua: new THREE.Color(0x3af0e0), orange: new THREE.Color(0xff7a24), cobalt: new THREE.Color(0x4a6eff), lilac: new THREE.Color(0xc49aff), plum: new THREE.Color(0xa84ad0), lemon: new THREE.Color(0xfff07a), citron: new THREE.Color(0xd8f04a),
};
const WHITE = new THREE.Color(1, 1, 1);       // painted stone has colour enough: pale light shows it as it is
const GAP = 0.035, BEVEL = 0.07, TEX_UNITS = 4, FALLOFF = 1.6;
const px = (n) => n / PX;

// Adds the stored light to a material. Stone gets it per corner of each brick; sprites get one value each.
export function takesBakedLight(material, perVertex) {
  material.userData.baked = { value: new THREE.Color(0, 0, 0) };
  material.onBeforeCompile = (shader) => {
    if (perVertex) {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 baked;\nvarying vec3 vBaked;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBaked = baked;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBaked;')
        .replace('#include <lights_fragment_end>', 'irradiance += vBaked;\n#include <lights_fragment_end>');
    } else {
      shader.uniforms.uBaked = material.userData.baked;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uBaked;')
        .replace('#include <lights_fragment_end>', 'irradiance += uBaked;\n#include <lights_fragment_end>');
    }
    if (material.userData.patch) material.userData.patch(shader);
  };
  material.customProgramCacheKey = () => (perVertex ? 'baked-vertex' : 'baked-flat') + (material.userData.patchKey || '');
  return material;
}

// A box with every edge cut off at 45°, as flat-shaded triangles.
export function bevelBoxTris(w, h, d, c) {
  const hx = w / 2, hy = h / 2, hz = d / 2, tris = [];
  const V = (sx, sy, sz, axis) => axis === 0 ? [sx * hx, sy * (hy - c), sz * (hz - c)]
    : axis === 1 ? [sx * (hx - c), sy * hy, sz * (hz - c)] : [sx * (hx - c), sy * (hy - c), sz * hz];
  const quad = (a, b, c2, d2) => { tris.push([a, b, c2], [a, c2, d2]); };
  for (const s of [-1, 1]) {
    quad(V(s, -1, -1, 0), V(s, 1, -1, 0), V(s, 1, 1, 0), V(s, -1, 1, 0));
    quad(V(-1, s, -1, 1), V(1, s, -1, 1), V(1, s, 1, 1), V(-1, s, 1, 1));
    quad(V(-1, -1, s, 2), V(1, -1, s, 2), V(1, 1, s, 2), V(-1, 1, s, 2));
  }
  for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
    quad(V(s1, s2, -1, 0), V(s1, s2, 1, 0), V(s1, s2, 1, 1), V(s1, s2, -1, 1));
    quad(V(s1, -1, s2, 0), V(s1, 1, s2, 0), V(s1, 1, s2, 2), V(s1, -1, s2, 2));
    quad(V(-1, s1, s2, 1), V(1, s1, s2, 1), V(1, s1, s2, 2), V(-1, s1, s2, 2));
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) tris.push([V(sx, sy, sz, 0), V(sx, sy, sz, 1), V(sx, sy, sz, 2)]);
  return tris.map(([a, b, c2]) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0], n[1], n[2]); n = [n[0] / l, n[1] / l, n[2] / l];
    const out = n[0] * (a[0] + b[0] + c2[0]) + n[1] * (a[1] + b[1] + c2[1]) + n[2] * (a[2] + b[2] + c2[2]);
    return out >= 0 ? { p: [a, b, c2], n } : { p: [a, c2, b], n: [-n[0], -n[1], -n[2]] };
  });
}
// A box whose faces show the texture at the same pixel size as everything else.
export function pixelBox(w, h, d, texPx, rand) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const uo = Math.floor(rand() * texPx) / texPx, vo = Math.floor(rand() * texPx) / texPx;
    for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] * PX / texPx + uo, uv.getY(i) * dims[f][1] * PX / texPx + vo); }
  }
  return g;
}

// A web across a corner, as a little picture made once: threads from the corner, tied by sagging cross-threads.
let cobweb = null;
function cobwebTex() {
  if (cobweb) return cobweb;
  const N = 32, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d'), line = (x0, y0, x1, y1, a) => { const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); c.fillStyle = `rgba(232,228,244,${a})`; for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1); };
  const ends = [[N - 1, 2], [N - 2, 11], [N - 6, 21], [21, N - 6], [11, N - 2], [2, N - 1]];
  for (const [ex, ey] of ends) line(0, 0, ex, ey, 0.9);
  for (const k of [0.28, 0.5, 0.74, 0.95]) for (let i = 0; i < ends.length - 1; i++) line(ends[i][0] * k, ends[i][1] * k + 1, ends[i + 1][0] * k, ends[i + 1][1] * k + 1, 0.55);
  cobweb = new THREE.CanvasTexture(cv); cobweb.magFilter = cobweb.minFilter = THREE.NearestFilter; cobweb.colorSpace = THREE.SRGBColorSpace; cobweb.generateMipmaps = false;
  return cobweb;
}

// floor: one floor of a dungeon (src/sim/gen.js or src/level1.js). daylight: the top floor has the sky above its ladder.
// theme: which kind of dungeon this is (src/themes.js).
export function buildWorld(floor, { seed: floorSeed = 1, daylight = true, theme = 'glowcap', village = null, paint = null, joined = false } = {}) {      // joined: the floors hang together as one dungeon (Windows app), so no hole to the next floor is drawn
  const level = floor, G = level.grid, W = G.w, H = G.h, group = new THREE.Group(), rand = rng(floorSeed * 1000 + 7);
  const T = THEMES[level.theme || theme] || THEMES.glowcap, trand = rng(floorSeed * 77 + 5);       // the theme has dice of its own, so adding to it never disturbs the rest
  const space = (x, y) => x >= 0 && x < W && y >= 0 && y < H && G.get(x, y) !== '#';     // a room, a step, a ladder, the secret wall
  // area four is outdoors: above the land there is sky, and nothing stands behind a block that is open to it (src/area4/props4.js draws what is seen there)
  // Floating land (a theme's area4.floating: n): under anything open only the top n blocks of rock are there at all, so paths
  // are slabs hanging in the sky with sky under them too (the Cloud Fields, the Star Reaches). A roof over a room is one block thick.
  const FLOAT = (T.area4 && T.area4.floating) || 0, isOpen = (x, y) => x >= 0 && x < W && y >= 0 && y < H && G.get(x, y) !== '#';
  const voids = FLOAT ? (level.feats || []).filter((f) => f.kind === 'void') : [];       // open sky right down: the bottom of such a gap is not drawn
  const nearOpen = (x, y) => { if (voids.some((f) => x >= f.x && x <= f.x1 && y < f.y && y >= f.y - FLOAT)) return false; for (let k = 1; k <= FLOAT; k++) if (isOpen(x, y + k)) return true; return isOpen(x, y - 1); };
  const OUT = !!T.area4, skyFrom = OUT ? Array.from({ length: W }, (_, x) => { let y = H; while (!FLOAT && !level.sunless && y > 0 && G.get(x, y - 1) !== '#') y--; return FLOAT ? 0 : y; }) : null;
  if (OUT) daylight = false;
  const rock = (x, y) => y < H && !space(x, y) && !(OUT && (x < 0 || x >= W) && y >= skyFrom[x < 0 ? 0 : W - 1]) && !(FLOAT && !nearOpen(x, y));       // above the top row is open sky
  // Rocks that bob (area four, `area4.bob`: how far): each small rock of a row of leaps gets a mesh of its own and rides
  // up and down a little. `bobAt` tells the view how far a rock is from its place, for whoever stands on it.
  const bobs = [], bobCell = new Map(), who = { x: -99, y: -99 };      // who: where the adventurer is drawn (the view writes it), for scenery that carries them
  if (T.area4 && T.area4.bob) for (const f of (level.feats || []).filter((q) => q.kind === 'cloudhop')) {
    let cur = null;
    for (let x = f.x; x <= f.x1; x++) {
      let top = -1; for (let y = f.y + 4; y >= f.y - 5; y--) if (G.get(x, y) === '#') { top = y; break; }
      if (top < 0) { cur = null; continue; }
      if (!cur || cur.top !== top + 1) { cur = { x0: x, x1: x, top: top + 1, phase: (x * 1.7) % 6.28, speed: 0.6 + (x % 5) * 0.09, amp: T.area4.bob, dy: 0, buckets: null, group: null }; bobs.push(cur); } else cur.x1 = x;
      for (let y = top; y >= f.y - 5 && G.get(x, y) === '#'; y--) bobCell.set(x + ',' + y, cur);
    }
  }
  const gulfs = OUT ? (level.feats || []).filter((f) => f.kind === 'gulf') : [], pits = OUT ? (level.traps || []).filter((t) => t.roof === undefined) : [];
  const sunk = (x, y) => gulfs.some((f) => x >= f.x && x <= f.x1 && y < f.top) || pits.some((t) => x >= t.x0 - 1 && x <= t.x1 + 1 && y >= t.y && y < t.y + 6 && [1, 2, 3, 4, 5].some((d) => rock(x - d, y)) && [1, 2, 3, 4, 5].some((d) => rock(x + d, y)));
  const openSky = (x, y) => OUT && (FLOAT ? true : y >= skyFrom[x] && !sunk(x, y));                       // a chasm or a pit still has earth behind it
  // How much daylight reaches a block, 0 to 1: all of it under the open sky, less with every block walked in under the earth
  // (a tunnel is dark a few steps from its mouth), and the cut face of the ground is dimmer the deeper it lies.
  const dayIn = OUT ? (() => {
    const e = new Float32Array(W * H); let edge = [];
    for (let x = 0; x < W; x++) for (let y = skyFrom[x]; y < H; y++) if (G.get(x, y) !== '#') { e[y * W + x] = 1; if (y === skyFrom[x] || (x > 0 && y < skyFrom[x - 1]) || (x < W - 1 && y < skyFrom[x + 1])) edge.push(x, y); }
    while (edge.length) { const next = []; for (let i = 0; i < edge.length; i += 2) { const x = edge[i], y = edge[i + 1], v = e[y * W + x] - 0.17; if (v <= 0) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const qx = x + dx, qy = y + dy; if (qx < 0 || qx >= W || qy < 0 || qy >= H || G.get(qx, qy) === '#' || e[qy * W + qx] >= v) continue; e[qy * W + qx] = v; next.push(qx, qy); } } edge = next; }
    return e;
  })() : null;
  const dayAt = (cx, cy) => { if (cx < 0 || cx >= W || cy >= H) return 1; if (cy < 0) return 0.3; if (cy >= skyFrom[cx]) return 1; if (G.get(cx, cy) !== '#') return Math.max(0.02, dayIn[cy * W + cx]); return level.sunless ? 0.13 : Math.max(0.13, 1 - (skyFrom[cx] - cy) * 0.06); };
  const near = (x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (space(x + dx, y + dy)) return true; return false; };

  // ───────── where this kind of dungeon puts its own things ─────────
  const isAir = (x, y) => x >= 0 && x < W && y >= 0 && y < H && G.get(x, y) === '.', cellKey = (x, y) => y * 1000 + x;
  const busy = new Set(), keepClear = (x, y) => { for (let dx = -1; dx <= 1; dx++) busy.add(cellKey(Math.floor(x) + dx, Math.round(y))); };
  for (const st of level.stops) keepClear(st.x, st.standAt ? st.standAt[1] : st.y);
  for (const d of level.decor) if (!d.hanging) keepClear(d.x, d.y);
  for (const m of level.mobs) keepClear(m.x, m.y);
  const secrets = level.secrets || (level.secret ? [level.secret] : []);       // the older floors have one hidden room at most
  for (const s of secrets) keepClear(s.chest.x, s.chest.y);
  const grounds = [], ceilings = [];                       // air with rock under it, and air with rock over it
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!isAir(x, y)) continue;
    if (rock(x, y - 1) && isAir(x, y + 1)) grounds.push([x, y]);
    if (rock(x, y + 1) && isAir(x, y - 1)) ceilings.push([x, y]);
  }
  const mixed = (list) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(trand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const spread = (list, most, gap) => { const out = []; for (const c of mixed(list)) { if (out.length >= most) break; if (!out.some((q) => Math.abs(q[0] - c[0]) < gap && Math.abs(q[1] - c[1]) < 4)) out.push(c); } return out; };
  const upFrom = (x, y) => { let n = 0; while (isAir(x, y + n) && n < 14) n++; return n; };        // open blocks from here upward
  const downFrom = (x, y) => { let n = 0; while (isAir(x, y - n) && n < 16) n++; return n; };      // open blocks from here downward
  const open = grounds.filter(([x, y]) => !busy.has(cellKey(x, y)) && rock(x - 1, y - 1) && rock(x + 1, y - 1) && isAir(x - 1, y) && isAir(x + 1, y));
  const statues = T.statues ? spread(open.filter(([x, y]) => upFrom(x, y) >= 3), T.statues, 6) : [];
  const taken = (c) => statues.some((q) => q[0] === c[0] && q[1] === c[1]);
  const idols = T.idols ? spread(open.filter((c) => !taken(c)), T.idols, 6) : [];
  const puddles = T.puddles ? spread(open.filter((c) => !taken(c) && !idols.includes(c)), T.puddles, 5) : [];
  const beams = T.beams && (T.beams.always || daylight) ? spread(ceilings.filter(([x, y]) => downFrom(x, y) >= 3 && Math.abs(x - level.start.x) > 3), T.beams.count, 9) : [];

  // ───────── the lights whose glow is stored in the stone ─────────
  const lights = [], halos = [];
  const addLight = (color, x, y, z, power, range, wash = false) => { let c = GLOW[color] || color; if (T.bond) c = c.clone().lerp(WHITE, wash ? 0 : 0.42); lights.push({ x, y, z, r: c.r, g: c.g, b: c.b, power, range, wash, seen: new Map() }); };
  for (const d of level.decor) if (d.light) {
    const up = d.hanging ? -0.5 : 0.45;
    addLight(d.color, d.x, d.y + up * d.size, d.z + 0.3, d.light * 1.8, 7 + d.light);
    halos.push({ color: d.color, x: d.x, y: d.y + up * d.size, z: d.z + 0.3, size: 1.8 + d.size * 1.6 });
  }
  // the things an adventurer stops at give off light too
  for (const s of level.stops) {
    if (s.type === 'fountain') { addLight('cyan', s.x, s.y + 0.8, 0.5, 5, 7); halos.push({ color: 'cyan', x: s.x, y: s.y + 0.7, z: 0.2, size: 2.2 }); }
    else if (s.type === 'exit' && !joined) addLight('violet', s.x, (s.standAt ? s.standAt[1] : s.y) + 1, 0.8, 4, 6);
    else if (s.type === 'treasure') addLight('gold', s.x, s.y + 0.6, 0.6, 3.2, 5);
    else if (s.type === 'chest') addLight('gold', s.x, s.y + 0.6, 0.6, 1.8, 4);
    else if (s.type === 'gather') addLight(s.item === 'glowcap' ? 'teal' : 'cyan', s.x, s.y + 0.5, 0.3, 2.4, 4.5);
    else if (s.type === 'rest') { addLight('gold', s.x, s.y + 0.7, 0.4, 7, 7); halos.push({ color: 'gold', x: s.x, y: s.y + 0.6, z: 0.2, size: 2.6 }); }
  }
  for (const s of secrets) addLight('gold', s.chest.x, s.chest.y + 0.6, 0.6, 2.6, 4.5);
  // coloured washes from out in front, so the cut face of the rock is never plain black
  for (const [x, y] of idols) addLight(T.idolGlow || 'teal', x + 0.5, y + 0.85, -0.5, 1.8, 3.6);
  for (const [x, y] of beams) { addLight(new THREE.Color(T.beams.color), x + 0.5, y + 0.4, 0.3, T.beams.power, 10); halos.push({ color: 'ice', x: x + 0.5, y: y - downFrom(x, y) + 1.2, z: 0.2, size: 3 }); }
  const furnish = T.bond ? (T.area4 ? plan4 : T.area3 ? plan3 : planHills)({ T, level, G, W, H, dice: trand, rock, isAir, grounds, ceilings, spread, upFrom, downFrom, busy, cellKey, addLight, halos }) : null;
  // a visit (src/village.js): the village is built knowing where the dungeon's own things stand, and its lamps are lit before the stone is, so that the stone takes their glow too
  const V = village ? village([...statues, ...idols, ...puddles, ...(furnish ? furnish.taken : [])]) : null;
  if (V) for (const L of V.lights) addLight(L.color, L.x, L.y, L.z, L.power, L.range);
  const washes = T.washes;
  let n = 0;
  for (let y = 5; y < H; y += 11) for (let x = 2; x < W + 4; x += 9) addLight(new THREE.Color(washes[(n++ + (y > 10 ? 2 : 0)) % 4]), x + (y > 10 ? 4 : 0), y, 6.5, T.bond ? (OUT ? T.area4.wash ?? 16 : T.area3 ? 6 : 13) : 8, 25, true);
  if (daylight) addLight(new THREE.Color(0xbcd6ff), level.start.x + 1, H + 5, 5, 36, 22, true);       // daylight spilling over the top
  else addLight(new THREE.Color(0x6a8cff), level.start.x + 0.5, H - 2, 0.6, 7, 9);                     // deeper down, only a cold glow from the shaft above

  const seenFrom = (L, cx, cy) => {
    if (L.wash) return OUT ? (level.dim ?? 1) * dayAt(cx, cy) : 1;
    if (!space(cx, cy)) return 0;
    const key = cy * W + cx; let v = L.seen.get(key);
    if (v === undefined) {
      v = 0;
      for (const [ox, oy] of [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) if (G.clear(L.x, L.y, cx + ox, cy + oy)) v += 0.2;
      L.seen.set(key, v);
    }
    return v;
  };
  // The lights are sorted into squares NEAR blocks across, each holding the lights that can reach it, in the order they were made.
  // A point then asks only the lights near it. Asking every light of the floor for every corner of every brick made the Obsidian
  // Spire take 16 seconds to build; the light that arrives is the same.
  const NEAR = 8, NO_LIGHTS = []; let nearBy = null, nearCount = -1;
  const lightsNear = (x, y) => {
    if (nearCount !== lights.length) {
      nearCount = lights.length; nearBy = new Map();
      for (const L of lights) for (let qy = Math.floor((L.y - L.range) / NEAR); qy <= Math.floor((L.y + L.range) / NEAR); qy++) for (let qx = Math.floor((L.x - L.range) / NEAR); qx <= Math.floor((L.x + L.range) / NEAR); qx++) { const k = qy * 4096 + qx; let list = nearBy.get(k); if (!list) nearBy.set(k, list = []); list.push(L); }
    }
    return nearBy.get(Math.floor(y / NEAR) * 4096 + Math.floor(x / NEAR)) || NO_LIGHTS;
  };
  // Light arriving at a point facing a given way. wrap: lit from both sides, for flat sprites.
  const lightAt = (x, y, z, nx, ny, nz, out, wrap = false) => {
    out[0] = out[1] = out[2] = 0;
    const cx = Math.floor(x + nx * 0.3), cy = Math.floor(y + ny * 0.3);
    for (const L of lightsNear(x, y)) {
      const dx = L.x - x, dy = L.y - y, dz = L.z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > L.range) continue;
      let facing = (nx * dx + ny * dy + nz * dz) / (d || 1);
      if (wrap) facing = Math.abs(facing) * 0.7 + 0.3; else if (facing <= 0) continue;
      const v = seenFrom(L, cx, cy); if (v <= 0) continue;
      const w = d / L.range, k = L.power * facing * v * Math.pow(Math.max(0, 1 - w * w * w * w), 2) / Math.max(Math.pow(d, FALLOFF), 0.4);
      out[0] += L.r * k; out[1] += L.g * k; out[2] += L.b * k;
    }
    return out;
  };

  // ───────── bricks ─────────
  const lit = [0, 0, 0];
  const newBuckets = () => ({ rock: [], moss: [], top: [], lichen: [], cracked: [], carved: [] });
  let curZc = 1;      // which layer is being laid (paint: the cut face and the carved signs are trim, the tops of blocks floor, the rest walls)
  // The slab is kept in pieces, CHUNK blocks square, each its own mesh: only the pieces on the screen, and the pieces the lantern's
  // light reaches, are drawn. As one mesh, a big dungeon (700,000 triangles in the Painted Hills' deepest) was drawn whole every
  // frame, and again for each of the six sides of the lantern's shadow.
  const CHUNK = 16, chunks = new Map();
  const pushBrick = (buckets, side, cx, cy, cz, w, h, tint) => {
    if (buckets === stone) { const k = Math.floor(cx / CHUNK) + ',' + Math.floor(cy / CHUNK); buckets = chunks.get(k); if (!buckets) chunks.set(k, buckets = newBuckets()); }
    const sign = side === 'carved', uo = sign ? 0 : Math.floor(rand() * 64) / 64, vo = sign ? 0 : Math.floor(rand() * 64) / 64;      // a carved block shows exactly one sign
    const shape = bevelBoxTris(w - GAP, h - GAP, 1 - GAP, BEVEL);
    for (const tri of w * h > 2 ? cutTris(shape, 1.6) : shape) {
      const nn = tri.n, ax = Math.abs(nn[0]), ay = Math.abs(nn[1]), az = Math.abs(nn[2]), b = nn[1] > 0.9 && side !== 'cracked' && !sign ? buckets.top : buckets[side];
      const pm = paint ? paint[b === buckets.top ? 'floor' : sign || curZc === 1 ? 'trim' : 'wall'] : null, tt = pm ? [tint[0] * pm[0], tint[1] * pm[1], tint[2] * pm[2]] : tint;      // a coat of paint from the dungeon folk's painters (game/folk.js)
      for (const p of tri.p) {
        const x = p[0] + cx, y = p[1] + cy, z = p[2] + cz;
        const [u, v] = ax > ay && ax > az ? [z, y] : ay > az ? [x, -z] : [x, y];
        lightAt(x, y, z, nn[0], nn[1], nn[2], lit);
        b.push(x, y, z, nn[0], nn[1], nn[2], u / TEX_UNITS + uo, v / TEX_UNITS + vo, tt[0], tt[1], tt[2], lit[0], lit[1], lit[2]);
      }
    }
  };
  const stone = newBuckets(), wallBricks = secrets.map(newBuckets), wallOf = (x, y) => wallBricks[Math.max(0, secrets.findIndex((s) => s.wall.some((c) => c[0] === x && c[1] === y)))] || stone;
  const key = (x, y) => x + ',' + y;
  for (const zc of [1, 0, -1, -2]) {
    curZc = zc;
    const cells = new Set();
    for (let y = -3; y < H; y++) for (let x = -3; x < W + 3; x++) {
      if (space(x, y)) { if (zc === -2 && !openSky(x, y)) cells.add(key(x, y)); continue; }
      if (!rock(x, y)) continue;
      const inside = x >= 0 && x < W && y >= 0;
      if (zc === 1) {                                   // the cut face: the whole slab, ragged at its edges
        const out = Math.max(-x, x - (W - 1), -y, 0);
        if (inside || rand() < (out === 1 ? 0.6 : out === 2 ? 0.28 : 0.1)) cells.add(key(x, y));
      } else if (near(x, y, 1)) cells.add(key(x, y));
      else if (zc === -2 && near(x, y, 2) && rand() < 0.5) cells.add(key(x, y));
    }
    if (T.bond) {                                       // the Painted Hills: carved signs first, then bricks of this dungeon's own shape around them
      const back = zc === -2, list = [];
      const tint = (back && T.area4 && T.area4.back) || [1, 1, 1];      // area four may darken and cool the wall behind, so the path stands out from it
      const put = (side, x, y, w, h) => { const shade = (back ? 0.8 : 1) * (0.8 + rand() * 0.2), cast = [[1, 1, 1], [0.94, 0.98, 1.06], [1.06, 1.0, 0.94]][Math.floor(rand() * 3)]; const bob = bobCell.get(x + ',' + y); pushBrick(bob ? (bob.buckets || (bob.buckets = newBuckets())) : stone, side, x + w / 2, y + h / 2, zc + (rand() - 0.5) * (back ? 0.22 : 0.1), w, h, [shade * cast[0] * tint[0], shade * cast[1] * tint[1], shade * cast[2] * tint[2]]); };
      for (const k of cells) { const [x, y] = k.split(',').map(Number); if (back && G.get(x, y) === '.' && space(x, y) && T.pattern(x, y)) put('carved', x, y, 1, 1); else list.push([x, y]); }
      layBricks(BONDS[T.bond], list, space, (x, y, w, h) => { const kind = rand(); put(kind < T.mix[0] ? 'rock' : kind < T.mix[1] ? 'moss' : 'lichen', x, y, w, h); });
      continue;
    }
    const used = new Set();
    for (let y = -3; y < H; y++) for (let x = -3; x < W + 3; x++) {
      if (!cells.has(key(x, y)) || used.has(key(x, y))) continue;
      const cell = G.get(x, y), isStep = space(x, y) && cell === '=', isCrack = space(x, y) && cell === '%';
      if (space(x, y) && zc !== -2 && !isStep && !isCrack) continue;
      let w = 1, h = 1; const r = rand();
      const free = (qx, qy) => cells.has(key(qx, qy)) && !used.has(key(qx, qy)) && space(qx, qy) === space(x, y);
      const sign = zc === -2 && cell === '.' && T.pattern(x, y);       // the carved sign, on the wall behind the rooms
      if (sign) { /* one block, one sign */ } else if (r < T.wide && free(x + 1, y)) w = 2; else if (r < T.wide + T.tall && free(x, y + 1)) h = 2;
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) used.add(key(x + dx, y + dy));
      const back = zc === -2, shade = (back ? 0.8 : 1) * (0.84 + rand() * 0.16);
      const cast = [[1, 1, 1], [0.95, 0.98, 1.05], [1.04, 1.0, 0.96]][Math.floor(rand() * 3)];
      const kind = rand(), side = sign ? 'carved' : kind < T.mix[0] ? 'rock' : kind < T.mix[1] ? 'moss' : 'lichen';
      pushBrick(stone, side, x + w / 2, y + h / 2, zc + (rand() - 0.5) * (back ? 0.2 : 0.07), w, h, [shade * cast[0], shade * cast[1], shade * cast[2]]);
    }
  }
  // steps and the secret wall fill their cells on the three near layers
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = G.get(x, y);
    if (c === '=') for (const zc of [1, 0, -1]) pushBrick(stone, 'rock', x + 0.5, y + 0.25, zc + (rand() - 0.5) * 0.05, 1, 0.5, [0.95, 0.95, 0.98]);
    if (c === '%') for (const zc of [1, 0, -1]) pushBrick(wallOf(x, y), 'cracked', x + 0.5, y + 0.5, zc + (rand() - 0.5) * 0.1, 1, 1, [0.86, 0.84, 0.88]);
  }

  const stoneMat = (name, extra = {}) => takesBakedLight(new THREE.MeshStandardMaterial({
    map: pixelTex(`blocks/${name}.png`), normalMap: pixelTex(`blocks/${name}_n.png`, { srgb: false }),
    normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.92, metalness: 0, vertexColors: true, ...extra,
  }), true);
  const tex = (kind) => (T.tex ? `${T.tex}_${kind}` : kind === 'rock' ? 'rock' : `rock_${kind}`);
  const mats = {
    rock: stoneMat(tex('rock')), moss: stoneMat(tex('moss')), top: stoneMat(tex('top')), cracked: stoneMat(tex('cracked')), carved: stoneMat(tex('carved')),
    lichen: stoneMat(tex('lichen'), { emissiveMap: pixelTex(`blocks/${tex('lichen')}_e.png`), emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 3.2 }),
  };
  const meshFrom = (buckets, parent) => {
    for (const [name, data] of Object.entries(buckets)) {
      if (!data.length) continue;
      const buf = new THREE.InterleavedBuffer(new Float32Array(data), 14), geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.InterleavedBufferAttribute(buf, 3, 0));
      geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(buf, 3, 3));
      geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(buf, 2, 6));
      geo.setAttribute('color', new THREE.InterleavedBufferAttribute(buf, 3, 8));
      geo.setAttribute('baked', new THREE.InterleavedBufferAttribute(buf, 3, 11));
      const mesh = new THREE.Mesh(geo, mats[name]); mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; parent.add(mesh);      // stone stays where it is built: nothing to work out each frame
    }
  };
  for (const piece of chunks.values()) meshFrom(piece, group);
  for (const b of bobs) if (b.buckets) { b.group = new THREE.Group(); meshFrom(b.buckets, b.group); group.add(b.group); }
  if (V) {                                                 // a visit: the houses' bricks, lit the same way as the stone round them
    const flatMats = new Map(), seen = [0, 0, 0];
    for (const [name, data] of V.bricks.buckets) {
      const n = data.length / 11, out = new Float32Array(n * 14), geo = new THREE.BufferGeometry();
      for (let i = 0; i < n; i++) { const a = i * 11; out.set(data.subarray ? data.subarray(a, a + 11) : data.slice(a, a + 11), i * 14); lightAt(data[a], data[a + 1], data[a + 2], data[a + 3], data[a + 4], data[a + 5], seen); out.set(seen, i * 14 + 11); }
      const buf = new THREE.InterleavedBuffer(out, 14);
      geo.setAttribute('position', new THREE.InterleavedBufferAttribute(buf, 3, 0)); geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(buf, 3, 3)); geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(buf, 2, 6));
      geo.setAttribute('color', new THREE.InterleavedBufferAttribute(buf, 3, 8)); geo.setAttribute('baked', new THREE.InterleavedBufferAttribute(buf, 3, 11));
      if (name.startsWith('#') && !flatMats.has(name)) flatMats.set(name, takesBakedLight(new THREE.MeshStandardMaterial({ color: name, vertexColors: true, roughness: 0.9 }), true));
      const mesh = new THREE.Mesh(geo, name.startsWith('#') ? flatMats.get(name) : stoneMat(name)); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
    }
  }
  const secretWalls = wallBricks.map((b) => { const g = new THREE.Group(); meshFrom(b, g); group.add(g); return g; });       // one for each hidden room, taken away when it is broken down

  // ───────── props: every piece is gathered by material and joined into one mesh each ─────────
  const batches = new Map();
  const add = (mat, geo, x, y, z, rot) => {
    const m = new THREE.Matrix4();
    if (rot) m.makeRotationFromEuler(rot);
    m.setPosition(x, y, z);
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(geo.applyMatrix4(m));
  };
  const capTex = pixelTex('props/cap.png');
  const capMats = {}, stemMats = {}, gemMats = {};
  for (const [name, c] of Object.entries(GLOW)) {
    capMats[name] = takesBakedLight(new THREE.MeshStandardMaterial({ map: capTex, color: c.clone().multiplyScalar(0.55), emissive: c, emissiveMap: capTex, emissiveIntensity: 1.15, roughness: 0.7 }), true);
    stemMats[name] = takesBakedLight(new THREE.MeshStandardMaterial({ color: 0xd9d0c2, emissive: c, emissiveIntensity: 0.32, roughness: 0.9 }), true);
    gemMats[name] = takesBakedLight(new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.35), emissive: c, emissiveIntensity: 1.7, roughness: 0.22, flatShading: true }), true);
  }
  const propRock = takesBakedLight(new THREE.MeshStandardMaterial({ map: mats.rock.map, normalMap: mats.rock.normalMap, roughness: 0.92, color: 0xd8d4e0 }), true);
  const rope = takesBakedLight(new THREE.MeshStandardMaterial({ color: 0xb89a62, roughness: 1 }), true);
  const wood = takesBakedLight(new THREE.MeshStandardMaterial({ color: 0x8f6034, roughness: 1 }), true);

  for (const d of level.decor) {
    if (d.kind === 'mushrooms') for (let i = 0; i < d.count; i++) {
      const size = d.size * (0.55 + rand() * 0.75), stemW = size > 1.4 ? 3 : 2, stemH = Math.round((3 + rand() * 4) * size);
      const capW = Math.round((6 + rand() * 3) * size), capH = Math.max(2, Math.round(2.4 * size)), topW = Math.max(2, Math.round(capW * 0.55)), topH = Math.max(1, capH - 1);
      const x = d.x + (rand() - 0.5) * (0.35 + d.count * 0.22), z = d.z + (rand() - 0.5) * 0.6, lean = new THREE.Euler((rand() - 0.5) * 0.2, rand() * Math.PI, (rand() - 0.5) * 0.25);
      add(stemMats[d.color], new THREE.BoxGeometry(px(stemW), px(stemH), px(stemW)), x, d.y + px(stemH) / 2, z, lean);
      add(capMats[d.color], pixelBox(px(capW), px(capH), px(capW), 16, rand), x, d.y + px(stemH) + px(capH) / 2, z, lean);
      add(capMats[d.color], pixelBox(px(topW), px(topH), px(topW), 16, rand), x, d.y + px(stemH + capH) + px(topH) / 2, z, lean);
    }
    if (d.kind === 'crystals') for (let i = 0; i < d.count; i++) {
      const h = d.size * (0.5 + rand() * 0.9), r = d.size * (0.09 + rand() * 0.07), dir = d.hanging ? -1 : 1;
      const x = d.x + (rand() - 0.5) * d.size * 0.9, z = d.z + (rand() - 0.5) * d.size * 0.6;
      const rot = new THREE.Euler((rand() - 0.5) * 0.8 + (d.hanging ? Math.PI : 0), rand() * Math.PI, (rand() - 0.5) * 0.9);
      const body = new THREE.CylinderGeometry(r * 0.62, r, h * 0.72, 4, 1).translate(0, h * 0.36, 0), tip = new THREE.ConeGeometry(r * 0.62, h * 0.28, 4, 1).translate(0, h * 0.86, 0);
      add(gemMats[d.color], body, x, d.y, z, rot); add(gemMats[d.color], tip, x, d.y, z, rot);
      void dir;
    }
  }
  // stone teeth hanging from roofs and standing at the edges of floors
  const tooth = (x, y, z, dir, big) => {
    let at = y, w = (big ? 5 : 3) + Math.floor(rand() * 3);
    while (w >= 2) {
      const h = 2 + Math.floor(rand() * (big ? 5 : 3));
      add(propRock, pixelBox(px(w), px(h), px(w), 64, rand), x + px(Math.round((rand() - 0.5) * 2)), at + dir * px(h) / 2, z);
      at += dir * px(h); w -= 2 + Math.floor(rand() * 2);
    }
  };
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    if (!space(x, y) || G.get(x, y) !== '.') continue;
    if (rock(x, y + 1) && y + 1 < H && rand() < 0.5) tooth(x + 0.2 + rand() * 0.6, y + 1, -1.2 + rand() * 2.5, -1, true);
    if (rock(x, y - 1) && rand() < 0.2) tooth(x + 0.2 + rand() * 0.6, y, rand() < 0.6 ? -1.3 + rand() * 0.25 : 1.15 + rand() * 0.2, 1, false);
  }
  // ── what this kind of dungeon adds: figures, growths, crystals in the rock, webs ──
  const box = (mat, w, h, d, x, y, z, rot) => add(mat, pixelBox(w, h, d, 64, rand), x, y, z, rot);
  for (const [x, y] of statues) {                          // a stone figure on a plinth, against the back wall; some have lost their head
    const s = 0.92 + trand() * 0.22, cx = x + 0.5, z = -1.05, headless = trand() < 0.3, part = (w, h, d, ox, oy, oz = 0, rot) => box(propRock, w * s, h * s, d * s, cx + ox * s, y + oy * s, z + oz, rot);
    part(0.84, 0.2, 0.6, 0, 0.1); part(0.64, 0.12, 0.46, 0, 0.26);
    part(0.2, 0.52, 0.22, -0.13, 0.58); part(0.2, 0.52, 0.22, 0.13, 0.58);
    part(0.5, 0.5, 0.28, 0, 1.09);
    part(0.15, 0.5, 0.2, -0.34, 1.06); part(0.15, 0.5, 0.2, 0.34, 1.06);
    if (headless) part(0.28, 0.26, 0.26, 0.62, 0.13, 0.1, new THREE.Euler(0, 0.5, 0.4));
    else { part(0.3, 0.3, 0.3, 0, 1.5); part(0.07, 1.5, 0.07, 0.48, 0.95, 0.12); }
  }
  for (const [x, y] of idols) {                            // a small effigy of whatever rules here, with eyes that glow
    const cx = x + 0.5 + (trand() - 0.5) * 0.3, z = -0.95 - trand() * 0.2, eye = gemMats[T.idolGlow || 'teal'];
    box(propRock, 0.6, 0.3, 0.46, cx, y + 0.15, z); box(propRock, 0.48, 0.34, 0.4, cx, y + 0.47, z); box(propRock, 0.36, 0.3, 0.34, cx, y + 0.79, z);
    for (const sx of [-1, 1]) add(eye, new THREE.BoxGeometry(px(1.5), px(1.5), px(1)), cx + sx * 0.09, y + 0.82, z + 0.18);
    if (T.idol === 'beetle') for (const sx of [-1, 1]) box(propRock, 0.08, 0.3, 0.08, cx + sx * 0.14, y + 1.04, z, new THREE.Euler(0, 0, -sx * 0.5));
    if (T.idol === 'spider') for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) box(propRock, 0.36, 0.05, 0.05, cx + sx * 0.38, y + 0.42 + k * 0.15, z, new THREE.Euler(0, 0, sx * (0.5 - k * 0.22)));
  }
  // things that hang from the roof: roots, vines with leaves, single threads of web
  const leaf = takesBakedLight(new THREE.MeshStandardMaterial({ color: 0x4f9a4a, emissive: 0x2a7a3a, emissiveIntensity: 0.25, roughness: 1 }), true);
  const vineMat = takesBakedLight(new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 1 }), true), threadMat = takesBakedLight(new THREE.MeshStandardMaterial({ color: 0xb8b2c8, roughness: 1 }), true);
  const hang = (x, y, mat, most, leaves, thin) => {
    const back = trand() < 0.65; let cx = x + 0.15 + trand() * 0.7, cy = y + 1; const z = back ? -1.3 + trand() * 0.35 : 0.95 + trand() * 0.3, w = px(thin ? 1 : 1 + Math.floor(trand() * 2));
    const reach = Math.min(most, Math.max(0.4, downFrom(x, y) - (back ? 0.4 : 1.2))) * (0.35 + trand() * 0.65);
    for (let done = 0; done < reach;) {
      const seg = thin ? reach : Math.min(reach - done + 0.01, 0.22 + trand() * 0.3);
      add(mat, new THREE.BoxGeometry(w, seg, w), cx, cy - seg / 2, z); cy -= seg; done += seg; cx += thin ? 0 : (trand() - 0.5) * 0.14;
      if (leaves && trand() < 0.55) add(leaf, new THREE.BoxGeometry(px(3), px(2), px(2)), cx + (trand() < 0.5 ? -1 : 1) * px(2), cy + 0.05, z);
    }
  };
  for (const [x, y] of ceilings) {
    if (y + 1 >= H) continue;
    if (T.roots && trand() < T.roots) hang(x, y, wood, 1.8, false, false);
    if (T.vines && trand() < T.vines) hang(x, y, vineMat, 3.2, true, false);
    if (T.threads && trand() < T.threads) hang(x, y, threadMat, 3.5, false, true);
  }
  // bracket fungus up the back wall, glowing faintly
  if (T.shelves) for (const [x, y] of spread(grounds.filter(([gx, gy]) => upFrom(gx, gy) >= 2), T.shelves, 3)) {
    const color = ['lime', 'teal', 'gold'][Math.floor(trand() * 3)], n = 2 + Math.floor(trand() * 2);
    for (let k = 0; k < n; k++) add(capMats[color], pixelBox(0.36 + trand() * 0.4, px(2), 0.34, 16, rand), x + 0.5 + (trand() - 0.5) * 0.5, y + 0.75 + k * 0.32 + trand() * 0.1, -1.36);
  }
  // crystals growing out of the cut face of the rock
  if (T.veins) {
    const faces = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (!space(x, y) && near(x, y, 1)) faces.push([x, y]);
    for (const [x, y] of spread(faces, T.veins, 5)) {
      const color = T.veinColors[Math.floor(trand() * T.veinColors.length)];
      for (let k = 0; k < 3 + Math.floor(trand() * 3); k++) {
        const len = 0.18 + trand() * 0.3, r = 0.05 + trand() * 0.04, rot = new THREE.Euler(Math.PI / 2 + (trand() - 0.5) * 1.1, 0, (trand() - 0.5) * 1.1);
        add(gemMats[color], new THREE.ConeGeometry(r, len, 4, 1).translate(0, len / 2, 0), x + 0.2 + trand() * 0.6, y + 0.2 + trand() * 0.6, 1.46, rot);
      }
    }
  }
  // webs across the corners
  if (T.cobwebs) {
    const webMat = new THREE.MeshBasicMaterial({ map: cobwebTex(), transparent: true, depthWrite: false, color: 0x6f6a86, side: THREE.DoubleSide, forceSinglePass: true });
    for (const [x, y] of ceilings) for (const side of [-1, 1]) {
      if (!rock(x + side, y) || trand() > T.cobwebs) continue;
      const size = 1.0 + trand() * 1.0, front = trand() < 0.3;
      add(webMat, new THREE.PlaneGeometry(size, size), x + 0.5 + side * (0.5 - size / 2), y + 1 - size / 2, front ? 1.05 + trand() * 0.3 : -1.44, new THREE.Euler(0, side < 0 ? 0 : Math.PI, 0));
    }
  }

  const frames = [];                                         // what the scenery wants done every frame (lightning, whirlwinds): functions of the time
  // The way down to the next floor: a black hole at the foot of its ladder, in every dungeon. It stands in front of the
  // rock, so whoever climbs down goes into it and is gone.
  for (const s of level.stops) if (s.type === 'exit' && !joined) {
    const g2 = new THREE.Group(), basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, fog: false, ...o }), fireM = basic(0xffb050);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.72, 18, 12).scale(1, 1, 0.3), basic(0x000000));
    const fire = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.06, 6, 32), fireM), glow = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 6, 32), basic(0x9a50ff, { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 6, 36), basic(0xc8a0ff));      // a bright edge round the dark: without it the hole is lost against dark rock from far off
    fire.rotation.x = 1.25; glow.rotation.x = 1.3; g2.add(ball, rim, fire, glow);
    const bits = []; for (let k = 0; k < 12; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), fireM); g2.add(m); bits.push([m, k * 0.524, 0.6 + (k % 5) * 0.18]); }
    const fy = s.standAt ? s.standAt[1] : s.y, fx = Math.floor(s.x), clear = ![[-1, 0], [1, 0], [-1, 1], [1, 1]].some(([dx, dy]) => rock(fx + dx, fy + dy));      // open air round the foot of the ladder (floating land): the hole can stand where the ladder is
    g2.position.set(s.x, fy + 0.6, clear ? 0.45 : 1.9); if (!clear) g2.scale.setScalar(0.56); group.add(g2);      // in front of the rock it stands nearer the eye, so it is drawn smaller to look the same size      // just a little wider than the ladder group.add(g2);
    frames.push((t) => { fire.rotation.z = t * 1.4; glow.rotation.z = -t * 0.7; for (const [m, a, sp] of bits) { const f = 1 - ((t * 0.3 * sp + a) % 1), rad = 0.6 + f * 0.7, ang = a + t * 3 * sp; m.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.5, Math.sin(ang) * rad * 0.3); } });
  }
  if (bobs.length) frames.push((t) => { for (const b of bobs) { b.dy = Math.sin(t * b.speed + b.phase) * b.amp; if (b.group) b.group.position.y = b.dy; } });
  if (furnish) furnish({ add, box, propRock, wood, rope, capMats, gemMats, group, takesBakedLight, onFrame: (fn) => frames.push(fn), bobs, who });
  if (V) {                                                 // windows and lanterns of the little houses: they shine by themselves
    const glassMats = new Map();
    for (const g of V.glass) { if (!glassMats.has(g.color)) glassMats.set(g.color, takesBakedLight(new THREE.MeshStandardMaterial({ color: new THREE.Color(g.color).multiplyScalar(0.35), emissive: new THREE.Color(g.color), emissiveIntensity: 1.05, roughness: 0.3 }), true)); add(glassMats.get(g.color), new THREE.BoxGeometry(g.w, g.h, g.d), g.x, g.y, g.z); }
  }

  // rope ladders, one for each upright run of ladder cells
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    if (!G.ladder(x, y) || G.ladder(x, y - 1)) continue;
    let top = y; while (G.ladder(x, top + 1)) top++;
    if ((level.feats || []).some((f) => f.lift && f.x === x && f.y <= top && f.top >= y)) continue;       // a way up that is no ladder (a whirlwind, a beam of light): its own scenery draws it
    const hi = top + 1 >= H ? H + 1.2 : top + 1, lo = y + 0.05, lx = x + 0.5, lz = -0.55;
    for (const dx of [-0.3, 0.3]) add(rope, new THREE.BoxGeometry(px(1), hi - lo, px(1)), lx + dx, (hi + lo) / 2, lz);
    for (let ry = lo + 0.3; ry < hi; ry += 0.5) add(wood, new THREE.BoxGeometry(0.66, px(1), px(1.5)), lx, ry, lz);
  }
  for (const [mat, list] of batches) {
    const geo = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
    const pos = geo.attributes.position, nor = geo.attributes.normal, baked = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { lightAt(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i), lit); baked.set(lit, i * 3); }
    geo.setAttribute('baked', new THREE.BufferAttribute(baked, 3));
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = !mat.transparent; mesh.receiveShadow = !mat.transparent; group.add(mesh);
  }

  // ───────── soft glows, daylight, drifting motes ─────────
  const haloTex = softTex('fx/halo.png'), haloSprites = [];
  for (const h of halos) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: h.color?.isColor ? h.color : GLOW[h.color] ?? new THREE.Color(h.color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.09 }));
    s.position.set(h.x, h.y, h.z); s.scale.setScalar(h.size); group.add(s);
    haloSprites.push({ s, phase: rand() * 6.28, speed: 0.5 + rand() * 0.5 });
  }
  (V ? V.halos : []).forEach((h, i) => {         // a soft glow round each lamp of a visit (not part of the dungeon's own dice)
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(h.color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.09 }));
    s.position.set(h.x, h.y, h.z); s.scale.setScalar(h.size); group.add(s); haloSprites.push({ s, phase: i * 1.9, speed: 0.6 + (i % 3) * 0.1 });
  });
  const sx = level.start.x + 1;
  const sun = new THREE.SpotLight(0xbcd6ff, daylight ? 320 : 0, 0, 0.2, 0.85, 2);
  sun.position.set(sx, H + 6, 0.6); sun.target.position.set(sx + 0.2, H - 9, 0);
  sun.castShadow = daylight; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.002;
  sun.shadow.autoUpdate = false; let sunTurn = 0;            // daylight shadows hardly move: redraw them now and then
  group.add(sun, sun.target);
  const rayTex = softTex('fx/ray.png'), rays = [];
  for (const [dx, dz, w, o] of [[0, 0.3, 1.9, 0.3], [0.25, -0.5, 1.5, 0.22], [-0.2, 0.9, 1.3, 0.16]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 11), new THREE.MeshBasicMaterial({ map: rayTex, color: new THREE.Color(0.55, 0.75, 1.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: o, side: THREE.DoubleSide, forceSinglePass: true }));
    m.position.set(sx + dx, H - 4.5, dz); m.visible = daylight; group.add(m); rays.push({ m, o });
  }
  const DAY = OUT ? { ambient: [0.07, 0.26], fill: [0.04, 0.24] } : null, ambient = new THREE.AmbientLight(T.ambient, OUT ? DAY.ambient[1] : 0.3); group.add(ambient);
  const fill = new THREE.DirectionalLight(T.fill, OUT ? DAY.fill[1] : 0.28); fill.position.set(-4, 8, 12); group.add(fill);
  // light falling through cracks in the roof
  for (const [x, y] of beams) {
    const tall = downFrom(x, y) + 0.6;
    for (const [dx, dz, w, o] of [[0, 0.25, 1.5, 0.26], [0.2, -0.4, 1.1, 0.16]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, tall), new THREE.MeshBasicMaterial({ map: rayTex, color: T.beams.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: o, side: THREE.DoubleSide, forceSinglePass: true }));
      m.position.set(x + 0.5 + dx, y + 1.1 - tall / 2, dz); m.rotation.z = (trand() - 0.5) * 0.16; group.add(m); rays.push({ m, o });
    }
  }
  // wet patches that catch the lantern, and water dripping into them
  const drips = [];
  if (puddles.length) {
    const wet = new THREE.MeshStandardMaterial({ map: haloTex, color: 0x101c2c, roughness: 0.05, metalness: 0.35, transparent: true, opacity: 0.85, depthWrite: false });
    const drop = new THREE.MeshBasicMaterial({ color: 0x9fd8ff });
    for (const [x, y] of puddles) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9 + trand() * 0.8, 1.3 + trand() * 0.5), wet); m.rotation.x = -Math.PI / 2; m.position.set(x + 0.5, y + 0.03, 0.05 + trand() * 0.3); m.receiveShadow = true; group.add(m);
      const tall = upFrom(x, y), d = new THREE.Mesh(new THREE.BoxGeometry(px(1), px(3), px(1)), drop); group.add(d);
      drips.push({ d, x: x + 0.3 + trand() * 0.4, top: y + tall, tall, z: m.position.z, phase: trand(), speed: 0.35 + trand() * 0.3 });
    }
  }
  // mist lying along the floors
  const mists = [];
  if (T.mist && grounds.length) for (let i = 0; i < Math.min(16, Math.ceil(grounds.length / 6)); i++) {
    const [x, y] = grounds[Math.floor(trand() * grounds.length)];
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: T.mist.color, transparent: true, depthWrite: false, opacity: 0 }));
    s.scale.set(5 + trand() * 4, 1.3 + trand() * 1.0, 1); s.position.set(x + 0.5, y + 0.45 + trand() * 0.5, trand() < 0.5 ? 0.75 : -0.9); group.add(s);
    mists.push({ s, x: x + 0.5, phase: trand() * 6.28, speed: 0.07 + trand() * 0.1, o: T.mist.opacity * (0.6 + trand() * 0.7) });
  }

  const N = 260, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), seed = new Float32Array(N * 3);
  const tints = T.motes ? T.motes.map((c) => new THREE.Color(c)) : [GLOW.teal, GLOW.violet, GLOW.pink, GLOW.cyan, new THREE.Color(0xfff0c0)];
  for (let i = 0; i < N; i++) {
    let x, y; do { x = rand() * W; y = rand() * H; } while (!space(Math.floor(x), Math.floor(y)));
    pos.set([x, y, -1.4 + rand() * 2.9], i * 3);
    const c = tints[Math.floor(rand() * tints.length)]; col.set([c.r, c.g, c.b], i * 3);
    seed.set([rand(), 0.5 + rand(), 0.05 + rand() * 0.09], i * 3);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  moteGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  const motes = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 seed; attribute vec3 color; uniform float uTime, uScale; varying vec3 vColor; varying float vTw;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * seed.y * 0.31 + seed.x * 6.28) * 0.4; p.y += sin(uTime * seed.y * 0.23 + seed.x * 17.0) * 0.4; p.z += cos(uTime * seed.y * 0.27 + seed.x * 3.0) * 0.25;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = seed.z * uScale / -mv.z;
        vTw = 0.45 + 0.55 * sin(uTime * seed.y * 1.7 + seed.x * 40.0); vColor = color;
      }`,
    fragmentShader: `varying vec3 vColor; varying float vTw; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vColor * 1.6, pow(max(0.0, 1.0 - d), 2.0) * vTw); }`,
  });
  const points = new THREE.Points(moteGeo, motes); points.frustumCulled = false; group.add(points);

  return {
    group, size: { w: W, h: H }, village: V ? V.info : null, centre: new THREE.Vector3(W / 2, H / 2 + 0.5, 0), secretWalls,
    // light for a flat sprite standing at a point
    // throw the whole floor away when the adventurer goes down to the next
    dispose() { group.traverse((o) => { if (o.isLight && o.shadow && o.shadow.map) o.shadow.map.dispose(); if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); }); if (group.parent) group.parent.remove(group); },
    // outdoors: how much daylight there is where somebody stands (1 under the sky, near 0 deep in a tunnel), and the light of the whole scene set to match
    daylightAt: OUT ? (x, y) => (level.dim ?? 1) * dayAt(Math.floor(x), Math.floor(y)) : null, openSky: OUT && skyFrom.some((v) => v < H), skyTint: OUT ? ((level.storm && T.area4.stormSky) || T.area4.sky || [0, 0x8accf0])[1] : null,
    setDay(k) { if (!OUT) return; ambient.intensity = DAY.ambient[0] + (DAY.ambient[1] - DAY.ambient[0]) * k; fill.intensity = DAY.fill[0] + (DAY.fill[1] - DAY.fill[0]) * k; },
    spriteLight(x, y, out) {
      lightAt(x, y, 0.05, 0, 0, 1, out, true);
      const k = 0.7 / (1 + 0.3 * Math.max(out[0], out[1], out[2]));       // strong glows are softened, as the lantern is
      out[0] *= k; out[1] *= k; out[2] *= k;
      return out;
    },
    hero: who,
    bobAt(x, y) { for (const b of bobs) if (x >= b.x0 - 0.1 && x <= b.x1 + 1.1 && y > b.top - 0.4 && y < b.top + 1.8) return b.dy; return 0; },
    update(t, viewHeightPx, fovDeg, cam = null) {
      if (daylight && sunTurn++ % 6 === 0) sun.shadow.needsUpdate = true;
      for (const h of haloSprites) h.s.material.opacity = 0.09 * (0.82 + 0.18 * Math.sin(t * h.speed + h.phase));
      rays.forEach(({ m, o }, i) => { m.material.opacity = o * (0.8 + 0.2 * Math.sin(t * 0.4 + i * 2.1)); });
      for (const m of mists) { m.s.position.x = m.x + Math.sin(t * m.speed + m.phase) * 2.2; m.s.material.opacity = m.o * (0.7 + 0.3 * Math.sin(t * 0.31 + m.phase * 2)); }
      for (const q of drips) { const f = (t * q.speed + q.phase) % 1, fall = Math.min(1, f * 1.6); q.d.position.set(q.x, q.top - fall * fall * q.tall, q.z); q.d.visible = f < 0.62; }
      for (const f of frames) f(t, cam);                    // cam: the camera, for scenery that drifts with the view (stars in layers, shooting stars)
      motes.uniforms.uTime.value = t;
      motes.uniforms.uScale.value = viewHeightPx / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2));
    },
  };
}
