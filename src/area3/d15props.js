// What dungeon 15 puts in its rooms (kinds named by d15rooms.js): glass lamps in copper cages, copper statues gone green, great pipes,
// the pipes that feed the fountain, the doors and pipes of the mazes, and the fireflies, lotus and willow-strands of the drowned halls.
// props3.js calls `lights` before the stone is lit and `draw` after the rest of the scenery (hooks in the theme's `area3`).
const HUE = { teal: 0x40e8b8, amber: 0xff9a3c };
// a small steady pseudo-random number from a seed, so that a scene does not change when its neighbours do
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export const lights = {
  glamp(f, { addLight, halos, THREE }) { const c = new THREE.Color(HUE[f.hue] || HUE.amber), y = f.y + 1 - (f.hang || 1) - 0.2; addLight(c, f.x + 0.5, y, -0.3, 11, 10); halos.push({ color: c, x: f.x + 0.5, y, z: -0.3, size: 3.4 }); },
  cstatue(f, { addLight, halos, THREE }) {
    const c = new THREE.Color(HUE[f.hue] || HUE.teal), big = f.big ? 1.6 : 1, y = f.y + (f.small ? 1.6 : 2.0) * big;
    addLight(c, f.x + 0.5, y, -0.4, f.small ? 4.5 : 8, f.small ? 6 : 8.5); if (!f.small) halos.push({ color: c, x: f.x + 0.5 + 0.4 * big, y: y + 0.3, z: -0.8, size: 1.8 });
  },
  cfeed(f, { addLight, halos, THREE }) { const c = new THREE.Color(0x70f0e0); addLight(c, (f.x0 + f.x1 + 1) / 2, f.y + 3.4, 0.2, 10, 10); halos.push({ color: c, x: (f.x0 + f.x1 + 1) / 2, y: f.y + 3.4, z: 0.2, size: 4.2 }); },
  fen(f, { addLight, halos, THREE }) {
    const c = new THREE.Color(0xb8ff70);
    for (let i = f.x + 4, k = 0; i < f.x1 - 2; i += 9, k++) { const x = i + hash(i) * 3, y = f.y + 1.4 + hash(i + 5) * 2.4; addLight(c, x, y, 0.1, 2.2, 4.5); halos.push({ color: c, x, y, z: 0.1, size: 1.3 }); }
  },
  cpipe(f, { addLight, THREE }) { if (f.hue === 'teal') addLight(new THREE.Color(0x60e8c0), (f.x + f.x1) / 2, f.y - 1.2, -0.3, 3.5, 9); },
  bridge(f, { addLight, THREE }) { for (let k = 2; k < f.hs.length - 1; k += 5) addLight(new THREE.Color(k % 10 < 5 ? HUE.amber : HUE.teal), f.x + k + 0.5, f.hs[k] + 1.3, 0.2, 6, 6.5); },
  mdoor() {}, cmist() {},
  cmaze() {},
  cpipecol() {},
};

