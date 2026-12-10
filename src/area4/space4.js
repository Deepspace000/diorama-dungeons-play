// The land of dungeon 20, the Star Reaches: asteroids hanging in the dark, trails of stars to walk along, small planets
// to climb over, and black holes. Behind it all: stars, clouds of coloured gas, far planets, and (on the last floor
// outside) the star ship itself. props4.js calls `lights` and `dress` (see desert4.js); the land floats (world.js).
const PLANETS = [
  { bands: [0xe8a050, 0xf8d090, 0xc87038, 0xffe8b8, 0xa85a30], light: 'amber' },            // a striped giant
  { bands: [0x30a8a0, 0x70e0d0, 0x208080, 0xb0f8e8, 0x186868], light: 'teal', ring: 0xd8f0e8 },  // a ringed one
  { bands: [0x9088b8, 0xb8b0d8, 0x6c6498, 0xd8d4f0, 0x565080], light: 'violet', craters: true }, // a grey moon
  { bands: [0xd04070, 0xff80a0, 0x902850, 0xffb0c0, 0x701c40], light: 'pink', glow: true },     // a rose one that glows
];

export const SPACE4 = {
  lights({ feats, addLight, halos }) {
    for (const f of feats) {
      if (f.kind === 'blackhole') for (const y of [f.y + 1.6, f.top + 1.6]) { addLight('violet', f.x + 0.5, y, 0.4, 6, 9); addLight('amber', f.x + 0.5, y, -0.8, 3, 6); halos.push({ color: 'violet', x: f.x + 0.5, y, z: -0.6, size: 4.5 }); }
      else if (f.kind === 'bridge' && f.star) f.hs.forEach((h, k) => { if (k % 5 === 2) addLight(['cyan', 'gold', 'pink'][Math.floor(k / 5) % 3], f.x + k + 0.5, h + 0.8, 0.3, 3.5, 6); });
      else if (f.kind === 'planet') addLight(PLANETS[f.sort].light, (f.x + f.x1 + 1) / 2, f.base + f.R + 4, 2, 9, 14);
      else if (f.kind === 'rocklift') addLight('cyan', f.x + 0.5, (f.y + f.top) / 2, 0.5, 4, 9);
      else if (f.kind === 'skyfall') addLight('cyan', (f.x + f.x1) / 2, f.y + 3, 0.6, 5, 10);
      else if (f.kind === 'cloudhop') for (let x = f.x + 3; x < f.x1; x += 9) addLight('violet', x, f.y + 2, 0.5, 3, 7);
    }
  },

  dress(K) {
    const { THREE, level, G, W, H, feats, grounds, surf, r, R, pickOf, E, px, add, B, blob, along, plain, soft, group, gemMats, water, hang, GLOW, onFrame, canvasOf, textureOf, bobs, who } = K;
    const hex = (c) => '#' + new THREE.Color(c).getHexString(), keep = (mat) => { const d = mat.dispose.bind(mat); mat.dispose = () => { if (mat.map) mat.map.dispose(); d(); }; return mat; };
    const rockM = [0x3a3460, 0x2c2850, 0x4a4478].map((c) => plain(c, { flatShading: true })), dustM = [0xb8b0e0, 0x9890c8].map((c) => plain(c, { flatShading: true }));
    const coral = [0x30e0d0, 0xb070ff, 0xff70c0, 0x60a0ff].map((c) => soft(c, 0.6)), stem = plain(0x4a4080);
    const voids = feats.filter((f) => f.kind === 'void'), inVoid = (x, y) => voids.some((f) => x >= f.x - 0.5 && x <= f.x1 + 1.5 && (y === undefined || y <= f.y + 0.5));
    const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, depthWrite: false, ...o });

    // ───────── the far dark: stars, clouds of gas, planets ─────────
    // Stars in layers. `sharp` ones are written to depth, so the blur leaves them as points. Each layer drifts slowly
    // sideways at its own speed (two copies side by side, so it never runs out) and follows the view by `par` of the
    // way, so the layers slide over each other as the adventurer walks: 1 would be fixed to the view, 0 fixed to the land.
    const span = W + 180, layers = [], look = (cam) => (cam ? [cam.position.x, cam.position.y - cam.position.z * Math.tan(0.28)] : [W / 2, H / 2]);
    const starField = (n, size, bright, z, sharp = false, drift = 0, par = 0) => {
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), tints = [[1, 1, 1], [0.8, 0.9, 1], [1, 0.94, 0.75], [1, 0.8, 0.92]];
      for (let i = 0; i < n; i++) { pos[i * 3] = R(-90, W + 90); pos[i * 3 + 1] = R(-110, H + 120); pos[i * 3 + 2] = z + r() * 2; const t = pickOf(tints), b = bright * R(0.6, 1); col[i * 3] = t[0] * b; col[i * 3 + 1] = t[1] * b; col[i * 3 + 2] = t[2] * b; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const mat = new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, depthWrite: sharp, toneMapped: false });
      for (const k of [0, 1]) { const p = new THREE.Points(g, mat); p.frustumCulled = false; group.add(p); layers.push([p, drift, par, k]); }
    };
    const sky = (W + 180) * (H + 230);
    starField(Math.round(sky / 150), 4, 0.9, -64, false, 0.15, 0.2); starField(Math.round(sky / 34), 3, 1, -3.2, true, 0.3, 0.6); starField(Math.round(sky / 100), 4, 1, -2.6, true, 0.6, 0.45); starField(Math.round(sky / 450), 6, 1, -3, true, 1.0, 0.3);
    onFrame((t, cam) => { const [cx, cy] = look(cam); for (const [p, drift, par, k] of layers) p.position.set((cx - W / 2) * par - ((t * drift) % span) + k * span, (cy - H / 2) * par * 0.6, 0); });
    // shooting stars: now and then one streaks down across the view
    { const shots = []; for (let i = 0; i < 5; i++) { const g2 = new THREE.Group(), tail = new THREE.MeshBasicMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
        const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), streak = new THREE.Mesh(new THREE.BoxGeometry(6, 0.07, 0.05), tail); streak.position.x = -3; g2.add(head, streak); g2.visible = false; group.add(g2); shots.push({ g: g2, tail, t0: 2 + i * 2.3, dur: 1, x: 0, y: 0, vx: 0, vy: 0 }); }
      onFrame((t, cam) => { const [cx, cy] = look(cam);
        for (const s of shots) {
          if (t > s.t0 + s.dur) { const left = Math.random() < 0.5, a = -(0.35 + Math.random() * 0.5), sp = 40 + Math.random() * 35; s.t0 = t + 1.5 + Math.random() * 6; s.dur = 0.7 + Math.random() * 0.5; s.x = cx + (Math.random() - 0.5) * 80; s.y = cy + 6 + Math.random() * 22; s.vx = Math.cos(a) * sp * (left ? -1 : 1); s.vy = Math.sin(a) * sp; s.g.rotation.z = Math.atan2(s.vy, s.vx); }
          const f = (t - s.t0) / s.dur; s.g.visible = f >= 0 && f <= 1; if (s.g.visible) { s.g.position.set(s.x + s.vx * (t - s.t0), s.y + s.vy * (t - s.t0), -3.6); s.tail.opacity = 0.7 * Math.sin(f * Math.PI); s.g.scale.setScalar(0.6 + 0.6 * Math.sin(f * Math.PI)); }
        } }); }
    const gasTex = (c) => { const cv = canvasOf(128, 128), g = cv.getContext('2d'), k = new THREE.Color(c), rgb = `${Math.round(k.r * 255)},${Math.round(k.g * 255)},${Math.round(k.b * 255)}`, gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, `rgba(${rgb},0.9)`); gr.addColorStop(0.35, `rgba(${rgb},0.4)`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return textureOf(cv); };
    const gases = [0xff3a9a, 0x4a5aff, 0x20c8c0, 0x9a40ff, 0xff8a40].map((c) => keep(new THREE.MeshBasicMaterial({ map: gasTex(c), transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending })));
    for (let k = 0; k < (W + 180) / 34; k++) { const s = R(50, 130), m = new THREE.Mesh(new THREE.PlaneGeometry(s * R(1, 1.8), s), pickOf(gases)); m.position.set(R(-80, W + 80), R(-40, H + 50), -62); m.rotation.z = R(-0.6, 0.6); group.add(m); }
    const discTex = (P) => {                                 // a far planet as a flat picture: bands, a shadow down one side, perhaps a ring
      const cv = canvasOf(128, 128), g = cv.getContext('2d'); g.save(); g.beginPath(); g.arc(64, 64, 40, 0, 6.3); g.clip();
      for (let y = 24; y < 104; y++) { g.fillStyle = hex(P.bands[Math.floor((y - 24) / 80 * 9 + Math.sin(y * 0.5) * 0.7 + 9) % P.bands.length]); g.fillRect(24, y, 80, 1); }
      const sh = g.createRadialGradient(46, 46, 8, 64, 64, 46); sh.addColorStop(0, 'rgba(255,255,255,0.25)'); sh.addColorStop(0.55, 'rgba(0,0,20,0.1)'); sh.addColorStop(1, 'rgba(0,0,20,0.85)'); g.fillStyle = sh; g.fillRect(0, 0, 128, 128); g.restore();
      if (P.ring) { g.strokeStyle = hex(P.ring); g.globalAlpha = 0.75; g.lineWidth = 3; g.beginPath(); g.ellipse(64, 64, 60, 12, -0.3, 0.15, Math.PI - 0.15); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.ellipse(64, 64, 52, 9, -0.3, 0.2, Math.PI - 0.2); g.stroke(); }
      return textureOf(cv);
    };
    const discs = PLANETS.map((P) => keep(new THREE.MeshBasicMaterial({ map: discTex(P), transparent: true, depthWrite: false })));
    for (let x = R(20, 90); x < W + 40; x += R(70, 150)) { const s = R(18, 52), m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), pickOf(discs)); m.position.set(x, R(-10, H + 20), R(-58, -40)); group.add(m); }

    // ───────── the star ship, seen ahead from the last rock ─────────
    if (level.shipAhead) {
      const hull = basic(0x3a4c70, { depthWrite: true }), hull2 = basic(0x566c9c, { depthWrite: true }), edge = basic(0xa8d8ff), lit = [basic(0xffe0a0), basic(0x80e8ff)], x0 = W - 78, y0 = surf[Math.max(0, W - 10)] - 8, z = -11;
      const part = (m, w, h, x, y, zz = z) => { add(m, new THREE.BoxGeometry(w, h, 2), x + w / 2, y + h / 2, zz); add(edge, new THREE.BoxGeometry(w, 0.35, 0.1), x + w / 2, y + h, zz + 1.1); };
      part(hull, 96, 20, x0, y0); part(hull2, 70, 7, x0 + 12, y0 + 20); part(hull, 30, 9, x0 + 30, y0 + 27); part(hull2, 8, 14, x0 + 44, y0 + 36); part(hull2, 60, 6, x0 + 6, y0 - 6); part(hull, 22, 12, x0 - 18, y0 + 4);
      add(hull, new THREE.ConeGeometry(10, 26, 4).rotateZ(Math.PI / 2).scale(1, 1, 0.1), x0 - 30, y0 + 10, z);
      for (let k = 0; k < 260; k++) { const wx = R(x0 - 14, x0 + 94), wy = Math.round(R(y0 + 1, y0 + 33) / 2) * 2, inBody = wy < y0 + 19 || (wx > x0 + 14 && wx < x0 + 80 && wy < y0 + 26) || (wx > x0 + 31 && wx < x0 + 59); if (inBody) add(pickOf(lit), new THREE.BoxGeometry(R(0.6, 2), 0.7, 0.1), wx, wy, z + 1.1); }
      for (const [ex, ey] of [[x0 + 97, y0 + 5], [x0 + 97, y0 + 14]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8).scale(2.4, 1, 0.3), basic(0x60d8ff, { transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending })); m.position.set(ex + 5, ey, z); group.add(m); }
    }

    // ───────── every rock: rough under its belly, dust and small things on top ─────────
    const onBob = (x, y) => bobs.some((b) => x >= b.x0 && x <= b.x1 && Math.abs(y - b.top) < 1.5);      // a rock that bobs carries its own small things (below), or they would stay behind
    for (const b of bobs) if (b.group) for (let x = b.x0; x <= b.x1; x++) {
      const len = R(0.8, 2.6), spike = new THREE.Mesh(new THREE.ConeGeometry(R(0.35, 0.7), len, 5).rotateX(Math.PI), pickOf(rockM)); spike.position.set(x + r(), b.top - 2 - len / 2 + 0.1, R(-0.9, 0.9)); b.group.add(spike);
      for (const z of [1.42, -1.42]) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 5).scale(R(0.3, 0.5), R(0.12, 0.2), R(0.25, 0.4)), pickOf(dustM)); d.position.set(x + r(), b.top - 0.04, z); b.group.add(d); }
      if (r() < 0.5) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(1).scale(0.1, R(0.25, 0.5), 0.1), gemMats[pickOf(GLOW)]); c.position.set(x + 0.5, b.top + 0.25, r() < 0.5 ? R(0.95, 1.3) : R(-1.3, -0.95)); b.group.add(c); }
    }
    for (const [x, y] of grounds) {
      if (inVoid(x, y) || onBob(x, y)) continue;
      let t = 0; while (t < 3 && G.get(x, y - 1 - t) === '#') t++;
      if (r() < 0.85) { const len = R(0.6, 2.8), w = R(0.35, 0.7); add(pickOf(rockM), new THREE.ConeGeometry(w, len, 5).rotateX(Math.PI), x + r(), y - t - len / 2 + 0.1, R(-0.9, 0.9)); }
      if (r() < 0.5) blob(pickOf(rockM), R(0.4, 0.8), R(0.3, 0.6), R(0.5, 0.9), x + r(), y - t, R(-0.8, 0.8), 0);
      for (const z of [1.42, -1.42]) if (r() < 0.6) blob(pickOf(dustM), R(0.3, 0.55), R(0.12, 0.22), R(0.25, 0.4), x + r(), y - 0.04, z + R(-0.1, 0.1), 0);
      if (r() < 0.12) { const c = gemMats[pickOf(GLOW)], z = r() < 0.5 ? R(1.0, 1.3) : R(-1.3, -0.9); for (let k = 0; k < 3; k++) add(c, new THREE.OctahedronGeometry(1).scale(0.09, R(0.2, 0.5), 0.09), x + 0.5 + (k - 1) * 0.16, y + 0.2, z, E(0, 0, (k - 1) * 0.35)); }
      if (r() < 0.1) blob(pickOf(rockM), R(0.15, 0.3), R(0.12, 0.2), R(0.15, 0.3), x + r(), y + 0.08, R(0.9, 1.3), 0);
    }

    // ───────── what grows out here: crystal spires and glowing coral ─────────
    const spire = (x, y, z, s) => { const c = gemMats[pickOf(GLOW)]; for (let k = 0; k < 4; k++) { const h = R(0.8, 2.6) * s; add(c, new THREE.OctahedronGeometry(1).scale(0.2 * s, h, 0.2 * s), x + R(-0.5, 0.5) * s, y + h * 0.7, z + R(-0.2, 0.2), E(0, 0, R(-0.4, 0.4))); } blob(pickOf(rockM), 0.7 * s, 0.3 * s, 0.5 * s, x, y + 0.05, z, 0); };
    const coralTree = (x, y, z, s) => {
      const c = pickOf(coral), h = R(1.8, 3.4) * s; along(stem, x, y - 0.05, x + R(-0.3, 0.3), y + h, z, 0.14 * s, 0.08 * s, 6);
      for (let k = 0; k < 5; k++) { const t = R(0.35, 1), a = R(-1.2, 1.2), len = R(0.6, 1.4) * s, bx = x + Math.sin(a) * len, by = y + h * t + Math.cos(a) * len * 0.7; along(stem, x, y + h * t, bx, by, z, 0.07 * s, 0.04 * s, 5); blob(c, 0.24 * s, 0.24 * s, 0.24 * s, bx, by, z, 1); }
      blob(c, 0.3 * s, 0.3 * s, 0.3 * s, x, y + h + 0.1, z, 1);
    };
    for (let x = 2; x < W - 2; x += R(4, 9)) { const cx = Math.floor(x), y = surf[cx]; if (y <= 1 || y >= H || G.get(cx, y - 1) !== '#' || inVoid(cx) || onBob(cx, y)) continue; if (r() < 0.55) spire(cx + 0.5, y, R(-1.35, -1.1), R(0.8, 1.3)); else coralTree(cx + 0.5, y, R(-1.35, -1.1), R(0.9, 1.4)); }

    // ───────── a black hole: a dark ball in a turning ring of fire, and a twist of light to its twin ─────────
    const hole = (cx, y0, y1) => {
      const dark = basic(0x000000, { depthWrite: true }), fire = basic(0xffb050, { depthWrite: true }), glow = basic(0x9a50ff, { transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending }), thread = basic(0xb890ff, { transparent: true, opacity: 0.5 });
      const rings = [], bits = [];
      for (const y of [y0 + 1.6, y1 + 1.6]) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(1.45, 18, 12), dark); ball.position.set(cx, y, -0.9); group.add(ball);
        const a = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.24, 6, 36), fire), b = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.42, 6, 36), glow);
        for (const [m, tilt] of [[a, 1.05], [b, 1.12]]) { m.position.set(cx, y, -0.9); m.rotation.x = tilt; group.add(m); rings.push(m); }
        for (let k = 0; k < 18; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), fire); group.add(m); bits.push([m, y, r() * 6.28, R(0.5, 1.3)]); }
      }
      const twist = []; for (let y = y0 + 3, j = 0; y < y1 + 0.4; y += 0.5, j++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), thread); group.add(m); twist.push([m, y, j]); }
      onFrame((t) => {
        rings.forEach((m, i) => { m.rotation.z = t * (i % 2 ? -0.7 : 1.4); });
        for (const [m, y, a, sp] of bits) { const f = 1 - ((t * 0.3 * sp + a) % 1), rad = 1.2 + f * 3, ang = a + t * 3 * sp; m.position.set(cx + Math.cos(ang) * rad, y + Math.sin(ang) * rad * 0.5, -0.9 + Math.sin(ang) * rad * 0.6); }
        for (const [m, y, j] of twist) { const ang = t * 2.2 + j * 0.55; m.position.set(cx + Math.cos(ang) * 0.5, y, Math.sin(ang) * 0.5 - 0.4); m.rotation.y = -ang; }
      });
    };

    // ───────── what the rooms name ─────────
    const trailM = plain(0xc8f0ff, { emissive: 0x80d8ff, emissiveIntensity: 1.1 }), tailM = basic(0xa8d8ff, { transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending }), twinkles = [];
    const planetMat = (P) => { const cv = canvasOf(64, 64), g = cv.getContext('2d'); for (let y = 0; y < 64; y++) { g.fillStyle = hex(P.bands[Math.floor(y / 64 * 8 + Math.sin(y * 0.45) * 0.7 + 8) % P.bands.length]); g.fillRect(0, y, 64, 1); } for (let k = 0; k < (P.craters ? 70 : 30); k++) { g.fillStyle = k % 2 ? 'rgba(0,0,20,0.28)' : 'rgba(255,255,255,0.18)'; if (P.craters) { g.beginPath(); g.arc(r() * 64, r() * 64, 1 + r() * 2.5, 0, 6.3); g.fill(); } else g.fillRect(r() * 64, r() * 64, 3 + r() * 9, 1); } const sh = g.createLinearGradient(0, 0, 0, 64); sh.addColorStop(0, 'rgba(255,255,255,0.22)'); sh.addColorStop(0.3, 'rgba(0,0,30,0)'); sh.addColorStop(0.62, 'rgba(0,0,30,0.5)'); sh.addColorStop(1, 'rgba(0,0,30,0.92)'); g.fillStyle = sh; g.fillRect(0, 0, 64, 64); return keep(plain(0xffffff, { map: textureOf(cv), roughness: 0.85, ...(P.glow ? { emissive: 0x802040, emissiveIntensity: 0.5 } : {}) })); };
    for (const f of feats) {
      if (f.kind === 'tree') { const x = f.x + 0.5, z = R(-1.2, -0.85); if (f.sort === 1) coralTree(x, f.y, z, f.size); else spire(x, f.y, z, f.size * 0.8); }
      else if (f.kind === 'bridge' && f.star) {                 // a trail of stars: a ribbon of light, stars strewn along it, long pale tails behind
        f.hs.forEach((h, k) => {
          const x = f.x + k + 0.5; B(trailM, 1.02, 0.1, 1.5, x, h - 0.05, 0);
          for (let j = 0; j < 2; j++) add(gemMats[pickOf(['gold', 'ice', 'pink', 'cyan'])], new THREE.OctahedronGeometry(R(0.07, 0.16)), x + R(-0.5, 0.5), h + R(-0.5, 0.9), R(-1.3, 1.3));
          if (k % 3 === 0) { const len = R(2.5, 6), m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.07), tailM); m.position.set(x - len / 2, h + R(-0.3, 1.2) - len * 0.12, R(-2.4, -1.2)); m.rotation.z = 0.25; group.add(m); }
          if (k % 4 === 1) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), basic(0xffffff, { depthWrite: true })); m.position.set(x, h + R(0.9, 2), R(-1.6, -0.6)); group.add(m); twinkles.push([m, r() * 6.28, R(1.5, 3.5)]); }
        });
      } else if (f.kind === 'stone') { const x = f.x + 0.5, c = GLOW[f.x % GLOW.length]; add(gemMats[c], new THREE.OctahedronGeometry(1).scale(0.34, f.tall * 0.42, 0.34), x, f.y + f.tall * 0.6 + 0.5, -0.9); blob(pickOf(rockM), 0.6, 0.3, 0.5, x, f.y + 0.1, -0.9, 0); }
      else if (f.kind === 'fountain') {                      // a well of star water in a ring of rock
        const cx = (f.x + f.x1 + 1) / 2; add(water, new THREE.CylinderGeometry(1.4, 1.4, 0.24, 16).scale(1, 1, 0.6), cx, f.y + 0.12, -0.05);
        for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; blob(pickOf(rockM), 0.32, 0.26, 0.3, cx + Math.cos(a) * 1.55, f.y + 0.1, -0.05 + Math.sin(a) * 0.95, 0); }
        for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), basic(0xd0f8ff, { depthWrite: true })); m.position.set(cx + R(-1, 1), f.y + R(0.6, 2.2), R(-0.6, 0.4)); group.add(m); twinkles.push([m, r() * 6.28, R(1.5, 3)]); }
      } else if (f.kind === 'lamp') hang(f);
      else if (f.kind === 'cloudhop') {                    // small rocks adrift below: they turn over slowly and ride up and down
        const adrift = [];
        for (let k = 0; k < (f.x1 - f.x) / 2.5; k++) {
          const s = R(0.5, 1.6), m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0).scale(s * R(0.7, 1.1), s * R(0.45, 0.8), s * R(0.5, 0.9)), pickOf(rockM));
          m.position.set(R(f.x, f.x1), f.y - R(4, 13), R(-2.4, -0.4)); m.rotation.set(R(0, 6.28), R(0, 6.28), R(0, 6.28)); group.add(m);
          adrift.push({ m, y: m.position.y, x: m.position.x, turn: R(-0.5, 0.5), rise: R(0.3, 0.9), far: R(0.3, 1.1), slide: R(0.4, 1.4), at: R(0, 6.28) });
        }
        onFrame((t) => { for (const a of adrift) { a.m.position.y = a.y + Math.sin(t * a.rise + a.at) * a.far; a.m.position.x = a.x + Math.sin(t * a.rise * 0.37 + a.at * 2) * a.slide; a.m.rotation.z = a.at + t * a.turn; a.m.rotation.x = a.at + t * a.turn * 0.6; } });
      }
      else if (f.kind === 'skyfall') {                       // a long drift down: dust of stars in the fall, loose rock where it lands
        const x0 = f.x, x1 = f.x1 + 1; for (let k = 0; k < 40; k++) add(gemMats[pickOf(['ice', 'cyan', 'gold'])], new THREE.OctahedronGeometry(R(0.05, 0.12)), R(x0 - 1, x0 + 7), R(f.y + 2, f.top), R(-1.5, 1.5));
        for (let x = x0; x < x1; x += 2.2) blob(pickOf(rockM), R(0.5, 1), R(0.3, 0.5), R(0.4, 0.7), x, f.y + 0.1, -1.3, 0);
      } else if (f.kind === 'blackhole') hole(f.x + 0.5, f.y, f.top);
      else if (f.kind === 'rocklift') {                       // a rock that rises and sinks between two ledges; it comes for the adventurer and carries them
        const g2 = new THREE.Group(), cx = f.x + 0.5, part = (geo, mat, y, x = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g2.add(m); };
        part(new THREE.CylinderGeometry(1.25, 0.8, 0.7, 7).scale(1, 1, 1.25), rockM[2], -0.4); part(new THREE.CylinderGeometry(1.2, 1.25, 0.1, 7).scale(1, 1, 1.25), dustM[0], -0.03);
        part(new THREE.ConeGeometry(0.7, 1.9, 5).rotateX(Math.PI), rockM[0], -1.6); part(new THREE.TorusGeometry(1.32, 0.07, 5, 14).rotateX(Math.PI / 2).scale(1, 1, 1.25), gemMats.cyan, -0.2);
        for (const s of [-1, 1]) part(new THREE.OctahedronGeometry(1).scale(0.2, 0.75, 0.2), gemMats.cyan, -1.2, s * 0.75, 0.6);
        group.add(g2);
        for (let y = f.y; y <= f.top; y += 2) for (const s of [-1, 1]) add(gemMats.cyan, new THREE.OctahedronGeometry(0.06), cx + s * 1.15, y + 0.5, -1.3);      // small lights mark its way
        let cur = f.y, last = 0;
        onFrame((t) => { const dt = Math.min(0.1, Math.max(0, t - last)); last = t; const on = Math.abs(who.x - cx) < 0.8 && who.y > f.y - 0.3 && who.y < f.top + 0.3;
          const to = on ? who.y : (f.y + f.top) / 2 + Math.sin(t * 0.45 + f.x) * (f.top - f.y) / 2; cur += (to - cur) * Math.min(1, dt * (on ? 14 : 3)); g2.position.set(cx, cur, 0); });
      }
      else if (f.kind === 'planet') {
        const P = PLANETS[f.sort], cx = (f.x + f.x1 + 1) / 2, Rr = f.R + 0.12;
        add(planetMat(P), new THREE.SphereGeometry(Rr, 36, 24).scale(1, 1, 0.5), cx, f.base, 0);
        { const air = new THREE.Mesh(new THREE.CircleGeometry(Rr * 1.09, 48), basic(P.bands[1], { transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending })); air.position.set(cx, f.base, -Rr * 0.5 - 0.3); group.add(air); }
        if (P.ring) for (const [rad, tube, op] of [[Rr * 1.45, 0.5, 0.6], [Rr * 1.72, 0.3, 0.4]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 4, 60).scale(1, 1, 0.06), basic(P.ring, { transparent: true, opacity: op })); m.position.set(cx, f.base, -2.5); m.rotation.x = 1.2; m.rotation.y = 0.18; group.add(m); }
        const moon = new THREE.Mesh(new THREE.SphereGeometry(R(0.7, 1.2), 12, 9), basic(0xd8d4f0, { depthWrite: true })); group.add(moon); const ph = r() * 6.28, sp = R(0.12, 0.25);
        onFrame((t) => { const a = t * sp + ph; moon.position.set(cx + Math.cos(a) * Rr * 1.7, f.base + Rr * 0.7 + Math.sin(a) * 2, -5 - Math.sin(a) * 2); });
      } else if (f.kind === 'greattree') { for (let k = 0; k < 6; k++) spire(f.x + R(-4, 4), f.y, -1.6, R(1.6, 2.6)); }
    }
    if (twinkles.length) onFrame((t) => { for (const [m, ph, sp] of twinkles) { const s = 0.55 + 0.45 * Math.sin(t * sp + ph); m.scale.setScalar(s); m.rotation.y = t * 0.8 + ph; } });
  },
};
