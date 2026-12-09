// What a dungeon's mouth looks like once it has been defended (rules: game/defences.js; shown by town.setDefences).
// In front of the way in, out past the flower beds of a settled dungeon, stand whatever has been bought:
//   a gate (two stone posts, a timber lintel, the two leaves swung open so the way and the dungeon's glow stay clear),
//   fortifications (a crenellated wall either side of it, with a palisade of sharpened stakes in front),
//   a lookout tower beside the wall (a flag, red and with a lit beacon when the dungeon is about to be overrun),
//   trap pits with sharpened stakes and a few branches over them, and where the guards stand.
// Built from the same bevelled Bricks as everything else. Kinds as in settledMark: 'town' and 'hollow' (faces east), 'hills'.
import * as THREE from 'three';
import { Bricks } from './town.js';
import { rng } from './sim/rng.js';

const K = {      // gate: how far out it stands, and half the way through it; far: where the wall ends
  town: { gate: 4.95, post: 1.05, far: 4.9, scale: 1 }, hollow: { gate: 4.95, post: 1.05, far: 4.9, scale: 1 }, hills: { gate: 5.5, post: 1.35, far: 5.6, scale: 1.12 },
};
const underDress = (o) => { for (; o; o = o.parent) if (o.userData && o.userData.dress) return true; return false; };      // flowers and fittings are not the ground
const hexTone = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const lift = (t, k) => t.map((c) => c + (1 - c) * k), shade = (t, k) => t.map((c) => c * k);
export const SPOTS = [[-2.05, -1.1], [2.05, -1.1]];       // where the two guards stand, from the middle of the gate (u, v)

