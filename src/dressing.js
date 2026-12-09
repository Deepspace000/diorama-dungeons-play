// How a settled dungeon's mouth is dressed, in chunky voxel blocks like everything else in the town.
// Always (once settled): wild flowers on the lawn, a leafy garland along the lintel, a tall banner on one side with bunting
// running to it, and a lantern post on the other. Then one more thing for each decoration bought (src/game/decor.js):
//   1 flower beds, 2 hanging baskets, 3 clipped bushes, 4 benches and lamps, 5 a fountain, 6 a statue, 7 a flower arch.
// Each dungeon has its own colours (PALETTE): two or three bloom colours that suit its ground, one contrasting accent.
// The dungeon's own glow is never touched. Everything is merged into one mesh per surface, and lit like the rest of the town.
// Layout: u runs across the doorway, v outwards from it. The way in (|u| under half the door) stays clear, and so does
// the ground right at the doorway, for whatever is built there (gates, walls, a tower); things go to the flanks and the front lawn.
import * as THREE from 'three';
import { rng } from './sim/rng.js';

const GREEN = [0.43, 0.68, 0.29], LEAFY = [0.3, 0.55, 0.26], TWIG = [0.5, 0.34, 0.22], CREAM = [1, 0.96, 0.86], GOLD = [1.2, 0.92, 0.2], SOIL = [0.34, 0.22, 0.14];
const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const lift = (t, k) => t.map((c) => c + (1 - c) * k), shade = (t, k) => t.map((c) => c * k), mix = (a, b, k) => a.map((c, i) => c + (b[i] - c) * k);

// bloom: three colours that sit well on the ground; accent: one that stands out; ground: roughly the ground colour, for the bed edging
export const PALETTE = {
  1: { bloom: ['#bff8ee', '#7cf0d0', '#ffd6a0'], accent: '#ff8a70', ground: '#3d7d6a' },       // Glowcap Hollow
  2: { bloom: ['#fff0c8', '#ffe27a', '#ffb4c8'], accent: '#5ad0c8', ground: '#4a8a3a' },       // Mossback Burrow
  3: { bloom: ['#e8d8ff', '#ff9ac0', '#fff0c8'], accent: '#ffd23c', ground: '#4a8a3a' },       // Dusk Depths
  4: { bloom: ['#fff0c8', '#d8b4ff', '#ff8ab8'], accent: '#c8f070', ground: '#4a8a3a' },       // Spinner's Deep
  5: { bloom: ['#fff0c8', '#ffb0d0', '#c8f08c'], accent: '#ff9a50', ground: '#4a8a3a' },       // Sporefall
  6: { bloom: ['#ffffff', '#ff5a8a', '#ffc4d0'], accent: '#58c89c', ground: '#f4a4b8' },       // Rosestone Cellars
  7: { bloom: ['#ffffff', '#74bcec', '#ffb488'], accent: '#ff6a7a', ground: '#ffcca0' },       // Peachstone Steps
  8: { bloom: ['#ff8c74', '#fff0c8', '#ffd23c'], accent: '#ff5a7a', ground: '#74dccc' },       // Turquoise Cistern
  9: { bloom: ['#5a7ce0', '#fff0c8', '#ffd23c'], accent: '#ffffff', ground: '#f0a058' },       // Orange Kilns
  10: { bloom: ['#f4e468', '#ffffff', '#8a5cd8'], accent: '#ff8aa8', ground: '#c8a8f0' },      // Lilac Vaults
  11: { bloom: ['#8c5cd8', '#ffffff', '#ff9a3c'], accent: '#ff6a9a', ground: '#ecd868' },      // Citrine Keep
};
// kind: 'town' (mouth faces south), 'hollow' (Glowcap Hollow, faces east) or 'hills' (the Painted Hills mouths, south)
const MARK = { town: { lintelY: 2.2, half: 0.8, lv: 0.16, v0: 0.1 }, hollow: { lintelY: 2.2, half: 0.8, lv: 0.16, v0: 0.1 }, hills: { lintelY: 2.9, half: 1.25, lv: 0.42, v0: 0.95 } };
export const markKind = (site) => (site.id === 'cave' ? 'hollow' : site.area >= 2 ? 'hills' : 'town');