export function draw(feats, { THREE, tools, dice, grounds, ceilings, plain, lit, B, seg, cyl }) {
  const { add, takesBakedLight } = tools, E = (x, y, z) => new THREE.Euler(x, y, z);
  const copper = plain(0xc87a44, { roughness: 0.42, metalness: 0.4 }), copperDk = plain(0x7a4a2c, { roughness: 0.6, metalness: 0.3 });
  const patina = plain(0x58b8a0, { roughness: 0.8, emissive: 0x143a30, emissiveIntensity: 0.5 }), patinaLt = plain(0x9ae8cc, { roughness: 0.8, emissive: 0x2a5a48, emissiveIntensity: 0.5 });
  const iron = plain(0x3a4a50, { roughness: 0.7, metalness: 0.3 });
  const glass = { teal: lit(HUE.teal, 1.5), amber: lit(HUE.amber, 1.5) };
  const water = takesBakedLight(new THREE.MeshStandardMaterial({ color: 0x58d8c0, emissive: 0x58d8c0, emissiveIntensity: 0.5, transparent: true, opacity: 0.6, roughness: 0.15 }), true);
  const reed = plain(0x6a9a4a, { emissive: 0x1c3a14, emissiveIntensity: 0.4 }), leaf = plain(0x4c9a58, { emissive: 0x1a4a22, emissiveIntensity: 0.55 });
  const lilyPad = plain(0x4ea058, { emissive: 0x1c5a28, emissiveIntensity: 0.55 }), petal = lit(0xffa070, 0.9), petalHeart = lit(0xffe090, 1.8);
  const fly = new THREE.MeshBasicMaterial({ color: 0xe8ffa0 }), flyDim = new THREE.MeshBasicMaterial({ color: 0x9ae8a0 });
  const veil = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false });
  const tint = (x0, x1, y0, y1, c, op) => add(veil(c, op), new THREE.PlaneGeometry(x1 - x0 + 1, y1 - y0 + 1), (x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2, -1.36);
  const ring = (mat, rad, tube, x, y, z, rotX = Math.PI / 2) => add(mat, new THREE.TorusGeometry(rad, tube, 6, 14).rotateX(rotX), x, y, z);

  for (const f of feats) {
    if (f.kind === 'glamp') {                                                    // a glass lamp in a copper cage, hung on a chain
      const cx = f.x + 0.5, top = f.y + 1, y = top - f.hang - 0.2, z = -0.4, g = glass[f.hue] || glass.amber;
      for (let yy = top - 0.06; yy > y + 0.34; yy -= 0.16) B(iron, 0.03, 0.12, 0.03, cx, yy, z, E(0, (Math.round(yy * 6) & 1) * 1.57, 0));
      add(copper, new THREE.ConeGeometry(0.3, 0.2, 6).rotateY(Math.PI / 6), cx, y + 0.34, z);
      B(g, 0.22, 0.36, 0.22, cx, y, z);
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(copper, 0.035, 0.4, 0.035, cx + dx * 0.14, y, z + dz * 0.14);
      B(copper, 0.38, 0.05, 0.38, cx, y - 0.22, z); add(copperDk, new THREE.ConeGeometry(0.1, 0.16, 5).rotateX(Math.PI), cx, y - 0.34, z);
    } else if (f.kind === 'cstatue') {                                           // a copper figure gone green, a lantern held up in one hand
      const big = f.big ? 1.6 : 1, cx = f.x + 0.5, z = -1.05, face = f.dir || 1, s = f.small ? 0.75 : 1, k = big * s;
      B(iron, 1.0 * k, 0.5 * k, 0.7 * k, cx, f.y + 0.25 * k, z); B(copper, 1.06 * k, 0.07, 0.76 * k, cx, f.y + 0.52 * k, z);
      const robe = [[0.01, 0], [0.36, 0], [0.32, 0.5], [0.22, 1.0], [0.2, 1.3], [0.01, 1.38]].map(([a, b]) => new THREE.Vector2(a * k, b * k));
      add(patina, new THREE.LatheGeometry(robe, 10), cx, f.y + 0.55 * k, z);
      B(copper, 0.46 * k, 0.1 * k, 0.3 * k, cx, f.y + 1.1 * k, z);                  // a belt of copper
      add(patinaLt, new THREE.SphereGeometry(0.17 * k, 8, 6), cx, f.y + 2.0 * k, z);
      add(copper, new THREE.ConeGeometry(0.2 * k, 0.28 * k, 6), cx, f.y + 2.26 * k, z);       // a copper crown
      B(patina, 0.72 * k, 0.13 * k, 0.17 * k, cx, f.y + 1.72 * k, z);                // shoulders
      B(patina, 0.12 * k, 0.55 * k, 0.12 * k, cx + 0.38 * k * face, f.y + 2.05 * k, z);     // the raised arm
      B(glass[f.hue] || glass.teal, 0.2 * k, 0.26 * k, 0.2 * k, cx + 0.42 * k * face, f.y + 2.45 * k, z);
      B(copper, 0.28 * k, 0.05 * k, 0.28 * k, cx + 0.42 * k * face, f.y + 2.28 * k, z); B(copper, 0.26 * k, 0.05 * k, 0.26 * k, cx + 0.42 * k * face, f.y + 2.66 * k, z);
      for (let q = 0; q < 5; q++) B(patinaLt, 0.05 * k, (0.2 + hash(f.x * 3 + q) * 0.4) * k, 0.05 * k, cx + (hash(f.x + q * 7) - 0.5) * 0.5 * k, f.y + (0.9 + hash(q + f.y) * 0.4) * k, z + 0.22 * k);        // streaks of verdigris
    } else if (f.kind === 'cpipecol') {                                          // a great upright pipe: flanges, a valve wheel, green streaks
      const r = f.big ? 0.5 : 0.36, h = f.top - f.y, cx = f.x + 0.5, z = -0.8;
      cyl(copperDk, r + 0.26, r + 0.22, 0.32, cx, f.y, z, 10);
      cyl(copper, r, r, h - 0.3, cx, f.y + 0.3, z, 12);
      for (let yy = f.y + 1.2; yy < f.top - 0.6; yy += 3) { cyl(copperDk, r + 0.12, r + 0.12, 0.2, cx, yy, z, 12); ring(copper, r + 0.08, 0.04, cx, yy + 0.2, z); }
      cyl(copperDk, r + 0.3, r + 0.2, 0.5, cx, f.top - 0.5, z, 10);
      const vy = f.y + Math.min(h * 0.4, 3.2); ring(iron, 0.3, 0.035, cx, vy, z + r + 0.2, 0); B(iron, 0.55, 0.05, 0.05, cx, vy, z + r + 0.2); B(iron, 0.05, 0.55, 0.05, cx, vy, z + r + 0.2); B(iron, 0.08, 0.08, 0.2, cx, vy, z + r + 0.1);
      for (let q = 0; q < Math.floor(h * 1.2); q++) { const a = (hash(f.x * 9 + q) - 0.5) * 2.2, hh = 0.4 + hash(q + f.x) * 1.8, yy = f.y + 0.5 + hash(q * 3 + f.y) * (h - 1.2); B(patinaLt, 0.07, hh, 0.04, cx + Math.sin(a) * (r + 0.02), yy, z + Math.cos(a) * (r + 0.02)); }
    } else if (f.kind === 'cpipe') {                                             // a pipe along the roof, with flanges and a valve
      const x0 = f.x, x1 = (f.x1 ?? f.x) + 1, r = f.big ? 0.36 : 0.22, z = f.hangs ? -1.05 : -0.95, len = x1 - x0, y = f.y - (f.big ? 0.5 : 0.3);
      B(copper, len, r * 2, r * 2, (x0 + x1) / 2, y, z);
      for (let X = x0 + 1; X < x1 - 0.5; X += 4) { B(copperDk, 0.22, r * 2 + 0.2, r * 2 + 0.2, X, y, z); B(iron, 0.06, 0.8 + r, 0.06, X, y + r + 0.4, z); }
      for (let X = x0 + 2.5; X < x1 - 1; X += 5 + (Math.floor(X) % 3)) B(patinaLt, 0.5 + hash(X) * 0.8, 0.05, r * 1.4, X, y + r + 0.02, z + 0.02);
      for (let X = x0 + 3; X < x1 - 2; X += 11) { ring(iron, 0.22, 0.03, X, y - r - 0.22, z + 0.05, 0); B(iron, 0.4, 0.04, 0.04, X, y - r - 0.22, z + 0.05); B(iron, 0.05, 0.22, 0.05, X, y - r - 0.1, z + 0.05); }
    } else if (f.kind === 'cfeed') {                                             // the fountain's feed: a pipe from the roof into the bowl, and two spouts at the sides
      const cx = (f.x0 + f.x1 + 1) / 2, wd = (f.x1 - f.x0 + 1) / 2, y = f.y, rim = wd - 0.15, topY = f.top;
      cyl(copper, 0.2, 0.2, topY - (y + 3.6), cx, y + 3.6, -0.2, 10); ring(copperDk, 0.27, 0.05, cx, topY - 0.7, -0.2); ring(copperDk, 0.27, 0.05, cx, y + 4.6, -0.2);
      add(copper, new THREE.ConeGeometry(0.28, 0.5, 8).rotateX(Math.PI), cx, y + 3.45, -0.2);
      for (let t = 0; t < 3.2; t += 0.18) B(water, 0.09, 0.2, 0.09, cx, y + 3.2 - t * 0.35 - Math.max(0, t - 1.5) * 0.2, -0.2);
      ring(copper, rim, 0.07, cx, y + 0.5, -0.2, Math.PI / 2); // the rim of the basin
      for (const s of [-1, 1]) {
        const px = cx + s * (wd + 0.6), py = y + 2.6;
        B(copper, 0.5, 0.3, 0.3, px, py, -0.95); B(copperDk, 0.12, 0.42, 0.42, px - s * 0.2, py, -0.95);                 // a spout out of the wall
        B(copper, 0.2, 0.2, 0.5, px - s * 0.35, py - 0.1, -0.95);
        B(copper, 0.28, topY - py, 0.28, px + s * 0.1, (topY + py) / 2, -1.0);
        for (let t = 0; t < 14; t++) { const u = t * 0.12; B(water, 0.07, 0.1, 0.07, px - s * (0.4 + u * 0.9), py - 0.15 - u * u * 1.5, -0.95 + u * 0.12); }
      }
    } else if (f.kind === 'cmaze') {                                             // a maze: the wall dark and brown, a copper pipe along each row of chambers
      tint(f.x, f.x1, f.y, f.top, 0x10242a, 0.4);
      const edge = lit(0xffb070, 0.8), post = lit(0x70f0d0, 0.7);                // a lit lattice over the front, so that the chambers show as a maze
      for (const b of f.bases) {
        B(edge, f.x1 - f.x + 1, 0.07, 0.07, (f.x + f.x1 + 1) / 2, b - 0.02, 1.0);
        for (let X = f.x + f.cw - 1; X < f.x1; X += f.cw) B(post, 0.07, f.ch - 1, 0.07, X + 0.5, b + (f.ch - 1) / 2, 1.0);
        const y = b + f.ch - 1.35;
        B(copper, f.x1 - f.x + 1, 0.2, 0.2, (f.x + f.x1 + 1) / 2, y, -1.2);
        for (let X = f.x + 0; X <= f.x1; X += f.cw) { B(copperDk, 0.2, 0.34, 0.34, X + 0.5, y, -1.2); }
        for (let X = f.x + 2; X <= f.x1; X += f.cw) B(patinaLt, 0.7, 0.05, 0.25, X + 0.5, y + 0.12, -1.19);
      }
    } else if (f.kind === 'bridge') {                                            // the bridge, made to show: pale rails, glass beads, a glow under the planks
      const n = f.hs.length, pale = lit(0xc8fff0, 0.55), g = [glass.amber, glass.teal];
      for (const z of [-0.9, 0.9]) for (let k = 0; k + 1 < n; k++) seg(pale, f.x + k + 0.5, f.hs[k] + 1.12, f.x + k + 1.5, f.hs[k + 1] + 1.12, z, 0.05);
      for (let k = 1; k < n - 1; k += 3) for (const z of [-0.9, 0.9]) B(g[(k / 3 + (z > 0 ? 1 : 0)) & 1], 0.1, 0.1, 0.1, f.x + k + 0.5, f.hs[k] + 1.2, z);
      for (let k = 0; k < n; k++) B(lit(0xffb070, 0.5), 1, 0.04, 1.7, f.x + k + 0.5, f.hs[k] - 0.16, 0);
    } else if (f.kind === 'cmist') {                                             // low drifting mist, sea green
      const w = f.x1 - f.x + 1, mist = veil(0x8ae8d0, 0.07);
      for (const [z, hh, yy] of [[0.8, 1.2, 0.7], [-0.3, 1.8, 1.2], [0.3, 1.0, 0.3], [-0.9, 2.4, 1.6]]) add(mist, new THREE.PlaneGeometry(w, hh), f.x + w / 2, f.y + yy, z);
    } else if (f.kind === 'mdoor') {                                             // a copper lintel over a door of the maze
      const cx = f.x + 0.5;
      B(copper, 1.3, 0.16, 0.5, cx, f.y + 3.12, 0.75); B(copperDk, 1.1, 0.12, 0.5, cx, f.y + 2.96, 0.75);
      B(patina, 0.5, 0.1, 0.5, cx, f.y + 3.25, 0.75);
    } else if (f.kind === 'fen') {                                               // the drowned hall: a green wall, fireflies, willow strands
      tint(f.x, f.x1, f.y - 3, f.top, 0x0c3a28, 0.22);
      const n = Math.floor((f.x1 - f.x) * 1.6);
      for (let k = 0; k < n; k++) { const x = f.x + hash(f.x + k * 3) * (f.x1 - f.x), y = f.y + 0.6 + hash(k + f.x * 7) * 5, z = -1.1 + hash(k * 5 + f.x) * 2.2; B(k % 3 ? flyDim : fly, 0.06, 0.06, 0.06, x, y, z); }
      for (const [x, y] of ceilings) {
        if (x < f.x || x > f.x1 || dice() > 0.3) continue;
        const len = 1.4 + dice() * 3, z = -1.1 + dice() * 1.5, X = x + dice();
        B(reed, 0.04, len, 0.04, X, y + 1 - len / 2, z);
        for (let q = 0.3; q < len; q += 0.5) B(leaf, 0.2, 0.05, 0.12, X + (q % 1 ? 0.1 : -0.1), y + 1 - q, z, E(0, 0, q % 1 ? 0.5 : -0.5));
      }
    } else if (f.kind === 'water' && !f.deep) {                                  // lily pads and lotus on a shallow pool
      const w = f.x1 - f.x + 1;
      for (let k = 0; k < w; k++) {
        const x = f.x + k + hash(f.x * 3 + k) * 0.8, z = -0.9 + hash(f.x + k * 11) * 1.8, yy = f.y + 0.53;
        add(lilyPad, new THREE.CylinderGeometry(0.34, 0.34, 0.03, 8), x, yy, z);
        if (hash(f.x + k * 13) < 0.5) { for (let p = 0; p < 6; p++) { const a = p * 1.047; B(petal, 0.07, 0.2, 0.05, x + Math.cos(a) * 0.1, yy + 0.12, z + Math.sin(a) * 0.1, E(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5)); } B(petalHeart, 0.1, 0.1, 0.1, x, yy + 0.1, z); }
      }
    }
  }
  void grounds; void seg; void tint;
}
