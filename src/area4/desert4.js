// The land of dungeon 18, the Wave Rock Desert: sand, banded rock, cactus and palm, a clay city, natural tunnels.
// props4.js calls `lights` before the land is lit and `dress` when it is drawn, with its own tools (see the kit it passes).
// The rooms are the wood's (pieces4.js: the same shapes read as dunes, oases and canyons here) and two of the desert's own.
export const DESERT4 = {
  lights({ feats, addLight, halos, surfAt }) {
    for (const f of feats) {
      if (f.kind === 'house') { const mx = (f.x + f.x1 + 1) / 2; addLight('amber', mx, f.y + 2.2, -0.8, f.deep ? 5 : 2.6, 6); if (f.two) addLight('gold', mx + 0.5, f.y + 7.4, -0.9, f.deep ? 4 : 2, 5); }
      else if (f.kind === 'claycity' && f.y < surfAt(f.x)) for (let x = f.x + 4; x < f.x1; x += 9) addLight(x % 18 < 9 ? 'amber' : 'pink', x, f.y + 9, 0.5, 6, 11);
      else if (f.kind === 'waverock') { addLight('amber', (f.x + f.x1) / 2, f.y + 3, 0.8, 7, 12); addLight('pink', f.x + 4, f.y + 6, 0.6, 5, 10); }
      else if (f.kind === 'greattree') { addLight('gold', f.x + 0.5, f.y + 9, -1.2, 12, 14); halos.push({ color: 'gold', x: f.x + 0.5, y: f.y + 10.5, z: -2.2, size: 9 }); }
    }
  },

  dress(K) {
    const { THREE, A, level, G, W, H, feats, grounds, surf, surfAt, inGulf, roofOver, groundUnder, r, R, pickOf, E, px, lerp, add, B, cyl, blob, along, plain, soft, group, gemMats, propRock, timber, flame, water, LEAFU, lanternAt, hang, GLOW } = K;
    const sand = plain(0xf0d090), sandPale = plain(0xffe8b8), sandDark = plain(0xc89a58), straw = [0xd8c070, 0xc0a858, 0xe8d890].map((c) => soft(c, 0.25));
    const STRATA = [0xb8502c, 0xd07a44, 0xe8a868, 0xa8442a, 0xc86238, 0xf0c088].map((c) => plain(c)), adobe = plain(0xd89a62), adobeDark = plain(0xa86a40), adobePale = plain(0xf0c088), clay = plain(0xb85a34);
    const cactus = soft(0x3e8a4a, 0.2), cactusDark = soft(0x2a6a3a, 0.2), frond = [0x2f7a3a, 0x4a9a44, 0x78c058].map((c) => soft(c, 0.25)), palmBark = plain(0x8a6a44), bone = plain(0xf4ecd8), dead = plain(0x9a8468);
    const bloom = [0xff6a8a, 0xffd050, 0xffffff, 0xff9a4a].map((c) => plain(c, { emissive: c, emissiveIntensity: 0.7 })), cloth = [0xc8323a, 0x2a8a9a, 0xe8b030, 0x7a3a9a, 0xf0f0e0].map((c) => plain(c, { side: THREE.DoubleSide }));
    const dark = plain(0x2a1810), glass = (c) => gemMats[c], open = (x, y) => y >= surf[x];
    const under = (x, y) => y < surfAt(Math.floor(x));

    // ───────── plants and rocks ─────────
    const palm = (x, y, z, s, glow = false) => {
      const h = R(4.5, 6.5) * s, lean = R(-1.2, 1.2) * s, LF = glow ? LEAFU.slice(1, 4) : frond; let cx = x, cy = y;
      for (let k = 0; k < 6; k++) { const t = (k + 1) / 6, nx = x + lean * t * t, ny = y + h * t; along(palmBark, cx, cy - 0.03, nx, ny + 0.03, z, 0.2 * s * (1 - t * 0.35), 0.19 * s * (1 - t * 0.4), 7); B(dark, 0.42 * s * (1 - t * 0.35), px(1), 0.42 * s * (1 - t * 0.35), nx, ny, z); cx = nx; cy = ny; }
      for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.28 + R(-0.2, 0.2), len = R(1.7, 2.5) * s, c = Math.cos(a), q = Math.sin(a), droop = R(0.35, 0.7); for (let j = 0; j < 3; j++) { const d0 = len * j / 3, d1 = len * (j + 1) / 3, dy = -droop * (j * j) * 0.35 * s + 0.35 * s * (j === 0 ? 1 : 0); add(pickOf(LF), new THREE.BoxGeometry(len / 3 + 0.05, px(1.2), 0.42 * s * (1 - j * 0.28)), cx + c * (d0 + d1) / 2, cy + 0.15 * s + dy - droop * j * 0.22 * s, z + q * (d0 + d1) / 2 * 0.55, E(0, -a, -droop * (j + 0.4) * 0.5 * (c >= 0 ? 1 : -1) * Math.abs(c))); } }
      for (let k = 0; k < 3; k++) blob(palmBark, 0.16 * s, 0.16 * s, 0.16 * s, cx + R(-0.25, 0.25) * s, cy - 0.12 * s, z + R(-0.15, 0.2) * s, 0);
    };
    const saguaro = (x, y, z, s) => {
      const h = R(2.6, 4.4) * s, rad = 0.28 * s; cyl(cactus, rad, rad * 0.95, h, x, y - 0.05, z, 9); blob(cactus, rad * 0.95, rad * 0.8, rad * 0.95, x, y + h - 0.02, z, 1);
      for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; B(cactusDark, px(0.8), h * 0.96, px(0.8), x + Math.cos(a) * rad, y + h / 2, z + Math.sin(a) * rad); }
      for (const sd of r() < 0.3 ? [1] : r() < 0.5 ? [-1] : [-1, 1]) { const ay = y + h * R(0.3, 0.55), out = R(0.55, 0.85) * s, up = R(0.8, 1.7) * s, ar = rad * 0.62; along(cactus, x + sd * rad * 0.6, ay, x + sd * out, ay, z, ar, ar, 7); cyl(cactus, ar, ar * 0.95, up, x + sd * out, ay - ar * 0.4, z, 7); blob(cactus, ar, ar * 0.8, ar, x + sd * out, ay + up - ar * 0.4, z, 0); if (r() < 0.5) B(pickOf(bloom), px(2.4), px(2), px(2.4), x + sd * out, ay + up + ar * 0.5, z); }
      if (r() < 0.6) for (let k = 0; k < 3; k++) B(pickOf(bloom), px(2.4), px(2), px(2.4), x + R(-0.15, 0.15), y + h + rad * 0.7, z + R(-0.15, 0.15));
    };
    const barrel = (x, y, z, s) => { blob(cactus, 0.3 * s, 0.34 * s, 0.3 * s, x, y + 0.28 * s, z, 1); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; B(cactusDark, px(0.8), 0.5 * s, px(0.8), x + Math.cos(a) * 0.29 * s, y + 0.28 * s, z + Math.sin(a) * 0.29 * s); } B(pickOf(bloom), px(3), px(2), px(3), x, y + 0.62 * s, z); };
    const deadTree = (x, y, z, s) => { const h = R(2.4, 4) * s, lean = R(-0.5, 0.5); along(dead, x, y - 0.05, x + lean, y + h, z, 0.2 * s, 0.09 * s, 6); for (let k = 0; k < 6; k++) { const t = R(0.4, 1), bx = x + lean * t, by = y + h * t, a = R(-1.3, 1.3), len = R(0.7, 1.7) * s; along(dead, bx, by, bx + Math.sin(a) * len, by + Math.cos(a) * len * 0.8, z + R(-0.2, 0.2), 0.07 * s, 0.025 * s, 5); } };
    const hoodoo = (x, y, z, s, tall = R(3, 7)) => {                                  // a spire of banded rock with a wider cap
      let cy = y - 0.3, rad = R(0.6, 1.0) * s; const n = Math.max(3, Math.round(tall * s / 0.9));
      for (let k = 0; k < n; k++) { const hgt = R(0.5, 1.3), nr = rad * R(0.88, 1.1); add(STRATA[(k + Math.floor(x)) % STRATA.length], new THREE.CylinderGeometry(nr, rad, hgt, 8).translate(0, hgt / 2, 0), x + R(-0.05, 0.05), cy, z); cy += hgt; rad = Math.max(0.42 * s, nr * 0.97); }
      add(STRATA[0], new THREE.CylinderGeometry(rad * 1.5, rad * 1.8, 0.5 * s, 8), x, cy + 0.2 * s, z); blob(STRATA[2], rad * 1.3, 0.3 * s, rad * 1.3, x, cy + 0.5 * s, z, 0);
    };
    const boulder = (x, y, z, s) => blob(pickOf(STRATA), s * R(0.7, 1.1), s * R(0.5, 0.75), s * R(0.6, 0.9), x, y + s * 0.3, z, 0);
    const tuft = (x, y, z, s = 1) => { const m = pickOf(straw); for (let k = 0; k < 4; k++) B(m, px(1), R(0.2, 0.5) * s, px(1), x + (k - 1.5) * 0.07, y + 0.14 * s, z, E(R(-0.3, 0.3), 0, (k - 1.5) * 0.3 + R(-0.15, 0.15))); };
    const bones = (x, y, z) => { for (let k = 0; k < 4; k++) along(bone, x + k * 0.16, y + 0.02, x + k * 0.16 + R(-0.1, 0.1), y + R(0.3, 0.6), z, 0.035, 0.02, 4); along(bone, x - 0.1, y + 0.06, x + 0.7, y + 0.06, z, 0.045, 0.04, 5); blob(bone, 0.17, 0.14, 0.14, x + 0.86, y + 0.14, z, 0); };
    const crystal = (x, y, z, c, s = 1) => { for (let k = 0; k < 4; k++) add(gemMats[c], new THREE.CylinderGeometry(0, R(0.1, 0.18) * s, R(0.4, 1.1) * s, 5), x + R(-0.25, 0.25) * s, y + 0.3 * s, z + R(-0.15, 0.15), E(R(-0.4, 0.4), 0, R(-0.5, 0.5))); };
    const pot = (x, y, z, s = 1) => { add(clay, new THREE.CylinderGeometry(0.16 * s, 0.11 * s, 0.2 * s, 8), x, y + 0.1 * s, z); blob(clay, 0.22 * s, 0.2 * s, 0.22 * s, x, y + 0.3 * s, z, 1); add(adobeDark, new THREE.CylinderGeometry(0.13 * s, 0.1 * s, 0.14 * s, 8), x, y + 0.52 * s, z); };
    const nearWater = (x) => feats.some((f) => f.kind === 'fountain' && Math.abs((f.x + f.x1) / 2 - x) < 11);

    // ───────── the ground everywhere ─────────
    for (const [x, y] of grounds) {
      if (open(x, y)) {
        B(sand, 1.02, px(1.6), px(3), x + 0.5, y - px(0.4), 1.5);                             // a lip of sand over the cut face
        if (r() < 0.55) B(sandPale, R(0.3, 0.8), px(0.7), px(1.4), x + r(), y + px(0.2), R(-1.3, 1.3));      // ripples
        if (r() < 0.3) tuft(x + r(), y, r() < 0.5 ? R(1.1, 1.4) : R(-1.35, -0.8), R(0.8, 1.3));
        if (r() < 0.22) B(pickOf(STRATA), R(0.1, 0.22), R(0.08, 0.16), R(0.1, 0.2), x + r(), y + 0.05, r() < 0.5 ? R(0.9, 1.4) : R(-1.4, -0.7), E(0, r() * 3, 0));
        if (r() < 0.05) barrel(x + 0.5, y, R(-1.3, -0.9), R(0.8, 1.3));
        if (r() < 0.05) B(pickOf(bloom), px(2.2), px(2), px(2.2), x + r(), y + 0.1, R(-1.3, 1.3));
        if (r() < 0.025 && !inGulf(x)) bones(x + 0.2, y, R(-1.25, -0.9));
      } else if (roofOver(x, y) - y >= 7) {                  // a great cave: pale sand, crystals, now and then a palm that glows
        if (r() < 0.4) B(sandDark, R(0.3, 0.8), px(0.7), px(1.4), x + r(), y + px(0.2), R(-1.3, 1.3));
        if (r() < 0.14) crystal(x + r(), y, R(-1.3, -0.7), pickOf(GLOW), R(0.7, 1.4));
        if (r() < 0.07 && !feats.some((f) => (f.kind === 'house') && x >= f.x - 1 && x <= f.x1 + 1)) palm(x + 0.5, y, R(-1.3, -1.0), Math.min(R(0.9, 1.5), (roofOver(x, y) - y - 1) / 7.5), true);
        if (r() < 0.2) tuft(x + r(), y, R(-1.35, -0.8));
      } else {
        if (r() < 0.2) crystal(x + r(), y, R(-1.25, -0.7), pickOf(GLOW), R(0.5, 1));
        if (r() < 0.3) B(pickOf(STRATA), R(0.1, 0.22), R(0.08, 0.16), R(0.1, 0.2), x + r(), y + 0.05, R(-1.3, -0.6), E(0, r() * 3, 0));
      }
    }
    for (let x = 2; x < W - 2; x += R(3, 7)) {                // behind the path: spires of rock, cactus, dead trees
      const cx = Math.floor(x), y = surf[cx]; if (inGulf(cx) || y <= 1 || y >= H || G.get(cx, y - 1) !== '#') continue;
      const what = r(), z = R(-2.4, -1.8);
      if (nearWater(cx)) palm(cx + 0.5, y, z, R(1.1, 1.6)); else if (what < 0.4) hoodoo(cx + 0.5, y, z, R(0.9, 1.5)); else if (what < 0.75) saguaro(cx + 0.5, y, z, R(1.1, 1.7)); else if (what < 0.9) deadTree(cx + 0.5, y, z, 1.3); else boulder(cx + 0.5, y, z, R(0.8, 1.4));
    }

    // a dead tree for each vulture to sleep on
    for (const m of level.mobs) if (m.kind === 'vulture' && !under(m.x, m.y)) { const gx = Math.floor(m.x) + 1, gy = surfAt(gx); if (gy < H && m.y - gy < 9 && m.y > gy) { along(dead, gx + 0.6, gy - 0.05, gx + 0.5, m.y + 0.9, -0.9, 0.2, 0.1, 6); along(dead, gx + 0.5, m.y - 0.35, gx - 0.9, m.y - 0.3, -0.9, 0.1, 0.06, 5); along(dead, gx + 0.5, m.y - 1.2, gx + 1.4, m.y - 0.4, -0.9, 0.08, 0.04, 5); } }

    // ───────── what the rooms name ─────────
    const house = (f) => {
      const x0 = f.x, x1 = f.x1 + 1, w = x1 - x0, mx = (x0 + x1) / 2, y = f.y, zb = -1.36, wall = f.deep ? adobeDark : adobe;
      B(wall, w, 4, 0.22, mx, y + 2, zb);                                                     // the back wall of the room
      for (let x = x0 + 1.4; x < x1 - 1; x += R(2.2, 3.2)) { B(dark, 0.6, 0.9, 0.06, x, y + 2.3, zb + 0.13); B(glass(r() < 0.5 ? 'amber' : 'gold'), 0.36, 0.6, 0.05, x, y + 2.3, zb + 0.16); B(adobePale, 0.8, 0.12, 0.14, x, y + 1.78, zb + 0.14); }
      for (const ex of [x0 + 0.22, x1 - 0.22]) { B(wall, 0.44, 4, 0.44, ex, y + 2, 1.26); B(adobePale, 0.56, 0.2, 0.56, ex, y + 3.9, 1.26); B(wall, 0.44, 4, 0.3, ex, y + 2, zb + 0.2); }      // door posts front and back
      for (let x = x0 + 0.6; x < x1; x += 1.1) add(timber, new THREE.CylinderGeometry(0.09, 0.09, 0.7, 6).rotateX(Math.PI / 2), x, y + 4.42, 1.6);      // beam ends under the roof
      B(adobePale, w + 0.3, 0.16, 3.3, mx, y + 5.02, 0.02); B(wall, w + 0.1, 0.6, 0.24, mx, y + 5.3, zb);      // the roof's lip, and a low wall along its back
      for (let x = x0 + 0.3; x < x1; x += 0.9) B(wall, 0.42, 0.3, 0.24, x, y + 5.72, zb);
      for (let k = 0; k < w / 3; k++) pot(R(x0 + 0.8, x1 - 0.8), y + 5.1, R(-1.15, -0.8), R(0.8, 1.4));
      if (r() < 0.7) { const ax = R(x0 + 1.5, x1 - 1.5); B(pickOf(cloth), 2.2, 0.05, 1.1, ax, y + 3.5, -0.75, E(0.4, 0, 0)); for (const s of [-1, 1]) B(timber, px(1.2), 0.9, px(1.2), ax + s, y + 3.1, -0.3); }      // an awning over a window
      for (let k = 0; k < 2; k++) pot(R(x0 + 1, x1 - 1), y, R(-1.2, -0.9), R(0.9, 1.5));
      if (f.two) {                                             // an upper room, and a dome or a stepped top on it
        const u0 = x0 + 2, u1 = x1 - 1, um = (u0 + u1) / 2, uw = u1 - u0;
        B(wall, uw, 4, 0.22, um, y + 7, zb); B(dark, 0.6, 1.0, 0.06, um, y + 7.3, zb + 0.13); B(glass('gold'), 0.36, 0.7, 0.05, um, y + 7.3, zb + 0.16);
        for (const ex of [u0 + 0.2, u1 - 0.2]) B(wall, 0.4, 4, 0.4, ex, y + 7, zb + 0.25);
        for (let x = u0 + 0.5; x < u1; x += 1.1) add(timber, new THREE.CylinderGeometry(0.08, 0.08, 0.6, 6).rotateX(Math.PI / 2), x, y + 9.42, 1.55);
        B(adobePale, uw + 0.3, 0.16, 3.3, um, y + 10.02, 0.02);
        if (r() < 0.5) { add(wall, new THREE.SphereGeometry(Math.min(1.7, uw * 0.3), 12, 8, 0, 6.3, 0, 1.6).scale(1, 0.9, 0.5), um, y + 10.1, -0.9); B(glass('gold'), 0.12, 0.5, 0.12, um, y + 10.1 + Math.min(1.7, uw * 0.3) * 0.9 + 0.2, -0.9); }
        else for (let k = 0; k < 3; k++) B(wall, uw * (0.7 - k * 0.2), 0.5, 0.3, um, y + 10.35 + k * 0.5, zb);
      } else if (r() < 0.5) { for (const s of [-1, 1]) B(timber, px(1.4), 2.2, px(1.4), mx + s * 1.2, y + 6.2, -1.0); B(pickOf(cloth), 2.9, 0.05, 1.3, mx, y + 7.2, -0.6, E(0.2, 0, 0)); }      // a shade of cloth on the roof
    };
    for (const f of feats) {
      if (f.kind === 'tree') { const x = f.x + 0.5, z = R(-1.25, -0.85); if (under(x, f.y)) palm(x, f.y, z, Math.min(f.size, (roofOver(x, f.y) - f.y - 1) / 7.5), true); else if (nearWater(f.x)) palm(x, f.y, z, f.size * 0.9); else if (f.sort === 0) saguaro(x, f.y, z, f.size); else if (f.sort === 1) hoodoo(x, f.y, z, f.size * 0.7, R(2.5, 5)); else deadTree(x, f.y, z, f.size); }
      else if (f.kind === 'log') {                           // a natural bridge of rock: thin in the middle, thick where it springs from the cliffs
        const n = f.x1 - f.x + 2; for (let k = 0; k < n; k++) { const t = n > 1 ? k / (n - 1) : 0, th = 0.55 + 2.6 * (2 * t - 1) ** 2; B(STRATA[1], 1.02, th * 0.45, 1.9, f.x - 0.5 + k + 0.5, f.y - th * 0.225, 0); B(STRATA[3], 1.02, th * 0.3, 1.86, f.x - 0.5 + k + 0.5, f.y - th * 0.6, 0); B(STRATA[2], 1.02, th * 0.25, 1.8, f.x - 0.5 + k + 0.5, f.y - th * 0.875, 0); }
        for (let k = 0; k < n * 0.4; k++) B(sandPale, R(0.4, 0.9), px(0.8), R(0.3, 0.8), R(f.x, f.x1 + 1), f.y + px(0.3), R(-0.6, 0.6));
      } else if (f.kind === 'bridge') {                      // planks on ropes
        f.hs.forEach((h, k) => { const x = f.x + k + 0.5; B(timber, 0.86, 0.12, 1.6, x, h - 0.06, 0, E(0, R(-0.06, 0.06), 0)); if (k % 2 === 0) for (const z of [-0.8, 0.8]) B(timber, px(1.2), 1.0, px(1.2), x, h + 0.45, z); if (k + 1 < f.hs.length) for (const z of [-0.8, 0.8]) along(dead, x, h + 0.9, x + 1, f.hs[k + 1] + 0.9, z, 0.03, 0.03, 4); });
      } else if (f.kind === 'branch') { const len = f.x1 - f.x + 1; B(timber, len + 1.2, 0.14, 1.5, f.x + len / 2, f.y - 0.07, 0); for (let x = f.x; x <= f.x1 + 1; x += 1.5) for (const z of [-0.72, 0.72]) B(timber, px(1.2), 0.9, px(1.2), x, f.y + 0.4, z); for (const z of [-0.72, 0.72]) B(dead, len + 1, px(0.8), px(0.8), f.x + len / 2, f.y + 0.85, z); }
      else if (f.kind === 'trunk') { const top = f.top + (f.under ? 0.6 : 2); let cy = f.y - 0.2, k = 0; while (cy < top) { const hgt = R(0.9, 1.6); add(STRATA[(k++ + f.x) % STRATA.length], new THREE.CylinderGeometry(0.66, 0.7, hgt, 10).translate(0, hgt / 2, 0), f.x + 0.5, cy, -0.95); cy += hgt; } add(adobePale, new THREE.CylinderGeometry(0.9, 0.9, 0.3, 10), f.x + 0.5, f.y + 0.1, -0.95); }
      else if (f.kind === 'stone') {                         // a stele of clay with signs that glow
        const tall = f.tall * 1.2, x = f.x + 0.5, z = -0.85; add(adobe, new THREE.BoxGeometry(0.9, tall, 0.4), x, f.y + tall / 2 - 0.05, z, E(0, R(-0.3, 0.3), R(-0.05, 0.05))); add(adobePale, new THREE.CylinderGeometry(0.45, 0.45, 0.4, 10).rotateX(Math.PI / 2), x, f.y + tall, z); B(adobeDark, 1.2, 0.24, 0.6, x, f.y + 0.1, z);
        for (let k = 0; k < 4; k++) B(gemMats[GLOW[k % GLOW.length]], px(k % 2 ? 3 : 1.4), px(k % 2 ? 1.2 : 3), px(0.6), x + (k % 2 ? 0 : (k - 1) * 0.16), f.y + tall * (0.3 + k * 0.15), z + 0.22);
      } else if (f.kind === 'glade') { const w = f.x1 - f.x + 1; for (let k = 0; k < w * 0.5; k++) tuft(f.x + R(0, w), f.y, r() < 0.5 ? R(0.9, 1.4) : R(-1.4, -0.7), 1.3); for (let k = 0; k < w * 0.4; k++) B(pickOf(bloom), px(2.4), px(2), px(2.4), f.x + R(0, w), f.y + 0.14, R(-1.4, 1.4)); }
      else if (f.kind === 'fountain') {                      // an oasis: a pool ringed with stones, reeds, palms leaning over it
        const cx = (f.x + f.x1 + 1) / 2;
        for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; add(pickOf(STRATA), new THREE.BoxGeometry(R(0.36, 0.56), R(0.24, 0.42), R(0.36, 0.5)), cx + Math.cos(a) * 1.7, f.y + 0.14, Math.sin(a) * 0.95 - 0.05, E(0, a, 0)); }
        add(water, new THREE.CylinderGeometry(1.55, 1.55, 0.22, 16).scale(1, 1, 0.58), cx, f.y + 0.12, -0.05);
        for (let k = 0; k < 14; k++) { const a = R(2.6, 6.8), d = R(1.7, 2.1); B(frond[k % 3], px(1), R(0.6, 1.4), px(1), cx + Math.cos(a) * d, f.y + 0.5, Math.sin(a) * 1.05 - 0.1, E(R(-0.15, 0.15), 0, R(-0.15, 0.15))); }
        if (!under(cx, f.y)) for (const [dx, s] of [[-2.6, 1.2], [2.9, 1.0], [0.3, 1.45]]) palm(cx + dx, f.y, -1.25, s);
        for (let k = 0; k < 6; k++) B(pickOf(bloom), px(2.4), px(2), px(2.4), cx + R(-2.6, 2.6), f.y + 0.16, R(-1.35, -1.0));
      } else if (f.kind === 'hollow') { const cx = (f.x + f.x1 + 1) / 2, top = surfAt(cx); for (let k = 0; k < 5; k++) boulder(cx + R(-3, 3), top, R(-1.0, 0.4), R(0.8, 1.6)); deadTree(cx + 1, top, -0.6, 1.6); hoodoo(cx - 2, top, -0.9, 1.1, 4); }
      else if (f.kind === 'pillar') { for (let k = 0; k < 3; k++) boulder(R(f.x + 0.3, f.x1 + 0.7), f.y, R(0.7, 1.2), R(0.35, 0.6)); barrel((f.x + f.x1 + 1) / 2, f.y, -1.0, 1.2); }
      else if (f.kind === 'gulf') {                          // a canyon: spires of banded rock standing in it, dry roots down its lips
        const deep = f.depth || 12; for (let x = f.x + 2; x < f.x1 - 1; x += R(3.5, 7)) { const g = groundUnder(x, f.y); hoodoo(x, g, R(-1.25, -0.9), 1, Math.max(2, (f.top - g) * R(0.3, 0.75))); }
        for (const ex of [f.x - 0.02, f.x1 + 1.02]) for (let k = 0; k < 6; k++) { const len = R(0.8, 3.5); B(dead, px(1), len, px(1), ex + R(-0.03, 0.03), f.top - len / 2, R(-1.3, 1.4)); }
      } else if (f.kind === 'water') { for (let x = f.x; x <= f.x1 + 1; x += R(0.4, 0.9)) if (surfAt(x) > f.y || true) for (let k = 0; k < 2; k++) B(frond[k], px(1), R(0.4, 1.1), px(1), x + R(-0.1, 0.1), f.y + 1.3, r() < 0.5 ? R(1.1, 1.4) : R(-1.4, -1.0), E(R(-0.2, 0.2), 0, R(-0.2, 0.2))); }
      else if (f.kind === 'vine') for (let y = f.y + 0.2; y < f.top + 0.6; y += 0.5) B(dead, px(1.2), 0.5, px(1.2), f.x + 0.5 + Math.sin(y * 2) * 0.05, y, -1.38);
      else if (f.kind === 'lamp') hang(f);
      else if (f.kind === 'tunnel') {                        // a tunnel the water made: teeth of banded rock above and below, crystals that glow
        for (let x = f.x; x <= f.x1; x += R(0.6, 1.5)) { const top = roofOver(x, f.y), len = R(0.3, 1.3); if (top > f.y + 2) add(pickOf(STRATA), new THREE.CylinderGeometry(R(0.12, 0.26), 0.02, len, 6), x, top - len / 2, R(-1.35, 1.35)); }
        for (let x = f.x + 1; x < f.x1; x += R(1.8, 3.6)) { const g = groundUnder(x, f.y), len = R(0.3, 1.0); add(pickOf(STRATA), new THREE.CylinderGeometry(0.02, R(0.14, 0.3), len, 6), x, g + len / 2, R(-1.35, -0.8)); }
        for (let x = f.x + 4; x < f.x1 - 2; x += 7) { const c = GLOW[Math.floor(x / 7) % GLOW.length]; for (let k = 0; k < 3; k++) crystal(x + R(-0.9, 1.4), groundUnder(x, f.y), R(-1.3, -0.7), c, R(0.8, 1.6)); }
        if (f.wide) for (let x = f.x + 5; x < f.x1 - 4; x += R(7, 10)) { const g = groundUnder(x, f.y), top = roofOver(x, f.y), mid = (g + top) / 2; add(STRATA[1], new THREE.CylinderGeometry(0.22, 0.6, mid - g + 0.2, 8), x + 0.5, (g + mid) / 2, -1.0); add(STRATA[3], new THREE.CylinderGeometry(0.6, 0.22, top - mid + 0.2, 8), x + 0.5, (mid + top) / 2, -1.0); }
      } else if (f.kind === 'underwood') { for (let x = f.x + 3; x < f.x1 - 1; x += 6) crystal(x + 0.5, groundUnder(x, f.y), R(-1.3, -0.9), GLOW[Math.floor(x / 6) % GLOW.length], R(1.4, 2.4)); }
      else if (f.kind === 'lamppost') { /* drawn with the posts */ }
      else if (f.kind === 'waverock') {                      // under the great wave: fallen slabs, and sand blown into its hollow
        for (let k = 0; k < 6; k++) boulder(R(f.x + 2, f.x1 - 2), f.y, R(-1.3, -0.8), R(0.4, 0.9));
        for (let k = 0; k < 10; k++) B(sandPale, R(0.8, 2.2), px(1), R(0.4, 1), R(f.x, f.x1), f.y + px(0.4), R(-1.2, 1.2));
        deadTree(f.x - 2.5, surfAt(f.x - 3), -0.9, 1.5);
      } else if (f.kind === 'house') house(f);
      else if (f.kind === 'claycity') {                      // flags on ropes between the roofs, and taller ruins standing behind
        const hs = feats.filter((h) => h.kind === 'house' && h.x >= f.x && h.x1 <= f.x1).sort((p, q) => p.x - q.x);
        for (let k = 0; k + 1 < hs.length; k++) { const x0 = hs[k].x1 + 0.6, x1 = hs[k + 1].x + 0.4, y = f.y + 7; along(dead, x0, y, x1, y, -1.0, 0.02, 0.02, 4); for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.5) add(pickOf(cloth), new THREE.BoxGeometry(0.3, 0.36, 0.02), x, y - 0.2 - Math.sin((x - x0) / (x1 - x0) * 3.14) * 0.3, -1.0); }
        if (!under(f.x + 2, f.y)) for (let x = f.x + 2; x < f.x1; x += R(5, 9)) { const w = R(2.4, 4.6), h = R(8, 15), z = R(-2.9, -2.3); B(adobeDark, w, h, 0.6, x, f.y + h / 2, z); B(adobe, w * 0.8, 1.2, 0.6, x, f.y + h + 0.6, z); B(adobe, w * 0.5, 1.0, 0.6, x, f.y + h + 1.7, z); for (let wy = f.y + 6; wy < f.y + h - 1; wy += 2.4) for (let wx = -w / 2 + 0.7; wx < w / 2 - 0.3; wx += 1.2) B(dark, 0.36, 0.7, 0.06, x + wx, wy, z + 0.32); }
      } else if (f.kind === 'greattree') {                   // where the queen waits: a great gate of clay with the sun on it
        const x = f.x + 0.5, y = f.y, z = under(x, y) ? -1.5 : -2.6, top = under(x, y) ? Math.min(13, roofOver(x, y) - y - 1.5) : 14;
        for (const s of [-1, 1]) { add(adobeDark, new THREE.CylinderGeometry(1.2, 1.9, top, 4).rotateY(Math.PI / 4), x + s * 5.2, y + top / 2, z); B(adobePale, 3.0, 0.4, 1.2, x + s * 5.2, y + top + 0.2, z); for (let k = 0; k < 4; k++) B(gemMats[GLOW[k % GLOW.length]], 0.5, 0.2, 0.1, x + s * 5.2, y + 2.5 + k * (top - 4) / 4, z + 1.1); }
        B(adobe, 9, 1.6, 0.9, x, y + top - 2.2, z); B(adobePale, 9.6, 0.3, 1.1, x, y + top - 1.3, z);
        add(gemMats.gold, new THREE.CylinderGeometry(2.1, 2.1, 0.16, 28).rotateX(Math.PI / 2), x, y + top - 5.4, z + 0.3); add(flame, new THREE.TorusGeometry(2.5, 0.16, 6, 28), x, y + top - 5.4, z + 0.3);
        for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; add(gemMats.amber, new THREE.BoxGeometry(0.16, 0.9, 0.08), x + Math.cos(a) * 3.4, y + top - 5.4 + Math.sin(a) * 3.4, z + 0.3, E(0, 0, a - Math.PI / 2)); }
      }
    }
  },
};