// have: { gate, fort, tower, traps, guards, warn }. glow: the dungeon's colour. ground: the Painted Hills' own stone colour.
export function defenceMark(root, site, kind, have, glow, ground) {
  root.updateMatrixWorld(true);
  const at = site.at, C = K[kind], faceX = kind === 'hollow', R = rng(Math.round(at.x * 17 + at.z * 29) + 5), B = new Bricks(R), A = new Bricks(R);      // A: the beacon, shown only in a warning
  const ox = faceX ? at.x - 0.36 : at.x, oz = faceX ? at.z : at.z - 0.16, GV = C.gate, P = C.post;
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), cells = new Map();
  const gnd = (x, z) => {
    const k = Math.floor(x) + ',' + Math.floor(z); if (cells.has(k)) return cells.get(k);
    ray.set(new THREE.Vector3(Math.floor(x) + 0.5, 60, Math.floor(z) + 0.5), down);
    const hit = ray.intersectObject(root, true).find((h) => h.object.visible && h.object.isMesh && !h.object.material.transparent && !underDress(h.object) && h.point.y < at.y - 0.25);
    const y = hit ? hit.point.y : 0; cells.set(k, y); return y;
  };
  const world = (u, v) => (faceX ? [ox + v, oz + u] : [ox + u, oz + v]);
  const g = (u, v) => { const [x, z] = world(u, v); return gnd(x, z); };
  const reach = (u, v, w, d) => { let lo = Infinity, hi = -Infinity; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const y = g(u + a * w / 2, v + b * d / 2); lo = Math.min(lo, y); hi = Math.max(hi, y); } return [lo, hi]; };
  const put = (P2, mat, u, y, v, w, h, d, tint, o = {}) => { const [x, z] = world(u, v); if (faceX) [w, d] = [d, w]; P2.add(mat, x, y, z, w, h, d, { plain: !o.bevel, tint, ...o }); };
  const dim = (t, lo = 0.88) => { const k = lo + R() * (1 - lo); return [t[0] * k, t[1] * k, t[2] * k]; };
  // colours: pale warm stone in the town, the hills' own pastel there
  const hills = kind === 'hills', gl = hexTone(glow || '#ffd27a'), gr = ground ? hexTone(ground) : null;
  const yellow = hills && gr[0] > 0.8 && gr[1] > 0.75 && gr[2] < 0.5, cool = [0.8, 0.78, 0.95];      // on the yellow level the stone is lilac, so that it stands out from the mouth's glow
  const STONE = yellow ? cool : hills ? lift(gr, 0.55).map((c) => c * 0.97) : [1.0, 0.95, 0.88], STONE2 = yellow ? [0.68, 0.66, 0.84] : hills ? lift(gr, 0.35) : [0.88, 0.84, 0.8];
  const WOOD = hills ? [1, 0.92, 0.82] : [0.92, 0.78, 0.6], DARKWOOD = hills ? [0.72, 0.58, 0.5] : [0.55, 0.4, 0.3], STAKE = [0.78, 0.55, 0.36], STAKECAP = [1, 0.84, 0.58], IRON = [0.24, 0.24, 0.3], LAMP = '#ffd27a';
  const FLAG = lift(gl, 0.35), s = C.scale, ROCK = hills ? 'plaster' : 'rock';
  const extra = {}; const glowMat = (hex, emissive, k) => { extra[hex] = { emissive: new THREE.Color(emissive), emissiveIntensity: k }; return hex; };
  glowMat(LAMP, 0xffb050, 3.0);

  // A stone block that stands on the ground wherever it is: courses of stones, sunk a little into the slope.
  const stone = (u, v, w, d, h, o = {}) => {
    const [lo, hi] = reach(u, v, w, d), y0 = lo - 0.25, top = hi + h, n = Math.max(1, Math.round((top - y0) / 0.34)), ch = (top - y0) / n;
    for (let i = 0; i < n; i++) { const grow = i === 0 ? 0.06 : 0, t = dim(i % 2 ? STONE2 : STONE, 0.86); put(B, ROCK, u + (R() - 0.5) * 0.03, y0 + ch * (i + 0.5), v + (R() - 0.5) * 0.03, w + grow, ch + 0.01, d + grow, t, o.round ? { bevel: 0.06, gap: 0.02 } : {}); }
    return top;
  };
  const cap = (u, v, w, d, y, t) => { put(B, ROCK, u, y + 0.07, v, w + 0.14, 0.15, d + 0.14, dim(t || STONE, 0.94), { bevel: 0.04, gap: 0.01 }); return y + 0.15; };

  // ── the gate ──
  if (have.gate) {
    for (const sd of [-1, 1]) {
      const u = sd * P, top = stone(u, GV, 0.8, 0.8, 2.35), y = cap(u, GV, 0.8, 0.8, top);
      put(B, ROCK, u, y + 0.1, GV, 0.46, 0.2, 0.46, dim(STONE, 0.92), { bevel: 0.05, gap: 0.01 });
      put(B, 'bark', u, y + 0.62, GV, 0.06, 0.85, 0.06, DARKWOOD); for (let r = 0; r < 3; r++) put(B, 'leaves_pale', u + sd * (0.2 - r * 0.02), y + 0.95 - r * 0.15, GV, 0.38 - r * 0.1, 0.14, 0.04, dim(FLAG, 0.95));      // a pennant on a pole
      // a hanging lantern on the way side of each post, so the gate has its own small light and the glow behind is not covered
      const lu = u - sd * 0.62, ly = top - 0.75; put(B, 'planks', u - sd * 0.45, ly + 0.5, GV, 0.34, 0.07, 0.07, DARKWOOD); put(B, 'leaves_pale', lu, ly + 0.3, GV, 0.04, 0.3, 0.04, IRON); put(B, LAMP, lu, ly, GV, 0.26, 0.34, 0.26); put(B, 'leaves_pale', lu, ly + 0.2, GV, 0.3, 0.06, 0.3, IRON); put(B, 'leaves_pale', lu, ly - 0.2, GV, 0.3, 0.06, 0.3, IRON);
      { const [x, z] = world(lu, GV); B.glow(0xffb060, x, ly, z, 2.2, 4.2); }
    }
    const [lo, hi] = reach(0, GV, 2 * P, 0.4), beamY = hi + 2.35 - 0.24;                                    // the beam over the way, with its ends bedded in the posts
    put(B, 'planks', 0, beamY, GV, 2 * P + 0.5, 0.4, 0.55, dim(WOOD, 0.94), { bevel: 0.05, gap: 0.01 });
    put(B, 'planks', 0, beamY - 0.34, GV, 2 * P - 0.5, 0.18, 0.36, dim(DARKWOOD, 0.92), { bevel: 0.04, gap: 0.01 });
    for (const sd of [-1, 1]) { put(B, 'planks', sd * (P - 0.36), beamY - 0.45, GV + sd * 0, 0.1, 0.1, 0.1, IRON); put(B, 'planks', sd * (P - 0.34), beamY - 0.36, GV, 0.5, 0.1, 0.1, IRON); }
    // the two leaves of the gate, swung open against the inside of the posts: planks, a brace and iron straps, hung just clear of the way through
    for (const sd of [-1, 1]) {
      const u = sd * (P - 0.56), y0 = g(u, GV - 0.5) + 0.08, len = 1.1;
      for (let i = 0; i < 6; i++) put(B, 'planks', u, y0 + 0.17 + i * 0.3, GV - 0.5 - 0.02, 0.1, 0.29, len, dim(WOOD, 0.95), { bevel: 0.03, gap: 0.015 });
      for (const dv of [-0.38, 0.04, 0.4]) put(B, 'planks', u + sd * 0.08, y0 + 0.9, GV - 0.5 + dv, 0.05, 1.8, 0.1, IRON);
      put(B, 'planks', u - sd * 0.01, y0 + 0.9, GV - 0.5 + 0.55, 0.12, 1.85, 0.08, dim(DARKWOOD, 0.9));
    }
  }

  // a gate on its own is hedged in by a short timber fence either side, so that it is not a doorway to nowhere
  if (have.gate && !have.fort) {
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const u = sd * (P + 0.62 + i * 0.52), [lo, hi] = reach(u, GV, 0.14, 0.14);
        put(B, 'bark', u, lo - 0.1 + (hi - lo + 0.95) / 2, GV, 0.14, hi - lo + 0.95, 0.14, dim(DARKWOOD, 0.88), { bevel: 0.02, gap: 0.01 });
        if (i < 3) for (const ry of [0.38, 0.72]) put(B, 'planks', u + sd * 0.26, hi + ry, GV, 0.42, 0.08, 0.06, dim(WOOD, 0.92));
      }
    }
  }
  // ── the wall, either side of the gate, with a palisade in front ──
  if (have.fort && have.gate) {
    for (const sd of [-1, 1]) {
      const from = P + 0.3, to = C.far, len = to - from, mid = sd * (from + len / 2), sg = Math.max(1, Math.round(len / 1.15));
      for (let i = 0; i < sg; i++) {                                                                      // short stretches, so the wall follows the ground
        const u = sd * (from + (i + 0.5) * len / sg), top = stone(u, GV, len / sg + 0.02, 0.66, 1.2 + (i % 2) * 0.04);
        for (let m = 0; m < 2; m++) put(B, ROCK, u - sd * 0.2 + sd * m * 0.45, top + 0.19, GV, 0.3, 0.38, 0.7, dim(STONE, 0.9), { bevel: 0.04, gap: 0.01 });
        put(B, '#1b1620', u, top - 0.5, GV + 0.34, 0.1, 0.32, 0.03, [1, 1, 1]);      // an arrow slit
      }
      // the pier at the far end, a little taller, with a cap and a lantern-less post of stakes beside it
      const top = stone(sd * to, GV, 0.95, 0.95, 1.85), y = cap(sd * to, GV, 0.95, 0.95, top); put(B, ROCK, sd * to, y + 0.1, GV, 0.56, 0.22, 0.56, dim(STONE, 0.92), { bevel: 0.05, gap: 0.01 });
      // a return wall running back towards the mound
      const back = 1.5, uu = sd * to; for (let i = 0; i < 2; i++) { const v = GV - 0.55 - back * (i + 0.5) / 2 * 1.2, t2 = stone(uu, v, 0.5, 0.95, 0.78 - i * 0.04); put(B, ROCK, uu, t2 + 0.15, v - 0.2, 0.62, 0.3, 0.3, dim(STONE, 0.9), { bevel: 0.04, gap: 0.01 }); }
      // the palisade: sharpened stakes standing just outside the wall, tall, short, tall
      const pv = GV + 0.55, n = Math.round((to - from - 1.2) / 0.3);
      for (let i = 0; i <= n; i++) {
        const u = sd * (from + 1.0 + i * 0.3), [lo, hi] = reach(u, pv, 0.16, 0.16), h = 1.0 + (i % 3 === 1 ? -0.22 : i % 3 === 2 ? 0.15 : 0) + R() * 0.08, w = 0.2;
        put(B, 'planks', u, lo - 0.1 + (h + 0.1) / 2, pv, w, h + 0.1 + (hi - lo), w, dim(STAKE, 0.9), { bevel: 0.02, gap: 0.01 });
        put(B, 'planks', u, hi + h + 0.13, pv, 0.13, 0.26, 0.13, dim(STAKECAP, 0.95), { bevel: 0.02, gap: 0.005 });
        put(B, 'planks', u, hi + h + 0.3, pv, 0.06, 0.12, 0.06, dim(STAKECAP, 0.95));
      }
      put(B, 'planks', sd * (from + 1.0 + n * 0.15), g(sd * (from + 1.0 + n * 0.15), pv) + 0.62, pv, n * 0.3 + 0.2, 0.1, 0.08, dim(STAKECAP, 0.9));            // a pale rail binding them
    }
  }

  // ── the lookout tower ──
  if (have.tower) {
    const side = -1, tu = side * (have.fort ? C.far + 1.7 : P + 3.6), tv = GV - 0.4, W = 1.35 * s;
    const top = stone(tu, tv, W, W, 2.5 * s, { round: true }), deck = cap(tu, tv, W - 0.05, W - 0.05, top, STONE2);
    { const fy = g(tu, tv + W / 2); put(B, '#1b1620', tu, fy + 0.5, tv + W / 2 + 0.01, 0.46, 1.0, 0.04, [1, 1, 1]); put(B, '#1b1620', tu, fy + 1.04, tv + W / 2 + 0.01, 0.32, 0.12, 0.04, [1, 1, 1]); for (const a of [-0.38, 0.38]) put(B, '#1b1620', tu + a, top - 0.55, tv + W / 2 + 0.01, 0.1, 0.38, 0.04, [1, 1, 1]); }      // a low door and two slit windows
    put(B, ROCK, tu, top - 0.16, tv, W + 0.18, 0.2, W + 0.18, dim(STONE, 0.94), { bevel: 0.05, gap: 0.01 });             // a lip under the platform
    put(B, 'planks', tu, deck + 0.05, tv, W + 0.35, 0.12, W + 0.35, dim(WOOD, 0.9), { bevel: 0.04, gap: 0.01 });        // the platform
    const y1 = deck + 0.11, PH = 1.15 * s, half = (W + 0.35) / 2 - 0.1;
    for (const a of [-1, 1]) for (const b of [-1, 1]) put(B, 'bark', tu + a * half, y1 + PH / 2, tv + b * half, 0.16, PH, 0.16, dim(DARKWOOD, 0.9), { bevel: 0.03, gap: 0.01 });
    for (const [a, b, wu, wd] of [[0, 1, 2 * half, 0.07], [0, -1, 2 * half, 0.07], [1, 0, 0.07, 2 * half], [-1, 0, 0.07, 2 * half]]) { put(B, 'planks', tu + a * half, y1 + 0.46, tv + b * half, wu, 0.12, wd, dim(WOOD, 0.9)); put(B, 'planks', tu + a * half, y1 + 0.2, tv + b * half, wu, 0.07, wd, dim(DARKWOOD, 0.9)); }
    for (let k = 0; k < 4; k++) put(B, 'planks', tu - half + 0.16 + k * (half * 2 - 0.32) / 3, y1 + 0.3, tv + half, 0.07, 0.34, 0.06, dim(WOOD, 0.9));     // balusters on the front
    const roofY = y1 + PH;                                                                                 // the roof: a stack of shingled steps, and a spike
    for (let k = 0; k < 5; k++) put(B, 'shingles', tu, roofY + 0.15 + k * 0.27, tv, W + 0.9 - k * 0.31, 0.28, W + 0.9 - k * 0.31, hills ? lift(gr, 0.2).map((c) => c * 0.95) : dim([0.7, 0.8, 0.98], 0.92), { bevel: 0.03, gap: 0.01 });
    const tip = roofY + 1.35; put(B, 'bark', tu, tip + 0.85, tv, 0.09, 1.7, 0.09, DARKWOOD);      // a tall pole
    // a lantern hung inside, and the ladder up the side nearest the mound
    put(B, LAMP, tu, y1 + 0.72, tv, 0.2, 0.26, 0.2); { const [x, z] = world(tu, tv); B.glow(0xffb060, x, y1 + 0.7, z, 2.6, 4.6); }
    const lv = tv - W / 2 - 0.1, lu0 = tu - side * 0.0;
    for (const a of [-0.22, 0.22]) put(B, 'planks', lu0 + a, (top + 0.1 + g(lu0, lv)) / 2, lv, 0.07, top + 0.1 - g(lu0, lv) + 0.1, 0.07, dim(WOOD, 0.88));
    for (let y = g(lu0, lv) + 0.3; y < top + 0.1; y += 0.3) put(B, 'planks', lu0, y, lv, 0.4, 0.06, 0.06, dim(WOOD, 0.9));
    // the flag: calm, in the dungeon's own colour, or red with the beacon lit
    for (let r = 0; r < 3; r++) put(B, 'leaves_pale', tu + 0.35 + (2 - r) * 0.06, tip + 1.5 - r * 0.2, tv, 0.6 - r * 0.14, 0.18, 0.05, dim(FLAG, 0.92));
    const RED = [1.3, 0.1, 0.05];
    for (let r = 0; r < 4; r++) put(A, 'leaves_pale', tu + 0.75 + (3 - r) * 0.1, tip + 1.55 - r * 0.26, tv + 0.01, 1.5 - r * 0.32, 0.28, 0.06, RED);      // a big red flag on the tall pole
    put(A, 'leaves_pale', tu, roofY - 0.2, tv + half + 0.05, 0.5, 0.5, 0.05, [1.1, 0.1, 0.06]);       // and a red board hung over the front rail
    put(A, '#ff3a10', tu, tip + 1.95, tv, 0.5, 0.5, 0.5, [1, 1, 1]); put(A, 'planks', tu, tip + 1.65, tv, 0.62, 0.1, 0.62, IRON); put(A, 'planks', tu, tip + 2.27, tv, 0.62, 0.1, 0.62, IRON);      // a big hot lantern at the top
    { const [x, z] = world(tu, tv); A.glow(0xff3410, x, tip + 1.95, z, 8, 12); }
    extra['#ff3a10'] = { emissive: new THREE.Color(0xff3008), emissiveIntensity: 4.5 };
    have.at = { u: tu, v: tv };
  }

  // ── traps: pits just outside the gate, either side of the way ──
  const PITS = [[-1.9, GV + 1.5], [2.0, GV + 2.2], [-2.5, GV + 3.1]];
  for (let i = 0; i < (have.traps || 0); i++) {
    const [u, v] = PITS[i], y0 = g(u, v) + 0.02, w = 0.95;
    for (const [a, b, ww, dd] of [[-1, 0, 0.2, w + 0.2], [1, 0, 0.2, w + 0.2], [0, -1, w - 0.2, 0.2], [0, 1, w - 0.2, 0.2]]) put(B, ROCK, u + a * (w / 2 - 0.08), y0 + 0.09, v + b * (w / 2 - 0.08), ww, 0.2, dd, dim(STONE, 0.9), { bevel: 0.04, gap: 0.01 });      // a stone lip
    put(B, '#4a2c1c', u, y0 + 0.02, v, w - 0.2, 0.04, w - 0.2, [1, 1, 1]);
    for (const [a, b, h] of [[-0.2, -0.18, 0.42], [0.18, -0.2, 0.36], [0.02, 0.0, 0.5], [-0.18, 0.2, 0.38], [0.2, 0.18, 0.44]]) {
      put(B, 'bark', u + a, y0 + h / 2, v + b, 0.09, h, 0.09, dim(DARKWOOD, 0.85), { bevel: 0.015 }); put(B, 'planks', u + a, y0 + h + 0.06, v + b, 0.06, 0.14, 0.06, dim(WOOD, 0.95));
    }
    for (const [a, b, ww, dd, dy] of [[-0.13, 0.31, 0.38, 0.1, 0.1], [0.24, 0.12, 0.1, 0.36, 0.115], [-0.28, 0.04, 0.12, 0.3, 0.105]]) put(B, 'leaves', u + a, y0 + dy, v + b, ww, 0.05, dd, dim([0.4, 0.62, 0.32], 0.8));      // a few branches thrown over the edge, as if to hide it
  }

  extra['#4a2c1c'] = { emissive: new THREE.Color(0x6a3a14), emissiveIntensity: 0.8 };      // a faint warm tint in the pits
  const mark = new THREE.Group(), beacon = new THREE.Group(); B.build(mark, extra); A.build(beacon, extra); mark.add(beacon); beacon.visible = !!have.warn; beacon.userData.pulse = []; beacon.traverse((o) => { if (o.material && o.material.emissive && o.material.emissiveIntensity > 3) beacon.userData.pulse.push(o.material); });
  mark.userData = { dress: true, beacon, spots: SPOTS.map(([u, v]) => { const [x, z] = world(u, GV + v); return [x, g(u, GV + v), z]; }), faceX };
  root.add(mark); return mark;
}