// Builds the dressing for one dungeon with the first `owned` decorations. Returns a group, added to root.
export function settledMark(root, site, kind, dungeon, owned, Bricks) {
  root.updateMatrixWorld(true);
  const at = site.at, K = MARK[kind], faceX = kind === 'hollow', SEED = Math.round(at.x * 31 + at.z * 7), B = new Bricks(rng(SEED + 5));
  let R = rng(SEED);
  const ox = faceX ? at.x - 0.36 : at.x, oz = faceX ? at.z : at.z - 0.16;           // the middle of the doorway, on its outer face
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), cells = new Map();
  const gnd = (x, z) => {                                                            // the top of the ground in this cell, found once per cell
    const k = Math.floor(x) + ',' + Math.floor(z); if (cells.has(k)) return cells.get(k);
    ray.set(new THREE.Vector3(Math.floor(x) + 0.5, 60, Math.floor(z) + 0.5), down);
    const all = ray.intersectObject(root, true).filter((h) => h.object.visible && h.object.isMesh && !h.object.material.transparent), hit = all.find((h) => h.point.y < at.y - 0.25);
    const y = hit ? hit.point.y : 0; cells.set(k, y); tops.set(k, all.length ? all[0].point.y : y); return y;
  };
  const tops = new Map();
  const world = (u, v) => (faceX ? [ox + v, oz + u] : [ox + u, oz + v]);
  const g = (u, v) => { const [x, z] = world(u, v); return gnd(x, z); };
  const put = (mat, u, y, v, w, h, d, tint, o = {}) => { const [x, z] = world(u, v); if (faceX) [w, d] = [d, w]; B.add(mat, x, y, z, w, h, d, { bevel: 0.035, tint, ...o }); };
  const dim = (t, lo = 0.88) => { const k = lo + R() * (1 - lo); return [t[0] * k, t[1] * k, t[2] * k]; };
  const lf = (u, y, v, w, h, d, t, o) => put(t.fol ? 'leaves' : 'leaves_pale', u, y, v, w, h, d, t.fol ? t.slice() : t, o);
  const FOL = (k = 0.9) => { const m = k + (R() - 0.5) * 0.14; const t = [m * 0.96, m, m * 0.9]; t.fol = true; return t; };
  const stone = (u, y, v, w, h, d, t = [1.2, 1.15, 1.1], o) => put('rock', u, y, v, w, h, d, t, o);
  const glowy = (c) => c.map((x) => x * 1.5);

  const P = PALETTE[dungeon] || PALETTE[2], BL = P.bloom.map(hex), ACC = hex(P.accent), GRD = hex(P.ground), EDGE = mix(lift(GRD, 0.5), [1, 0.93, 0.78], 0.45).map((x) => x * 1.55);
  const ALL = [...BL, ACC], h = K.half, V0 = K.v0, lampMat = '#ffd27a';
  const U = (a) => h + a;                                                          // an offset clear of the doorway, on the right (use -U for the left)
  const taken = [];                                                                  // [u, v, radius] of everything that has a place, bought or not, so wild flowers never move

  // a flat footprint: the highest ground under it, with a skirt of stone down to the lowest so nothing hangs in the air
  const stand = (u, v, w, d) => {
    let lo = 1e9, hi = -1e9; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const y = g(u + a * w / 2, v + b * d / 2); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    return [lo, hi];
  };
  const plinth = (u, v, w, d, t = EDGE) => { const [lo, hi] = stand(u, v, w, d); if (hi - lo > 0.04) stone(u, (lo + hi) / 2 - 0.02, v, w, hi - lo + 0.1, d, shade(t, 0.9), { plain: true }); return hi; };

  // ── flowers ──
  const bloom = (u, v, sp, col, ht, sz = 1, y0 = g(u, v) - 0.02) => {
    const c = glowy(dim(col, 0.92)), Y = (a) => y0 + a;
    lf(u, Y(ht / 2), v, 0.07 * sz, ht, 0.07 * sz, dim(GREEN), { plain: true });
    lf(u + 0.13 * sz, Y(ht * 0.34), v, 0.2 * sz, 0.07, 0.11 * sz, dim(LEAFY), { plain: true }); lf(u - 0.12 * sz, Y(ht * 0.5), v + 0.03, 0.18 * sz, 0.07, 0.1 * sz, dim(LEAFY), { plain: true });
    if (sp === 'daisy') { lf(u, Y(ht + 0.05), v, 0.46 * sz, 0.08, 0.17 * sz, c); lf(u, Y(ht + 0.05), v, 0.17 * sz, 0.08, 0.46 * sz, c); lf(u, Y(ht + 0.05), v, 0.28 * sz, 0.09, 0.28 * sz, lift(c, 0.08)); lf(u, Y(ht + 0.12), v, 0.15 * sz, 0.08, 0.15 * sz, GOLD); }
    else if (sp === 'tulip') { lf(u, Y(ht + 0.1), v, 0.25 * sz, 0.22, 0.25 * sz, c); lf(u, Y(ht + 0.25), v, 0.32 * sz, 0.1, 0.32 * sz, lift(c, 0.14)); lf(u, Y(ht + 0.31), v, 0.14 * sz, 0.06, 0.14 * sz, shade(c, 0.7)); }
    else if (sp === 'spike') for (let k = 0; k < 4; k++) lf(u + (k % 2 ? 0.02 : -0.02), Y(ht - 0.08 + k * 0.14), v, (0.26 - k * 0.04) * sz, 0.15, (0.26 - k * 0.04) * sz, k % 2 ? lift(c, 0.15) : c);
    else if (sp === 'cosmos') { lf(u, Y(ht + 0.05), v, 0.5 * sz, 0.07, 0.2 * sz, c); lf(u, Y(ht + 0.05), v, 0.2 * sz, 0.07, 0.5 * sz, c); lf(u, Y(ht + 0.06), v, 0.34 * sz, 0.08, 0.34 * sz, lift(c, 0.1)); lf(u, Y(ht + 0.12), v, 0.16 * sz, 0.08, 0.16 * sz, [1.2, 0.78, 0.2]); }
    else for (const [a, b] of [[-0.12, 0], [0.12, 0.04], [0, -0.13]]) { lf(u + a * 0.6 * sz, Y(ht - 0.03), v + b * 0.6 * sz, 0.05, 0.12, 0.05, dim(GREEN), { plain: true }); lf(u + a * sz, Y(ht - 0.13), v + b * sz, 0.18 * sz, 0.2, 0.18 * sz, c); lf(u + a * sz, Y(ht - 0.25), v + b * sz, 0.24 * sz, 0.07, 0.24 * sz, lift(c, 0.2)); }
  };
  const SP = ['daisy', 'tulip', 'spike', 'cosmos', 'bell'];
  const shrub = (u, v, w = 0.7, y0 = g(u, v) - 0.02, accent = true) => {
    lf(u, y0 + 0.16, v, w, 0.32, w * 0.8, FOL(0.8)); lf(u, y0 + 0.42, v, w * 0.64, 0.26, w * 0.52, FOL(0.95));
    if (accent) for (let i = 0; i < 5; i++) lf(u + (R() - 0.5) * w * 0.8, y0 + 0.22 + R() * 0.3, v + (R() - 0.5) * w * 0.6, 0.15, 0.15, 0.15, glowy(ALL[i % ALL.length]));
  };
  const tuft = (u, v) => { const y0 = g(u, v) - 0.02; for (const [a, b, ht] of [[-0.06, 0, 0.26], [0.05, 0.04, 0.36], [0.02, -0.06, 0.2]]) lf(u + a, y0 + ht / 2, v + b, 0.06, ht, 0.06, FOL(0.95), { plain: true }); };

  // ── what has a place (taken, so the wild flowers keep clear of it) ──
  const bedAt = [-(U(1.55)), U(1.55)], bedV = V0 + 1.35;
  for (const u of bedAt) taken.push([u, bedV, 1.35]);
  const potAt = [-(h + 0.7), h + 0.7], potV = V0 + 3.0;
  for (const u of potAt) taken.push([u, potV, 0.6]);
  const benchU = [-U(1.85), U(1.85)], benchV = V0 + 4.1; for (const u of benchU) taken.push([u, benchV, 1.0]);
  // a spot is open if the ground is level and nothing (a tree, a hill) stands over it
  const open = (u, v, r) => { const y0 = g(u, v); return [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r]].every(([a, b]) => { const y = g(u + a, v + b), [x, z] = world(u + a, v + b); return Math.abs(y - y0) < 0.35 && tops.get(Math.floor(x) + "," + Math.floor(z)) - y < 0.6; }); };
  const spot = (cands, r) => { const c = cands.find(([u, v]) => open(u, v, r) && !taken.some(([a, b, rr]) => Math.hypot(u - a, v - b) < rr + r)) || cands[0]; taken.push([c[0], c[1], r + 0.3]); return c; };
  const fountainAt = spot([[-U(3.0), V0 + 3.6], [U(3.0), V0 + 3.6], [-U(3.0), V0 + 2.2], [U(3.0), V0 + 2.2], [-U(2.2), V0 + 5.6], [U(2.2), V0 + 5.6]], 1.3);
  const statueAt = spot([[U(3.0), V0 + 3.6], [-U(3.0), V0 + 3.6], [U(3.0), V0 + 2.2], [-U(3.0), V0 + 2.2], [U(2.2), V0 + 5.6], [-U(2.2), V0 + 5.6]], 0.8);
  const archV = V0 + 5.2; taken.push([0, archV, 1.4]);
  const poleAt = [-U(3.2), V0 + 0.3], lampAt = [U(3.2), V0 + 0.5]; taken.push([...poleAt, 0.6], [...lampAt, 0.6]);
  const free = (u, v, r = 0.3) => !(Math.abs(u) < h + 0.35 && v < V0 + 8) && !taken.some(([a, b, rr]) => Math.hypot(u - a, v - b) < rr + r);

  // ── always: wild flowers, garland, banner and lantern ──
  R = rng(SEED + 11);
  for (let i = 0; i < 24; i++) {
    const u = (R() * 2 - 1) * (h + 4.4), v = V0 + 0.3 + R() * 5.2; if (!free(u, v, 0.35)) continue;
    if (i % 4 === 0) tuft(u, v); else if (i % 9 === 1) shrub(u, v, 0.5 + R() * 0.2); else bloom(u, v, SP[Math.floor(R() * SP.length)], ALL[Math.floor(R() * ALL.length)], 0.22 + R() * 0.22, 1.2);
  }
  // the garland: a leafy rope with leaf blocks, blooms and little hanging tassels
  for (let u = -h - 0.05; u <= h + 0.06; u += 0.2) {
    const t = (u + h) / (2 * h), y = K.lintelY - 0.12 - 0.14 * Math.sin(t * Math.PI), n = Math.round((u + h) / 0.2);
    lf(u, y, K.lv, 0.26, 0.15, 0.14, FOL(0.85)); lf(u + 0.04, y + 0.1, K.lv + 0.03, 0.18, 0.1, 0.12, FOL(0.95)); if (n % 2) lf(u, y - 0.1, K.lv + 0.02, 0.14, 0.1, 0.12, dim(LEAFY, 0.9));
    if (n % 2 === 0) { const c = glowy(ALL[(n / 2) % ALL.length]); lf(u, y + 0.1, K.lv + 0.08, 0.2, 0.17, 0.12, c); lf(u, y + 0.1, K.lv + 0.15, 0.1, 0.1, 0.06, lift(c, 0.4)); }
    if (n % 3 === 0) lf(u + 0.02, y - 0.22, K.lv + 0.02, 0.09, 0.26, 0.09, FOL(0.95));
  }
  // a tall banner on the left, with bunting running to it from the lintel
  {
    const [pu, pv] = poleAt, y0 = g(pu, pv) - 0.02, H = 3.5, top = y0 + H, c1 = glowy(ACC), c2 = glowy(BL[0]);
    stone(pu, y0 + 0.1, pv, 0.46, 0.22, 0.46, EDGE); lf(pu, y0 + H / 2, pv, 0.2, H, 0.2, dim(TWIG, 0.9)); lf(pu, top + 0.1, pv, 0.3, 0.22, 0.3, GOLD);
    lf(pu + 0.38, top - 0.18, pv, 1.0, 0.1, 0.1, dim(TWIG, 0.9));                                                    // a cross-arm
    lf(pu + 0.38, top - 0.55, pv, 0.82, 0.62, 0.08, c1); lf(pu + 0.38, top - 0.9, pv, 0.82, 0.12, 0.09, c2); lf(pu + 0.38, top - 1.08, pv, 0.82, 0.28, 0.08, c1);     // the flag
    lf(pu + 0.2, top - 1.42, pv, 0.3, 0.4, 0.08, c1); lf(pu + 0.56, top - 1.42, pv, 0.3, 0.4, 0.08, c1);                  // its two tails
    lf(pu + 0.38, top - 0.55, pv + 0.06, 0.3, 0.3, 0.05, c2, { plain: true });
    bunting(-1, pu, top - 0.35, pv);
  }
  // a lantern post on the right
  {
    const [pu, pv] = lampAt, y0 = g(pu, pv) - 0.02, H = 2.0, top = y0 + H;
    stone(pu, y0 + 0.12, pv, 0.5, 0.26, 0.5, EDGE); lf(pu, y0 + H / 2, pv, 0.2, H, 0.2, dim(TWIG, 0.9)); lf(pu - 0.2, top - 0.02, pv, 0.46, 0.1, 0.1, dim(TWIG, 0.9));
    lantern(pu - 0.4, top - 0.34, pv);
    bunting(1, pu - 0.4, top + 0.02, pv);
  }
  function lantern(u, y, v) {
    lf(u, y + 0.28, v, 0.42, 0.1, 0.42, dim(TWIG, 0.8)); lf(u, y + 0.38, v, 0.22, 0.1, 0.22, dim(TWIG, 0.8)); put(lampMat, u, y, v, 0.3, 0.42, 0.3, [1, 1, 1]); lf(u, y - 0.26, v, 0.36, 0.1, 0.36, dim(TWIG, 0.8));
    const [x, z] = world(u, v); B.glow(0xffb060, x, y, z, 2.6, 4.6);
  }
  function bunting(s, eu, ey, ev) {                      // a string from the lintel's end to a post, with chunky pennants hung from it
    const A = [s * (h + 0.1), K.lintelY + 0.02, K.lv + 0.06], E = [eu, ey, ev], N = 14, sag = 0.42;
    const pt = (t) => [A[0] + (E[0] - A[0]) * t, A[1] + (E[1] - A[1]) * t - sag * Math.sin(Math.PI * t), A[2] + (E[2] - A[2]) * t];
    for (let i = 0; i <= N; i++) { const [a, y, b] = pt(i / N); lf(a, y, b, 0.08, 0.06, 0.08, [0.95, 0.9, 0.75], { plain: true }); }
    const cols = [ACC, BL[0], BL[1], CREAM, BL[2]];
    for (let i = 1; i < 8; i++) {
      const [a, y, b] = pt(i / 8), c = glowy(cols[(i + (s > 0 ? 2 : 0)) % cols.length]);
      lf(a, y - 0.2, b, 0.38, 0.28, 0.06, c); lf(a, y - 0.44, b, 0.24, 0.22, 0.06, c); lf(a, y - 0.6, b, 0.1, 0.12, 0.06, c);
    }
  }

  // ── 1: flower beds ──
  if (owned >= 1) {
    R = rng(SEED + 101);
    bedAt.forEach((cu, n) => {
      const w = 1.7, d = 1.3, cv = bedV, top = plinth(cu, cv, w + 0.2, d + 0.2, EDGE);
      for (const sv of [-1, 1]) stone(cu, top + 0.1, cv + sv * (d / 2 - 0.1), w, 0.22, 0.24, EDGE);                      // the raised edging
      for (const su of [-1, 1]) stone(cu + su * (w / 2 - 0.1), top + 0.1, cv, 0.24, 0.22, d - 0.24, EDGE);
      lf(cu, top + 0.1, cv, w - 0.3, 0.18, d - 0.3, SOIL, { plain: true });
      const sp = [SP[(n * 2 + SEED) % 5], SP[(n * 2 + SEED + 1) % 5], SP[(n * 2 + SEED + 3) % 5]];
      shrub(cu + (n ? 0.45 : -0.45), cv - d * 0.22, 0.62, top + 0.18, true);
      let k = 0;
      for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {                                               // nine blooms in colour blocks, tallest at the back
        if (row === 0 && col === (n ? 2 : 0)) continue;
        const u = cu + (col - 1) * 0.48 + (R() - 0.5) * 0.1, v = cv + (row - 1) * 0.36 + (R() - 0.5) * 0.06;
        bloom(u, v, sp[(row + col) % 3], ALL[(row + col + n) % ALL.length], 0.3 + (2 - row) * 0.12 + R() * 0.08, 1.3, top + 0.16); k++;
      }
    });
  }
  // ── 2: hanging baskets, at the doorway and on the two posts ──
  if (owned >= 2) {
    R = rng(SEED + 202);
    const basket = (u, y, v, ci) => {
      lf(u - 0.14, y + 0.22, v, 0.03, 0.36, 0.03, dim(TWIG), { plain: true }); lf(u + 0.14, y + 0.22, v, 0.03, 0.36, 0.03, dim(TWIG), { plain: true });
      lf(u, y, v, 0.44, 0.22, 0.34, dim(TWIG, 0.8)); lf(u, y + 0.04, v, 0.38, 0.1, 0.3, FOL(0.85));
      for (let i = 0; i < 3; i++) lf(u + (i - 1) * 0.14, y + 0.16 + (i % 2) * 0.04, v + (i === 1 ? 0.04 : -0.02), 0.18, 0.18, 0.18, glowy(ALL[(ci + i) % ALL.length]));
      lf(u - 0.2, y - 0.18, v, 0.07, 0.22, 0.07, FOL(0.95)); lf(u + 0.16, y - 0.12, v + 0.04, 0.07, 0.16, 0.07, dim(LEAFY, 0.9)); lf(u + 0.04, y - 0.22, v - 0.04, 0.06, 0.3, 0.06, FOL(0.95));      // trailing leaves
    };
    for (const s of [-1, 1]) basket(s * (h - 0.28), K.lintelY - 0.72, K.lv + 0.12, s > 0 ? 1 : 0);
    basket(poleAt[0] + 0.52, g(...poleAt) + 3.3 - 0.9 - 0.1, poleAt[1] + 0.02, 2);                                  // from the banner's cross-arm
    basket(lampAt[0] + 0.0, g(...lampAt) + 1.0, lampAt[1] + 0.3, 3);                                                // beside the lantern post, on a hook
    lf(lampAt[0], g(...lampAt) + 1.5, lampAt[1] + 0.16, 0.08, 0.08, 0.3, dim(TWIG, 0.9));
  }
  // ── 3: clipped bushes in stone pots, one round and one stepped ──
  if (owned >= 3) {
    R = rng(SEED + 303);
    potAt.forEach((pu, n) => {
      const top = plinth(pu, potV, 0.7, 0.7, EDGE); stone(pu, top + 0.2, potV, 0.66, 0.4, 0.66, EDGE); stone(pu, top + 0.43, potV, 0.78, 0.1, 0.78, lift(EDGE, 0.1));
      const y = top + 0.48, c = FOL(0.85), c2 = FOL(0.95); lf(pu, y + 0.12, potV, 0.1, 0.3, 0.1, dim(TWIG));
      if (n === 0) { lf(pu, y + 0.52, potV, 0.8, 0.6, 0.8, c); lf(pu, y + 0.98, potV, 0.6, 0.34, 0.6, c2); lf(pu, y + 1.22, potV, 0.34, 0.2, 0.34, c); }
      else { lf(pu, y + 0.36, potV, 0.84, 0.36, 0.84, c); lf(pu, y + 0.72, potV, 0.62, 0.36, 0.62, c2); lf(pu, y + 1.06, potV, 0.42, 0.32, 0.42, c); lf(pu, y + 1.36, potV, 0.22, 0.28, 0.22, c2); }
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + n; lf(pu + Math.cos(a) * 0.4, y + 0.45 + (i % 3) * 0.3, potV + Math.sin(a) * 0.4, 0.14, 0.14, 0.14, glowy(ALL[(i + n) % ALL.length])); }     // blossom studded about it
    });
  }
  // ── 4: two benches facing the way in, each with a short lamp ──
  if (owned >= 4) {
    R = rng(SEED + 404);
    benchU.forEach((bu, n) => {
      const s = n ? 1 : -1, top = plinth(bu, benchV, 0.7, 1.4, EDGE), y = top; const wood = (a, yy, b, w, hh, d, t = dim(TWIG, 0.95)) => lf(bu + a, y + yy, benchV + b, w, hh, d, t);
      stone(bu, y + 0.03, benchV, 0.64, 0.08, 1.34, shade(EDGE, 0.95), { plain: true });
      for (const sv of [-0.52, 0.52]) { wood(-s * 0.0, 0.22, sv, 0.44, 0.42, 0.12, dim(shade(TWIG, 0.85))); }          // the two legs
      wood(0, 0.46, 0, 0.5, 0.1, 1.3); wood(s * 0.22, 0.78, 0, 0.1, 0.5, 1.3, dim(TWIG, 0.85)); wood(s * 0.22, 1.06, 0, 0.14, 0.1, 1.38, dim(TWIG, 0.8));      // seat and a back on the outside
      const lu = bu + s * 0.6, lv = benchV - 0.75, lt = plinth(lu, lv, 0.3, 0.3, EDGE);
      stone(lu, lt + 0.08, lv, 0.34, 0.16, 0.34, EDGE); lf(lu, lt + 0.62, lv, 0.14, 1.1, 0.14, dim(TWIG, 0.9)); lantern(lu, lt + 1.38, lv);
    });
  }
  // ── 5: a fountain: a wide stone basin, a column with two bowls, and water falling from each ──
  if (owned >= 5) {
    const [fu, fv] = fountainAt, F = 1.3, top = plinth(fu, fv, 1.7 * F, 1.7 * F, EDGE), W = '#7cf0ff', WT = [0.6, 0.9, 1];
    const wall = (a, b, w, d) => stone(fu + a * F, top + 0.34 * F, fv + b * F, w * F, 0.26 * F, d * F, EDGE);
    stone(fu, top + 0.1 * F, fv, 1.7 * F, 0.2 * F, 1.7 * F, shade(EDGE, 0.95));
    wall(0, 0.66, 1.6, 0.22); wall(0, -0.66, 1.6, 0.22); wall(-0.66, 0, 0.22, 1.1); wall(0.66, 0, 0.22, 1.1);
    put(W, fu, top + 0.3 * F, fv, 1.2 * F, 0.08, 1.2 * F, WT);
    stone(fu, top + 0.62 * F, fv, 0.32 * F, 0.75 * F, 0.32 * F, lift(EDGE, 0.1)); stone(fu, top + 1.06 * F, fv, 0.9 * F, 0.16 * F, 0.9 * F, lift(EDGE, 0.12)); stone(fu, top + 1.22 * F, fv, 0.6 * F, 0.14 * F, 0.6 * F, lift(EDGE, 0.15));
    put(W, fu, top + 1.31 * F, fv, 0.5 * F, 0.08, 0.5 * F, WT); stone(fu, top + 1.5 * F, fv, 0.2 * F, 0.3 * F, 0.2 * F, lift(EDGE, 0.18)); put(W, fu, top + 1.78 * F, fv, 0.12 * F, 0.4 * F, 0.12 * F, [0.85, 1, 1]);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { put(W, fu + a * 0.46 * F, top + 0.86 * F, fv + b * 0.46 * F, a ? 0.06 : 0.12, 0.42 * F, b ? 0.06 : 0.12, [0.7, 0.95, 1]); put(W, fu + a * 0.3 * F, top + 1.4 * F, fv + b * 0.3 * F, a ? 0.06 : 0.1, 0.2, b ? 0.06 : 0.1, [0.85, 1, 1]); }
    R = rng(SEED + 505); for (let i = 0; i < 4; i++) lf(fu + (i % 2 ? 0.4 : -0.4) * F, top + 0.36 * F, fv + (i < 2 ? 0.3 : -0.3) * F, 0.3, 0.07, 0.3, glowy(BL[i % 3]), { plain: true });      // petals on the water
    { const [x, z] = world(fu, fv); B.glow(0x7cd8ff, x, top + 1.5 * F, z, 1.6, 3.6); }
  }
  // ── 6: a statue of a brave adventurer on a plinth ──
  if (owned >= 6) {
    const [su, sv] = statueAt, top = plinth(su, sv, 1.1, 1.1, EDGE), S = [0.88, 0.88, 0.94], SS = [0.78, 0.78, 0.86];
    stone(su, top + 0.14, sv, 1.1, 0.28, 1.1, shade(EDGE, 0.95)); stone(su, top + 0.5, sv, 0.84, 0.46, 0.84, EDGE); stone(su, top + 0.8, sv, 0.96, 0.14, 0.96, lift(EDGE, 0.12));
    const y = top + 0.87;
    stone(su - 0.13, y + 0.32, sv, 0.2, 0.62, 0.22, SS); stone(su + 0.13, y + 0.32, sv, 0.2, 0.62, 0.22, SS);              // legs
    stone(su, y + 0.9, sv, 0.52, 0.56, 0.3, S); stone(su, y + 1.18, sv, 0.6, 0.12, 0.34, lift(S, 0.05));                      // body and shoulders
    stone(su, y + 1.46, sv, 0.3, 0.3, 0.3, lift(S, 0.04)); stone(su, y + 1.66, sv, 0.34, 0.1, 0.34, shade(S, 0.9));            // head and helm
    stone(su - 0.36, y + 0.92, sv, 0.14, 0.46, 0.18, SS);                                                                      // one arm at the side
    stone(su + 0.4, y + 1.3, sv, 0.14, 0.4, 0.18, SS); stone(su + 0.4, y + 1.95, sv, 0.07, 0.9, 0.07, [0.95, 0.96, 1]); stone(su + 0.4, y + 1.52, sv, 0.3, 0.07, 0.1, SS);      // the other raised, with a sword
    lf(su, y + 0.9, sv - 0.2, 0.5, 0.7, 0.07, glowy(ACC));                                                                   // a cloak in the accent colour
    R = rng(SEED + 606); for (let i = 0; i < 5; i++) { const a = i * 1.3; lf(su + Math.cos(a) * 0.68, top + 0.12, sv + Math.sin(a) * 0.68, 0.2, 0.2, 0.2, glowy(ALL[i % ALL.length])); }       // flowers laid at its feet
  }
  // ── 7: a flower arch over the way, with lanterns ──
  if (owned >= 7) {
    R = rng(SEED + 707);
    const ap = h + 0.75, ay = Math.max(g(-ap, archV), g(ap, archV)) - 0.02, H = 2.7;
    for (const s of [-1, 1]) {
      const u = s * ap; stone(u, ay + 0.2, archV, 0.74, 0.4, 0.74, EDGE); stone(u, ay + 0.46, archV, 0.58, 0.14, 0.58, lift(EDGE, 0.1)); lf(u, ay + H / 2, archV, 0.34, H, 0.34, dim(TWIG, 0.9));
      for (let k = 0; k < 6; k++) { const yy = ay + 0.6 + k * 0.36, o = k % 2 ? 0.22 : -0.22; lf(u + o, yy, archV, 0.3, 0.34, 0.5, FOL(0.9)); if (k % 2 === 0) { const c = glowy(ALL[(k / 2 + (s > 0 ? 2 : 0)) % ALL.length]); lf(u + o * 1.2, yy + 0.08, archV + 0.3, 0.24, 0.24, 0.12, c); lf(u + o * 1.2, yy + 0.08, archV - 0.3, 0.24, 0.24, 0.12, c); } }
    }
    for (let i = -6; i <= 6; i++) {                                                                                           // the curved top: leaf blocks thick with blooms
      const u = (i / 6) * (ap + 0.12), y = ay + H + 0.34 * (1 - (i / 6) ** 2) - 0.12;
      lf(u, y, archV, 0.5, 0.36, 0.5, FOL(0.9)); lf(u + 0.04, y + 0.24, archV + 0.04, 0.34, 0.2, 0.4, FOL(1));
      const c = glowy(ALL[(i + 6) % ALL.length]); lf(u, y + 0.04, archV + 0.3, 0.3, 0.3, 0.14, c); lf(u, y + 0.04, archV - 0.3, 0.3, 0.3, 0.14, c); lf(u, y + 0.04, archV + 0.39, 0.14, 0.14, 0.06, lift(c, 0.4));
      if (i % 2) lf(u, y - 0.3, archV + 0.02, 0.1, 0.32 + R() * 0.2, 0.1, dim(GREEN, 0.85));
    }
    lf(0, ay + H + 0.7, archV, 0.34, 0.34, 0.34, GOLD); lf(0, ay + H + 0.98, archV, 0.16, 0.22, 0.16, glowy(ACC));
    lantern(0, ay + H - 0.7, archV);
  }
  const mark = new THREE.Group(); B.build(mark, { [lampMat]: { emissive: new THREE.Color(0xffb050), emissiveIntensity: 3.0 }, '#7cf0ff': { emissive: new THREE.Color(0x40c8ff), emissiveIntensity: 0.9 } }); root.add(mark); return mark;
}

// Takes a finished mark away, freeing its meshes.
export function dropMark(mark) {
  mark.parent && mark.parent.remove(mark);
  mark.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose && m.dispose()); } });
}
