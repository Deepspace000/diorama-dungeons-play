// The land of dungeon 19, the Cloud Fields: heaps of cloud to walk on with sky under them, blossom trees, rainbow
// bridges, whirlwinds that carry you up, long falls, and thunderstorms. props4.js calls `lights` and `dress` (see desert4.js).
// A floor marked `storm` is under a thunderstorm from end to end: dark cloud, rain, lightning everywhere.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RAINBOW = [0xff5a6a, 0xffa040, 0xffe050, 0x6ae070, 0x50b8ff, 0xa070ff];

export const CLOUD4 = {
  lights({ feats, addLight, halos, level }) {
    for (const f of feats) {
      if (f.kind === 'storm') for (let x = f.x + 3; x < f.x1; x += 8) addLight('violet', x, f.y + 6, 0.5, 5, 10);
      else if (f.kind === 'tornado') { addLight('cyan', f.x + 0.5, f.y + 2, 0.5, 5, 8); addLight('ice', f.x + 0.5, f.top - 1, 0.5, 5, 8); }
      else if (f.kind === 'rocklift') addLight('gold', f.x + 0.5, (f.y + f.top) / 2, 0.5, 4, 9);
      else if (f.kind === 'bounce') addLight('pink', f.x + 0.5, f.y + 1.5, 0.5, 5, 8);
      else if (f.kind === 'skyfall') addLight('gold', (f.x + f.x1) / 2, f.y + 3, 0.6, 5, 10);
      else if (f.kind === 'log') for (let x = f.x; x <= f.x1; x += 5) addLight(['pink', 'gold', 'cyan'][Math.floor(x / 5) % 3], x + 0.5, f.y + 1, 0.4, 3, 6);
      else if (f.kind === 'greattree') { addLight(level.storm ? 'violet' : 'gold', f.x + 0.5, f.y + 9, -1.2, 12, 14); halos.push({ color: 'gold', x: f.x + 0.5, y: f.y + 3, z: -1.6, size: 7 }); }
    }
  },

  dress(K) {
    const { THREE, level, G, W, H, feats, grounds, surf, surfAt, r, R, pickOf, E, px, add, B, blob, along, plain, soft, group, gemMats, water, hang, GLOW, onFrame, bobs = [], who = { x: -99, y: -99 } } = K;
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

    // ───────── clouds on the move, and mist: layers that slide along and wrap round, and shift a little with the camera ─────────
    const span = W + 200, look = (cam) => (cam ? [cam.position.x, cam.position.y - cam.position.z * Math.tan(0.28)] : [W / 2, H / 2]), moving = [];
    const driftBank = (n, z, col, op, lo, hi, speed, par, flat = 1) => {
      const geo = new THREE.IcosahedronGeometry(1, 1), mat = new THREE.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op, depthWrite: op >= 1 }), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), list = [];
      for (let k = 0; k < n; k++) { const x = R(-100, W + 100), y = R(-30, H + 40), w = R(lo, hi); for (let j = 0; j < 5; j++) { P.set(x + R(-1, 1) * w, y + R(-0.1, 0.22) * w * flat, z + R(-0.6, 0.6)); S.set(w * R(0.4, 0.75), w * R(0.2, 0.4) * flat, 1); list.push(new THREE.Matrix4().compose(P, q, S)); } }
      for (let c = 0; c < 2; c++) { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; group.add(im); moving.push([im, speed, par, c]); }
    };
    driftBank(Math.round(area * 0.14), -24, stormAll ? 0x34385a : 0xeaf4ff, 1, 6, 13, 0.55, 0.12);
    driftBank(Math.round(area * 0.12), -8, stormAll ? 0x464a6c : 0xffffff, 1, 2.5, 6, 1.2, 0.04);
    driftBank(Math.round(area * 0.1), -2.3, stormAll ? 0x8088b0 : 0xffffff, 0.16, 5, 10, 0.35, 0, 0.5);       // mist behind the way
    driftBank(Math.round(area * 0.06), 2.4, stormAll ? 0x8088b0 : 0xffffff, 0.12, 5, 9, 0.5, 0, 0.5);         // and in front of it
    onFrame((t, cam) => { const [cx] = look(cam); for (const [im, speed, par, c] of moving) im.position.x = (cx - W / 2) * par - ((t * speed) % span) + c * span; });

    // ───────── far off: mountain peaks and the tops of spires standing out of the cloud ─────────
    const hz = (c) => new THREE.MeshBasicMaterial({ color: c }), peakM = [hz(stormAll ? 0x1e2238 : 0x6a8ed4), hz(stormAll ? 0x262b46 : 0x7e9ede)], snowM = hz(stormAll ? 0x565c84 : 0xffffff), wallM = hz(stormAll ? 0x2a2e4c : 0xdcd4e4), roofM = hz(stormAll ? 0x3c2c56 : 0xe0708e), tipM = hz(stormAll ? 0x8a80c0 : 0xffe07a), skirtM = hz(stormAll ? 0x3a3e5a : 0xe4f0ff);
    const skirt = (x, y, z, w) => { for (let k = 0; k < 5; k++) add(skirtM, new THREE.IcosahedronGeometry(1, 1).scale(w * R(0.35, 0.6), w * R(0.14, 0.24), 1), x + R(-0.7, 0.7) * w, y + R(-0.05, 0.1) * w, z + 1.5); };
    const peak = (x, y, z, h) => {
      const rad = h * R(0.38, 0.5), m = pickOf(peakM); add(m, new THREE.ConeGeometry(rad, h, 6), x, y - h / 2, z); add(snowM, new THREE.ConeGeometry(rad * 0.34, h * 0.32, 6), x, y - h * 0.16 + 0.05, z + 0.3);
      if (r() < 0.6) { const h2 = h * R(0.5, 0.75); add(m, new THREE.ConeGeometry(h2 * 0.45, h2, 6), x + rad * R(0.5, 0.9) * (r() < 0.5 ? -1 : 1), y - h + h2 / 2, z - 0.5); }
      skirt(x, y - h * R(0.75, 0.9), z, rad * 2.2);
    };
    const spire = (x, y, z, h, wM = wallM, rM = roofM, tM = tipM, far = true) => {
      const w = h * R(0.05, 0.075) * (far ? 1 : 1.5), roof = h * R(0.22, 0.32); add(wM, new THREE.CylinderGeometry(w, w * 1.25, h - roof, 8), x, y - roof - (h - roof) / 2, z); add(rM, new THREE.ConeGeometry(w * 1.7, roof, 8), x, y - roof / 2, z); add(tM, new THREE.OctahedronGeometry(w * 0.5), x, y + w * 0.4, z);
      for (let j = 0; j < 3; j++) add(tM, new THREE.BoxGeometry(w * 0.3, w * 0.55, 0.1), x + R(-0.5, 0.5) * w, y - roof - R(0.1, 0.5) * (h - roof), z + w * 1.3);      // lit windows
      for (const sd of [-1, 1]) if (r() < 0.7) { const hh = h * R(0.45, 0.7), ww = w * 0.6, rr = hh * 0.28, top = y - h * R(0.25, 0.4); add(wM, new THREE.CylinderGeometry(ww, ww * 1.2, hh - rr, 7), x + sd * w * 2.4, top - rr - (hh - rr) / 2, z + 0.2); add(rM, new THREE.ConeGeometry(ww * 1.7, rr, 7), x + sd * w * 2.4, top - rr / 2, z + 0.2); }
      if (far) skirt(x, y - h * R(0.7, 0.9), z, h * 0.35);
    };
    for (let k = 0; k < Math.max(12, Math.round(W / 14)); k++) { const x = R(-30, W + 30), y = R(-8, H + 8); if (r() < 0.5) peak(x, y, R(-20, -13), R(12, 24)); else spire(x, y, R(-18, -11), R(10, 20)); }
    const nearWall = plain(stormAll ? 0x5a5878 : 0xe8dcd4), nearRoof = plain(stormAll ? 0x6a4a80 : 0xd85a80), lump = (rx, ry, rz, x, y, z) => new THREE.IcosahedronGeometry(1, 1).scale(rx, ry, rz).translate(x, y, z);
    const onBob = (x, y) => bobs.some((b) => x >= b.x0 && x <= b.x1 && Math.abs(y - b.top) < 1.5);      // a cloud that bobs carries its own heaps (below), or they would stay behind

    // ───────── every cloud: heaped along its edges and under its belly, with small things growing on it ─────────
    for (const [x, y] of grounds) {
      if (inVoid(x, y) || onBob(x, y)) continue;              // the bottom of a gap of open sky is not there to be seen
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

    for (const b of bobs) if (b.group) {                     // the small clouds that ride up and down
      const set = cloudOf(b.x0), under = inStorm(b.x0) ? set : shade, top = [], bel = [];
      for (let x = b.x0; x <= b.x1; x++) { for (let k = 0; k < 2; k++) top.push(lump(R(0.4, 0.7), R(0.24, 0.42), R(0.3, 0.5), x + r(), b.top - 0.12, 1.42 + R(-0.1, 0.12))); top.push(lump(R(0.4, 0.75), R(0.3, 0.6), R(0.3, 0.5), x + r(), b.top - 0.05, -1.42 + R(-0.15, 0.1))); bel.push(lump(R(0.55, 0.95), R(0.35, 0.6), R(0.7, 1.3), x + r(), b.top - 2.15, R(-0.6, 0.6))); }
      b.group.add(new THREE.Mesh(mergeGeometries(top), set[0]), new THREE.Mesh(mergeGeometries(bel), under[0]));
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
    for (let x = 2; x < W - 2; x += R(4, 8)) { const cx = Math.floor(x), y = surf[cx]; if (y <= 1 || y >= H || G.get(cx, y - 1) !== '#' || inVoid(cx) || onBob(cx, y)) continue; if (inStorm(cx)) bare(cx + 0.5, y, R(-1.35, -1.1), 1.2); else if (r() < 0.75) cherry(cx + 0.5, y, R(-1.35, -1.1), R(0.9, 1.4)); else vane(cx + 0.5, y, -1.2); }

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
    const rainOver = (x0, x1, y0, y1, thick = 9, op = 0.8) => {                     // falling lines, the same every four blocks down, so the whole lot can slide and wrap
      const pos = [], band = 4; for (let k = 0; k < (x1 - x0) * thick; k++) { const x = R(x0, x1), z = R(-1.6, 1.6), ph = R(0, band); for (let y = y0 - band; y < y1; y += band) pos.push(x, y + ph, z, x - 0.06, y + ph - 0.5, z); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xd0e4ff, transparent: true, opacity: op, depthWrite: false })); group.add(m);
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
    if (stormAll) { let lo = H, hi = 0; for (const [, y] of grounds) { lo = Math.min(lo, y); hi = Math.max(hi, y); } for (let x = 0; x < W; x += 60) { const x1 = Math.min(W, x + 60); rainOver(x, x1, lo - 20, hi + 24); lightningOver(x, x1, lo, hi + 14, 3); } }

    if (!stormAll) for (let x = R(15, 45); x < W - 30; x += R(50, 90)) {      // showers of light rain here and there under the fair sky
      const x1 = x + R(24, 40); if (storms.some((f) => x1 >= f.x && x <= f.x1)) continue;
      let lo = H, hi = 0; for (const [gx, gy] of grounds) if (gx >= x - 6 && gx <= x1 + 6) { lo = Math.min(lo, gy); hi = Math.max(hi, gy); }
      if (hi >= lo) rainOver(x, x1, lo - 6, hi + 14, 2.4, 0.42);
    }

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
      else if (f.kind === 'rocklift') {                      // a small cloud that rises and sinks between two ledges; it comes for the adventurer and carries them
        const g2 = new THREE.Group(), cx = f.x + 0.5, set = cloudOf(f.x), top = [], bel = [];
        for (let k = 0; k < 7; k++) top.push(lump(R(0.55, 0.85), R(0.3, 0.45), R(0.5, 0.8), R(-0.9, 0.9), -0.45 + R(-0.08, 0.08), R(-0.8, 0.8)));
        for (let k = 0; k < 3; k++) bel.push(lump(R(0.6, 0.9), R(0.3, 0.45), R(0.6, 0.9), R(-0.5, 0.5), -0.8, R(-0.4, 0.4)));
        g2.add(new THREE.Mesh(mergeGeometries(top), set[0]), new THREE.Mesh(mergeGeometries(bel), (inStorm(f.x) ? set : shade)[0]));
        for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), gold); m.position.set(sd * 1.05, -0.2, 0.9); g2.add(m); }
        group.add(g2);
        for (let y = f.y; y <= f.top; y += 2) for (const sd of [-1, 1]) add(gold, new THREE.OctahedronGeometry(0.06), cx + sd * 1.25, y + 0.5, -1.3);      // small lights mark its way
        let cur = f.y, last = 0;
        onFrame((t) => { const dt = Math.min(0.1, Math.max(0, t - last)); last = t; const on = Math.abs(who.x - cx) < 0.8 && who.y > f.y - 0.3 && who.y < f.top + 0.3;
          const to = on ? who.y : (f.y + f.top) / 2 + Math.sin(t * 0.45 + f.x) * (f.top - f.y) / 2; cur += (to - cur) * Math.min(1, dt * (on ? 14 : 3)); g2.position.set(cx, cur, 0); });
      } else if (f.kind === 'bounce') {                      // a springy pink cloud: it squashes under whoever steps on it and throws them up
        const g2 = new THREE.Group(), cx = f.x + 0.5, pink = [0xffc4da, 0xffa2c6].map((c) => soft(c, 0.3)), dome = [], base = [];
        for (let k = 0; k < 6; k++) dome.push(lump(R(0.8, 1.2), R(0.6, 0.85), R(0.5, 0.7), R(-1.0, 1.0), 0.45 + R(-0.05, 0.2), R(-1.2, -0.5)));
        for (let k = 0; k < 5; k++) base.push(lump(R(0.7, 1.1), R(0.26, 0.36), R(0.4, 0.6), R(-1.3, 1.3), 0.04, R(0.5, 1.2)));
        g2.add(new THREE.Mesh(mergeGeometries(dome), pink[0]), new THREE.Mesh(mergeGeometries(base), pink[1])); g2.position.set(cx, f.y, 0); group.add(g2);
        for (let y = f.y + 2; y <= f.top; y += 1.5) add(gemMats.pink, new THREE.OctahedronGeometry(0.07), cx + (Math.round(y) % 2 ? 0.9 : -0.9), y, -1.2);
        let sq = 1, v = 0, last = 0;
        onFrame((t) => { const dt = Math.min(0.05, Math.max(0, t - last)); last = t; const on = Math.abs(who.x - cx) < 1.1 && who.y < f.y + 0.7 && who.y > f.y - 0.5;
          const to = on ? 0.55 : 1 + Math.sin(t * 3 + f.x) * 0.05; v += ((to - sq) * 140 - v * 7) * dt; sq += v * dt; g2.scale.set(1 + (1 - sq) * 0.7, Math.max(0.3, sq), 1); });
      } else if (f.kind === 'highwalk') {                    // nothing under it but sky: far below, the tops of spires and loose cloud
        for (let x = f.x + R(1, 4); x <= f.x1; x += R(6, 10)) { const y = f.y - R(2.5, 6), z = R(-5.5, -3.4), h = R(12, 18); spire(x, y, z, h, nearWall, nearRoof, gold, false); bank(x, y - h * 0.85, z + 0.5, 5, cloudOf(x), 5, 0.6); }
        for (let k = 0; k < (f.x1 - f.x) / 4; k++) bank(R(f.x, f.x1), f.y - R(9, 15), R(-3.5, 2.2), R(3, 6), cloudOf(f.x), 5, 0.5);
      }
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
