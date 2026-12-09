// Furnishings of the Painted Hills: pillars, hanging lamps, banners, jars, rose beds, ovens and pipes,
// the thin platforms you jump between, and the parts of traps that do not move.
import * as THREE from 'three';
import { PX } from './assets.js';
const px = (n) => n / PX, E = (x, y, z) => new THREE.Euler(x, y, z);

// First the places are chosen, because lamps must be known before the stone is lit. Then draw() builds it all.
export function planHills({ T, level, G, W, H, dice, rock, isAir, grounds, ceilings, spread, upFrom, downFrom, busy, cellKey, addLight, halos }) {
  const D = T.dress || {}, traps = level.traps || [], nearTrap = (x, y) => traps.some((t) => x >= t.x0 - 1 && x <= t.x1 + 1 && Math.abs(y - t.y) < 4);
  const clear = grounds.filter(([x, y]) => !busy.has(cellKey(x, y)) && !nearTrap(x, y) && isAir(x - 1, y) && isAir(x + 1, y) && rock(x - 1, y - 1) && rock(x + 1, y - 1));
  const used = [], pick = (most, gap, ok = () => true) => { const got = spread(clear.filter((c) => ok(c) && !used.some((u) => Math.abs(u[0] - c[0]) < 2 && u[1] === c[1])), most, gap); used.push(...got); return got; };
  const roofed = (x, y) => { const n = upFrom(x, y); return n >= 3 && n < 14 && rock(x, y + n) ? n : 0; };
  const ovens = pick(D.ovens || 0, 9), planters = pick(D.planters || 0, 6), jars = pick(D.jars || 0, 5);
  const pillars = spread(grounds.filter(([x, y]) => roofed(x, y) && !nearTrap(x, y)), D.pillars || 0, 5);
  const banners = spread(grounds.filter(([x, y]) => upFrom(x, y) >= 4 && !pillars.some((p) => Math.abs(p[0] - x) < 2 && p[1] === y)), D.banners || 0, 4);
  const lamps = spread(ceilings.filter(([x, y]) => downFrom(x, y) >= 4 && !nearTrap(x, y - downFrom(x, y) + 1) && Math.abs(x - level.start.x) > 2), D.lamps || 0, 6)
    .map(([x, y]) => ({ x: x + 0.5, top: y + 1, y: y + 1 - Math.min(downFrom(x, y) - 2.7, 0.7 + dice() * 1.6), color: D.lampColors[Math.floor(dice() * D.lampColors.length)] }));
  for (const [x, y] of ovens) { addLight('orange', x + 0.5, y + 0.6, -0.3, 6, 7); halos.push({ color: 'orange', x: x + 0.5, y: y + 0.6, z: -0.4, size: 2.4 }); }
  for (const l of lamps) { addLight(l.color, l.x, l.y, -0.2, 6.5, 8.5); halos.push({ color: l.color, x: l.x, y: l.y, z: -0.3, size: 2.6 }); }
  const pits = traps.filter((t) => t.roof === undefined);
  for (const t of pits) if (t.kind === 'embers') for (let x = t.x0; x <= t.x1; x += 2) addLight('orange', x + 0.5, t.y + 0.5, 0.2, 5, 6);
  else if (t.kind === 'water') addLight(T.water || 'aqua', (t.x0 + t.x1 + 1) / 2, t.y + 1.1, 0.3, 3, 6);
  for (const t of traps) if (t.roof !== undefined && t.kind === 'flame') addLight('orange', (t.x0 + t.x1 + 1) / 2, t.y + 0.4, 0.2, 2, 4);

  const draw = ({ add, box, propRock, wood, rope, capMats, gemMats, group, takesBakedLight }) => {
    const plain = (color, extra = {}) => takesBakedLight(new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra }), true);
    const iron = plain(0x55505f, { roughness: 0.55, metalness: 0.3 }), steel = plain(0xc6c8d6, { roughness: 0.4, metalness: 0.35, flatShading: true }), dark = plain(0x1c1622);
    const B = (mat, w, h, d, x, y, z, rot) => add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rot);

    for (const [x, y] of pillars) {                          // a pillar standing out from the back wall
      const n = upFrom(x, y), cx = x + 0.5, z = -1.36;
      box(propRock, 0.86, 0.34, 0.5, cx, y + 0.17, z); box(propRock, 0.7, 0.14, 0.42, cx, y + 0.41, z);
      for (let k = 0.48; k < n - 0.5; k += 1) box(propRock, 0.5, Math.min(1, n - 0.5 - k) - 0.03, 0.34, cx, y + k + Math.min(1, n - 0.5 - k) / 2, z);
      box(propRock, 0.7, 0.16, 0.42, cx, y + n - 0.42, z); box(propRock, 0.9, 0.34, 0.5, cx, y + n - 0.17, z);
    }
    if (banners.length) {
      const cloths = D.cloth.map((c) => plain(c, { side: THREE.DoubleSide })), trim = plain(D.trim || 0xf2cc50);
      banners.forEach(([x, y], i) => {
        const top = y + Math.min(upFrom(x, y) - 0.6, 4.2), long = Math.min(2.2, top - y - 1.4), cx = x + 0.5, z = -1.4, c = cloths[i % cloths.length];
        B(wood, 1.0, px(1.5), px(1.5), cx, top, z + 0.04); B(c, 0.8, long, px(1), cx, top - long / 2, z);
        for (const s of [-1, 1]) B(c, 0.26, 0.26, px(1), cx + s * 0.27, top - long - 0.1, z);
        B(trim, 0.8, px(1), px(1.4), cx, top - 0.2, z + 0.01); B(trim, 0.3, 0.3, px(1.4), cx, top - long * 0.5, z + 0.01, E(0, 0, Math.PI / 4));
      });
    }
    for (const l of lamps) {                                 // a lamp on a chain
      const z = -0.75, g = gemMats[l.color];
      for (let y = l.top - 0.06; y > l.y + 0.34; y -= 0.16) B(iron, px(1), px(1.6), px(1), l.x, y, z, E(0, (Math.round(y * 6) & 1) * 1.57, 0));
      add(iron, new THREE.ConeGeometry(0.26, 0.18, 4).rotateY(Math.PI / 4), l.x, l.y + 0.27, z); B(g, 0.24, 0.3, 0.24, l.x, l.y, z); B(iron, 0.36, px(1), 0.36, l.x, l.y - 0.18, z);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(iron, px(1), 0.34, px(1), l.x + sx * 0.15, l.y, z + sz * 0.15);
    }
    if (jars.length) {
      const clay = (D.clay || [0xc87850]).map((c) => plain(c));
      for (const [x, y] of jars) for (let k = 0, n = 2 + Math.floor(dice() * 2); k < n; k++) {
        const s = 0.7 + dice() * 0.5, m = clay[Math.floor(dice() * clay.length)], cx = x + 0.15 + k * 0.45, z = -1.1 + dice() * 0.35;
        add(m, new THREE.LatheGeometry([[0.001, 0], [0.13, 0], [0.24, 0.2], [0.25, 0.34], [0.12, 0.5], [0.11, 0.56], [0.17, 0.6], [0.12, 0.6]].map(([a, b]) => new THREE.Vector2(a * s, b * s)), 8), cx, y, z);
        B(clay[0] === m && clay[1] ? clay[1] : m, 0.5 * s, px(1), 0.5 * s, cx, y + 0.27 * s, z);
      }
    }
    if (planters.length) {                                   // beds of roses
      const bush = plain(0x3f8a5c), bloom = ['rose', 'blush'].map((c) => capMats[c]);
      for (const [x, y] of planters) {
        const cx = x + 0.5, z = -1.12; box(propRock, 1.5, 0.34, 0.5, cx, y + 0.17, z);
        for (let k = 0; k < 7; k++) B(bush, 0.3 + dice() * 0.2, 0.25 + dice() * 0.35, 0.32, cx - 0.62 + k * 0.205, y + 0.42 + dice() * 0.2, z + (dice() - 0.5) * 0.12);
        for (let k = 0; k < 8; k++) { const s = px(2 + Math.floor(dice() * 2)); B(bloom[k & 1], s, s, s, cx - 0.65 + dice() * 1.3, y + 0.5 + dice() * 0.42, z + 0.14 + dice() * 0.1); }
      }
    }
    for (const [x, y] of ovens) {                            // a kiln against the back wall, still hot
      const cx = x + 0.5, z = -1.05;
      for (const s of [-1, 1]) box(propRock, 0.42, 1.0, 0.8, cx + s * 0.56, y + 0.5, z);
      box(propRock, 1.54, 0.3, 0.8, cx, y + 1.15, z); box(propRock, 1.2, 0.26, 0.7, cx, y + 1.43, z); box(propRock, 0.5, 0.5, 0.5, cx, y + 1.8, z);
      B(dark, 0.72, 1.0, 0.3, cx, y + 0.5, z - 0.25); for (let k = 0; k < 7; k++) B(gemMats[k & 1 ? 'orange' : 'amber'], 0.12 + dice() * 0.12, 0.1 + dice() * 0.12, 0.14, cx - 0.28 + k * 0.093, y + 0.08, z + 0.05 + dice() * 0.2, E(dice(), dice(), dice()));
      B(gemMats.orange, 0.7, 0.34, px(1), cx, y + 0.3, z - 0.08);
    }
    if (D.pipes) {                                           // copper pipes along the back wall
      const copper = plain(D.pipes, { roughness: 0.5, metalness: 0.25 }), seen = new Set();
      for (const [x, y] of grounds) {
        if (seen.has(cellKey(x, y))) continue;
        let x1 = x; while (grounds.some((c) => c[0] === x1 + 1 && c[1] === y) && upFrom(x1 + 1, y) >= 4) { x1++; seen.add(cellKey(x1, y)); }
        if (x1 - x < 4 || upFrom(x, y) < 4) continue;
        const py = y + 2.55, z = -1.38; add(copper, new THREE.CylinderGeometry(0.11, 0.11, x1 - x + 1, 7).rotateZ(Math.PI / 2), (x + x1 + 1) / 2, py, z);
        for (let k = x; k <= x1 + 1; k += 2) add(copper, new THREE.CylinderGeometry(0.16, 0.16, 0.14, 7).rotateZ(Math.PI / 2), k, py, z);
        const drop = x + 1 + Math.floor(dice() * (x1 - x)), up = upFrom(drop, y); if (up < 14) add(copper, new THREE.CylinderGeometry(0.09, 0.09, up - 2.55, 7), drop + 0.5, y + (up + 2.55) / 2, z);
      }
    }

    // ── platforms: a thin ledge, held up from behind or hung from the roof ──
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (level.calm || G.get(x, y) !== '-' || G.get(x - 1, y) === '-') continue;
      let x1 = x; while (G.get(x1 + 1, y) === '-') x1++;
      const w = x1 - x + 1, cx = x + w / 2, top = y + 1, up = upFrom(x, y + 1);
      if (D.ledge === 'stone') { for (let k = x; k <= x1; k++) box(propRock, 0.97, 0.22, 2.3, k + 0.5, top - 0.11, -0.3); } else for (let k = 0; k < 6; k++) B(wood, w - 0.04, 0.13, 0.36, cx + (dice() - 0.5) * 0.08, top - 0.065, -1.3 + k * 0.4);
      if (up < 7 && D.ledge !== 'stone') for (const s of [-1, 1]) for (const z of [-1.2, 0.6]) B(rope, px(1), up, px(1), cx + s * (w / 2 - 0.12), top + up / 2, z);
      else for (const s of w > 1 ? [-1, 1] : [0]) { const bx = cx + s * (w / 2 - 0.35); if (D.ledge === 'stone') { box(propRock, 0.3, 0.3, 0.9, bx, top - 0.36, -1.0); box(propRock, 0.26, 0.26, 0.5, bx, top - 0.62, -1.2); } else B(wood, 0.12, 0.12, 1.3, bx, top - 0.5, -0.95, E(-0.8, 0, 0)); }
    }

    // ── pits and the fixed parts of traps ──
    const spike = (x, y, z, h) => add(steel, new THREE.ConeGeometry(0.11, h, 4).translate(0, h / 2, 0), x, y, z, E((dice() - 0.5) * 0.15, dice() * 3, (dice() - 0.5) * 0.15));
    for (const t of traps) {
      const w = t.x1 - t.x0 + 1, cx = t.x0 + w / 2;
      if (t.roof === undefined) {
        if (t.kind === 'spikes') for (let k = 0; k < w * 3; k++) for (const z of [-1.1, -0.55, 0, 0.55, 1.05]) spike(t.x0 + (k + 0.5) / 3 + (dice() - 0.5) * 0.1, t.y, z + (dice() - 0.5) * 0.2, 0.45 + dice() * 0.3);
        else if (t.kind === 'embers') for (let k = 0; k < w * 11; k++) B(k % 3 ? gemMats[k % 2 ? 'orange' : 'amber'] : dark, 0.14 + dice() * 0.2, 0.1 + dice() * 0.16, 0.14 + dice() * 0.2, t.x0 + dice() * w, t.y + 0.06, -1.3 + dice() * 2.6, E(dice() * 3, dice() * 3, 0));
        else {                                               // water: a tinted block of it with a bright skin
          const c = new THREE.Color(T.waterTint || 0x2fb8c8), deep = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.8, 2.9), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.22, transparent: true, opacity: 0.5, roughness: 0.1, metalness: 0.2, depthWrite: false }));
          deep.position.set(cx, t.y + 0.4, 0); group.add(deep);
        }
      } else if (t.kind === 'spikes' || t.kind === 'flame') {
        for (let k = 0; k < w; k++) { B(iron, 0.94, 0.05, 1.9, t.x0 + k + 0.5, t.y + 0.025, 0); for (const a of [-0.3, 0, 0.3]) if (t.kind === 'flame') B(dark, 0.14, 0.02, 1.6, t.x0 + k + 0.5 + a, t.y + 0.055, 0); else for (const z of [-0.6, 0, 0.6]) B(dark, 0.18, 0.02, 0.18, t.x0 + k + 0.5 + a, t.y + 0.055, z); }
      } else if (t.kind === 'blade') { B(iron, 0.9, 0.16, 0.5, cx, t.roof - 0.08, 0); B(iron, 0.2, 0.3, 0.3, cx, t.roof - 0.28, 0); }
      else if (t.kind === 'rock') for (const s of [-1, 1]) B(dark, px(1), 0.02, 1.2, t.x0 + 0.5 + s * 0.5, t.roof - 0.01, 0);
    }
  };
  draw.taken = [...ovens, ...planters, ...jars];      // where the houses of a visit must not stand (src/village.js)
  return draw;
}
