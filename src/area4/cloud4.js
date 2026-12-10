// The land of dungeon 19, the Cloud Fields: heaps of cloud to walk on with sky under them, blossom trees, rainbow
// bridges, whirlwinds that carry you up, long falls, and thunderstorms. props4.js calls `lights` and `dress` (see desert4.js).
// A floor marked `storm` is under a thunderstorm from end to end: dark cloud, rain, lightning everywhere.
const RAINBOW = [0xff5a6a, 0xffa040, 0xffe050, 0x6ae070, 0x50b8ff, 0xa070ff];

export const CLOUD4 = {
  lights({ feats, addLight, halos, level }) {
    for (const f of feats) {
      if (f.kind === 'storm') for (let x = f.x + 3; x < f.x1; x += 8) addLight('violet', x, f.y + 6, 0.5, 5, 10);
      else if (f.kind === 'tornado') { addLight('cyan', f.x + 0.5, f.y + 2, 0.5, 5, 8); addLight('ice', f.x + 0.5, f.top - 1, 0.5, 5, 8); }
      else if (f.kind === 'skyfall') addLight('gold', (f.x + f.x1) / 2, f.y + 3, 0.6, 5, 10);
      else if (f.kind === 'log') for (let x = f.x; x <= f.x1; x += 5) addLight(['pink', 'gold', 'cyan'][Math.floor(x / 5) % 3], x + 0.5, f.y + 1, 0.4, 3, 6);
      else if (f.kind === 'greattree') { addLight(level.storm ? 'violet' : 'gold', f.x + 0.5, f.y + 9, -1.2, 12, 14); halos.push({ color: 'gold', x: f.x + 0.5, y: f.y + 3, z: -1.6, size: 7 }); }
    }
  },

  dress(K) {
    const { THREE, level, G, W, H, feats, grounds, surf, surfAt, r, R, pickOf, E, px, add, B, blob, along, plain, soft, group, gemMats, water, hang, GLOW, onFrame } = K;
    const stormAll = !!level.storm, storms = feats.filter((f) => f.kind === 'storm'), inStorm = (x) => stormAll || storms.some((f) => x >= f.x - 1 && x <= f.x1 + 1);
    const puff = [0xe8f0fc, 0xd8e4f8, 0xc6d6f2].map((c) => soft(c, 0.16)), shade = [0xb4c6ea, 0xa2b6e0].map((c) => soft(c, 0.1)), twig = [0x9a6a24, 0xc08c34, 0x7a521c].map((c) => plain(c)), dark = [0x8288ac, 0x6a7096, 0x525880].map((c) => soft(c, 0.25));
    const voids = feats.filter((f) => f.kind === 'void'), inVoid = (x, y) => voids.some((f) => x >= f.x - 0.5 && x <= f.x1 + 1.5 && (y === undefined || y <= f.y + 0.5));
    const petal = [0xffb0cc, 0xff86b4, 0xffd4e4, 0xf6ecf4].map((c) => soft(c, 0.22)), barkM = plain(0xc8b8c8), barkDark = plain(0x4a4458), gold = gemMats.gold;
    const bow = RAINBOW.map((c) => plain(c, { emissive: c, emissiveIntensity: 0.55 }));
    const cloudOf = (x) => (inStorm(x) ? dark : puff);
    const bank = (x, y, z, w, set, n = 6, flat = 0.5) => { for (let k = 0; k < n; k++) blob(pickOf(set), w * R(0.25, 0.45), w * R(0.16, 0.3), w * R(0.25, 0.45) * flat, x + R(-0.5, 0.5) * w, y + R(-0.08, 0.14) * w, z + R(-0.15, 0.15) * w * flat, 1); };

    // ───────── the far sky: banks of cloud at three depths, paler the farther off ─────────
    const farBank = (n, z, col, op, lo, hi) => {
      const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op, depthWrite: op >= 1 }), n * 6), M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
      for (let k = 0; k < n; k++) { const x = R(-70, W + 70), y = R(-40, H + 50), w = R(lo, hi); for (let j = 0; j < 6; j++) { P.set(x + R(-1, 1) * w, y + R(-0.12, 0.25) * w + (j === 0 ? 0.2 * w : 0), z + R(-1, 1)); S.set(w * R(0.4, 0.75), w * R(0.22, 0.42), 1); M.compose(P, q, S); im.setMatrixAt(k * 6 + j, M); } }
      im.frustumCulled = false; group.add(im);
    };
    const area = (W + 140) * (H + 90) / 1000;
    if (stormAll) { farBank(Math.round(area * 0.5), -52, 0x2c3048, 1, 14, 30); farBank(Math.round(area * 0.6), -32, 0x3a3e5a, 1, 9, 20); farBank(Math.round(area * 0.6), -15, 0x4c5070, 1, 5, 12); }
    else { farBank(Math.round(area * 0.35), -52, 0xb8dcf8, 1, 14, 30); farBank(Math.round(area * 0.45), -32, 0xd8ecff, 1, 9, 20); farBank(Math.round(area * 0.5), -15, 0xffffff, 1, 5, 11); }

    // ───────── every cloud: heaped along its edges and under its belly, with small things growing on it ─────────
    for (const [x, y] of grounds) {
      if (inVoid(x, y)) continue;                            // the bottom of a gap of open sky is not there to be seen
      const set = cloudOf(x);
      for (let k = 0; k < 2; k++) blob(pickOf(set), R(0.4, 0.7), R(0.24, 0.42), R(0.3, 0.5), x + r(), y - 0.12, 1.42 + R(-0.1, 0.12), 1);
      blob(pickOf(set), R(0.4, 0.75), R(0.3, 0.6), R(0.3, 0.5), x + r(), y - 0.05, -1.42 + R(-0.15, 0.1), 1);
      let t = 0; while (t < 3 && G.get(x, y - 1 - t) === '#') t++;      // how thick the cloud is here: its belly is heaped too
      const under = inStorm(x) ? set : shade;               // a belly in shadow, so the cloud has a top and a bottom
      blob(pickOf(under), R(0.55, 0.95), R(0.35, 0.6), R(0.7, 1.3), x + r(), y - t - 0.15, R(-0.6, 0.6), 1); if (r() < 0.4) blob(pickOf(under), R(0.4, 0.7), R(0.3, 0.5), R(0.5, 0.9), x + r(), y - t - 0.6, R(-0.5, 0.5), 0);
      if (!inStorm(x)) {
        if (r() < 0.16) { const hgt = R(0.2, 0.45), z = r() < 0.5 ? R(1.0, 1.3) : R(-1.3, -0.8); B(puff[2], px(0.8), hgt, px(0.8), x + 0.5, y + hgt / 2, z); add(gemMats[pickOf(['gold', 'pink', 'lemon'])], new THREE.OctahedronGeometry(0.09), x + 0.5, y + hgt + 0.08, z); }      // a star flower
        if (r() < 0.05) add(gemMats[pickOf(GLOW)], new THREE.OctahedronGeometry(1).scale(0.14, 0.34, 0.14), x + r(), y + 0.3, R(-1.3, -0.9));
      }
    }

    // ───────── blossom trees ─────────
    const cherry = (x, y, z, s) => {
      const h = R(3, 4.6) * s, lean = R(-0.8, 0.8) * s; let cx = x, cy = y;
      for (let k = 0; k < 5; k++) { const t = (k + 1) / 5, nx = x + lean * t * t + Math.sin(t * 5) * 0.12, ny = y + h * t; along(barkM, cx, cy - 0.04, nx, ny + 0.04, z, 0.2 * s * (1 - t * 0.45), 0.18 * s * (1 - t * 0.5), 7); cx = nx; cy = ny; }
      for (let k = 0; k < 4; k++) { const a = R(-1.3, 1.3), len = R(0.8, 1.5) * s, bx = cx + Math.sin(a) * len, by = cy + Math.cos(a) * len * 0.5 - 0.2 * s; along(barkM, cx, cy - 0.3 * s, bx, by, z, 0.08 * s, 0.04 * s, 5); for (let j = 0; j < 4; j++) blob(pickOf(petal), s * R(0.5, 0.85), s * R(0.4, 0.6), s * 0.6, bx + R(-0.5, 0.5) * s, by + R(-0.1, 0.5) * s, z + R(-0.3, 0.3), 1); }
      for (let j = 0; j < 5; j++) blob(pickOf(petal), s * R(0.6, 1.0), s * R(0.45, 0.7), s * 0.7, cx + R(-0.8, 0.8) * s, cy + R(0, 0.8) * s, z + R(-0.3, 0.3), 1);
      for (let j = 0; j < 7; j++) B(pickOf(petal), px(1.4), px(1), px(1.4), x + R(-1.8, 1.8) * s, y + R(0.2, h), z + R(0.2, 0.9), E(r(), r(), r()));      // petals on the air
    };
    const bare = (x, y, z, s) => { const h = R(2.4, 4) * s, lean = R(-0.5, 0.5); along(barkDark, x, y - 0.05, x + lean, y + h, z, 0.2 * s, 0.08 * s, 6); for (let k = 0; k < 6; k++) { const t = R(0.4, 1), bx = x + lean * t, by = y + h * t, a = R(-1.3, 1.3), len = R(0.7, 1.6) * s; along(barkDark, bx, by, bx + Math.sin(a) * len, by + Math.cos(a) * len * 0.8, z, 0.07 * s, 0.025 * s, 5); } };
    const vane = (x, y, z) => { const h = R(1.5, 2.3), c = gemMats[pickOf(['gold', 'lemon', 'pink'])]; B(twig[1], px(1), h, px(1), x, y + h / 2, z); add(c, new THREE.OctahedronGeometry(0.3), x, y + h + 0.3, z); add(c, new THREE.OctahedronGeometry(0.3).scale(1.9, 0.3, 0.3), x, y + h + 0.3, z); add(c, new THREE.OctahedronGeometry(0.3).scale(0.3, 1.9, 0.3), x, y + h + 0.3, z); };      // a star on a pole
    for (let x = 2; x < W - 2; x += R(4, 8)) { const cx = Math.floor(x), y = surf[cx]; if (y <= 1 || y >= H || G.get(cx, y - 1) !== '#' || inVoid(cx)) continue; if (inStorm(cx)) bare(cx + 0.5, y, R(-1.35, -1.1), 1.2); else if (r() < 0.75) cherry(cx + 0.5, y, R(-1.35, -1.1), R(0.9, 1.4)); else vane(cx + 0.5, y, -1.2); }

    // ───────── things made each frame: whirlwinds, rain, lightning ─────────
    const whirl = (cx, y0, y1) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }), mat2 = new THREE.MeshBasicMaterial({ color: stormAll ? 0x8a78e0 : 0x5a7ed0, transparent: true, opacity: 0.7, depthWrite: false }), rings = [], bits = [];
      for (let y = y0 + 0.2, j = 0; y < y1 + 0.6; y += 0.42, j++) { const rad = 0.3 + j * 0.055, m = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.1 + j * 0.006, 5, 14).rotateX(Math.PI / 2).scale(1, 1, 0.55), j % 2 ? mat2 : mat); m.position.set(cx, y, 0); group.add(m); rings.push([m, j, y]); }
      const bm = new THREE.MeshBasicMaterial({ color: 0xffffff }); for (let k = 0; k < 14; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), bm); group.add(m); bits.push([m, r() * 6.28, R(0, 1), R(0.6, 1.4)]); }
      const top = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.34, 6, 18).rotateX(Math.PI / 2).scale(1, 0.6, 0.6), mat); top.position.set(cx, y1 + 0.9, 0); group.add(top);
      onFrame((t) => {
        for (const [m, j] of rings) { m.position.x = cx + Math.sin(t * 2.6 + j * 0.45) * (0.08 + j * 0.012); m.rotation.y = t * (5 - j * 0.05) + j; }
        for (const [m, a, ph, sp] of bits) { const f = (t * 0.22 * sp + ph) % 1, rad = 0.4 + f * (y1 - y0) * 0.11; m.position.set(cx + Math.cos(a + t * 6 * sp) * rad, y0 + f * (y1 - y0 + 1), Math.sin(a + t * 6 * sp) * rad * 0.55); }
        top.rotation.y = t * 1.3;
      });
    };
    const rainOver = (x0, x1, y0, y1) => {                     // falling lines, the same every four blocks down, so the whole lot can slide and wrap
      const pos = [], band = 4; for (let k = 0; k < (x1 - x0) * 9; k++) { const x = R(x0, x1), z = R(-1.6, 1.6), ph = R(0, band); for (let y = y0 - band; y < y1; y += band) pos.push(x, y + ph, z, x - 0.06, y + ph - 0.5, z); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xd0e4ff, transparent: true, opacity: 0.8, depthWrite: false })); group.add(m);
      onFrame((t) => { m.position.y = -((t * 11) % band); });
    };
    const lightningOver = (x0, x1, y0, y1, n) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfffbe0 }), glow = new THREE.MeshBasicMaterial({ color: 0x9a90ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 30, y1 - y0 + 24), glow); sheet.position.set((x0 + x1) / 2, (y0 + y1) / 2, -3.4); group.add(sheet);
      const bolts = [];
      for (let b = 0; b < n; b++) {
        const g = new THREE.Group(); let x = R(x0 + 2, x1 - 2), y = y1 + 1; const z = R(-1.15, -0.95);
        while (y > y0 + R(0, 3)) { const nx = x + (r() < 0.5 ? -1 : 1) * R(0.5, 2.1), ny = y - R(0.5, 1.5), len = Math.hypot(nx - x, ny - y), m = new THREE.Mesh(new THREE.BoxGeometry(0.12, len + 0.1, 0.05), mat); m.position.set((x + nx) / 2, (y + ny) / 2, z); m.rotation.z = Math.atan2(ny - y, nx - x) - Math.PI / 2; g.add(m); if (r() < 0.25) { const fx = nx + R(-1.6, 1.6), fy = ny - R(0.6, 1.4), f = new THREE.Mesh(new THREE.BoxGeometry(0.07, Math.hypot(fx - nx, fy - ny), 0.05), mat); f.position.set((nx + fx) / 2, (ny + fy) / 2, z); f.rotation.z = Math.atan2(fy - ny, fx - nx) - Math.PI / 2; g.add(f); } x = nx; y = ny; }
        g.visible = false; group.add(g); bolts.push([g, R(0, 1), R(0.11, 0.2)]);
      }
      onFrame((t) => { let lit = 0; for (const [g, ph, sp] of bolts) { const f = (t * sp + ph) % 1; g.visible = !!globalThis.__bolts || f < 0.035 || (f > 0.06 && f < 0.085); if (g.visible) lit = 1; else if (f < 0.2) lit = Math.max(lit, 0.25 * (1 - f / 0.2)); } glow.opacity = globalThis.__bolts ? 0.05 : lit * 0.22; });
    };
    const stormOver = (x0, x1, y, top) => {                    // the black cloud itself, its rain and its lightning
      for (let x = x0 - 2; x < x1 + 3; x += R(1.6, 3)) { const w = R(3, 6); bank(x, top + R(0.5, 3), R(-2.4, -1.2), w, dark, 5, 0.6); if (r() < 0.6) bank(x, top + R(2.5, 5), R(-1, 1.4), w, dark, 4, 0.6); }
      rainOver(x0, x1 + 1, y - 4, top + 2); lightningOver(x0, x1, y + 2, top + 2, Math.max(2, Math.round((x1 - x0) / 14)));
    };
    if (stormAll) { let lo = H, hi = 0; for (const [, y] of grounds) { lo = Math.min(lo, y); hi = Math.max(hi, y); } for (let x = 0; x < W; x += 60) { const x1 = Math.min(W, x + 60); rainOver(x, x1, lo - 4, hi + 16); lightningOver(x, x1, lo, hi + 14, 3); } }

    // ───────── what the rooms name ─────────
    const band = (x0, x1, yAt) => { for (let x = x0; x < x1; x += 1) RAINBOW.forEach((c, j) => B(bow[5 - j], 1.02, 0.1, 0.3, x + 0.5, yAt(x + 0.5) - 0.3 + j * 0.1, 0.75 - j * 0.3)); };      // a ribbon of six colours, rising to the back so that every one is seen
    const arcMats = RAINBOW.map((c) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.6, depthWrite: false }); return m; });
    const arc = (x0, x1, y) => { const rad = (x1 - x0) / 2; RAINBOW.forEach((c, j) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rad - j * 0.32, 0.17, 4, 48, Math.PI).scale(1, Math.min(1, 9 / rad), 1), arcMats[j]); m.position.set((x0 + x1) / 2, y - 0.4, -2.2); group.add(m); }); };
    for (const f of feats) {
      if (f.kind === 'tree') { const x = f.x + 0.5, z = R(-1.2, -0.85); if (inStorm(f.x)) bare(x, f.y, z, f.size); else if (f.sort === 2) vane(x, f.y, z); else cherry(x, f.y, z, f.size * 0.85); }
      else if (f.kind === 'log') { band(f.x - 0.5, f.x1 + 1.5, () => f.y); if (!inStorm(f.x)) arc(f.x - 2, f.x1 + 3, f.y); for (const ex of [f.x - 1.2, f.x1 + 2.2]) bank(ex, f.y - 0.2, 0, 2.6, cloudOf(ex), 6, 0.9); }      // a bridge of rainbow
      else if (f.kind === 'bridge') f.hs.forEach((h, k) => band(f.x + k, f.x + k + 1, () => h));
      else if (f.kind === 'stone') { const x = f.x + 0.5, c = GLOW[f.x % GLOW.length]; add(gemMats[c], new THREE.OctahedronGeometry(1).scale(0.34, f.tall * 0.42, 0.34), x, f.y + f.tall * 0.6 + 0.5, -0.9); add(puff[0], new THREE.CylinderGeometry(0.5, 0.62, 0.3, 10), x, f.y + 0.12, -0.9); }
      else if (f.kind === 'fountain') {                      // a pool of rain with a rainbow standing over it
        const cx = (f.x + f.x1 + 1) / 2; add(water, new THREE.CylinderGeometry(1.5, 1.5, 0.22, 16).scale(1, 1, 0.6), cx, f.y + 0.1, -0.05); bank(cx, f.y + 0.05, -1.0, 4.2, puff, 7, 0.4);
        RAINBOW.forEach((c, j) => add(bow[j], new THREE.TorusGeometry(2.9 - j * 0.14, 0.075, 5, 26, Math.PI), cx, f.y, -1.05));
      } else if (f.kind === 'gulf') { for (let k = 0; k < 4; k++) bank(R(f.x + 2, f.x1 - 1), R(f.y + 2, f.top - 4), R(-1.8, -0.8), R(2.5, 5), cloudOf(f.x), 6, 0.5); }      // small clouds adrift in the gap
      else if (f.kind === 'pillar') bank((f.x + f.x1 + 1) / 2, f.y + 0.1, -1.0, 2.2, cloudOf(f.x), 5, 0.6);
      else if (f.kind === 'vine') B(puff[2], px(1.4), f.top - f.y, px(1), f.x + 0.5, (f.top + f.y) / 2, -1.38);
      else if (f.kind === 'lamp') hang(f);
      else if (f.kind === 'cloudhop') { for (let k = 0; k < (f.x1 - f.x) / 3; k++) bank(R(f.x, f.x1), f.y - R(5, 13), R(-2.2, -0.6), R(2, 4.5), cloudOf(f.x), 5, 0.5); }
      else if (f.kind === 'skyfall') {                       // a deep soft heap to land in, and streaks of wind down the fall
        const x0 = f.x, x1 = f.x1 + 1; for (let x = x0; x < x1; x += 1.6) { bank(x, f.y + 0.1, -1.25, 2.6, cloudOf(x), 4, 0.5); bank(x, f.y - 0.1, 1.5, 2.0, cloudOf(x), 3, 0.4); }
        const wm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }); for (let k = 0; k < 16; k++) { const len = R(1.5, 5), m = new THREE.Mesh(new THREE.BoxGeometry(0.04, len, 0.04), wm); m.position.set(R(x0, x0 + 6), R(f.y + 3, f.top - 1), R(-1.4, 1.4)); group.add(m); }
        for (let k = 0; k < 5; k++) bank(R(x0 + 3, x1), R(f.y + 6, f.top - 3), R(-2.6, -1.6), R(3, 6), cloudOf(x0), 6, 0.5);
      } else if (f.kind === 'tornado') whirl(f.x + 0.5, f.y, f.top);
      else if (f.kind === 'storm' && !stormAll) stormOver(f.x, f.x1, f.y, f.top);
      else if (f.kind === 'greattree') {                     // the roc's nest: a great ring of gold sticks on a tower of cloud, eggs in it
        const x = f.x + 0.5, y = f.y, z = -1.7;
        for (let k = 0; k < 6; k++) bank(x + R(-6, 6), y + R(-0.5, 3), z - R(0.6, 1.4), R(4, 7), stormAll ? dark : shade, 6, 0.5);
        for (let k = 0; k < 90; k++) { const a = r() * 6.28, rad = R(2.4, 4.2), front = Math.sin(a) > 0; add(pickOf(twig), new THREE.CylinderGeometry(0.06, 0.06, R(1.4, 3), 5), x + Math.cos(a) * rad, y + R(0.15, front ? 0.7 : 1.5), (front ? 0.9 : -1.2) + Math.sin(a) * 0.5, E(R(-0.3, 0.3), a, Math.PI / 2 + R(-0.45, 0.45))); }
        for (let k = 0; k < 8; k++) add(gold, new THREE.OctahedronGeometry(0.12), x + R(-4, 4), y + R(0.3, 1.2), 1.1);
        for (const [dx, s] of [[-0.9, 0.7], [0.5, 0.85], [1.5, 0.6]]) blob(soft(0xfff4d0, 0.5), 0.5 * s, 0.66 * s, 0.5 * s, x + dx, y + 0.8, z, 1);
      }
    }
  },
};
