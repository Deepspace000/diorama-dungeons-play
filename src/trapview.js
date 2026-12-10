// The moving parts of traps, and everything in flight: spikes that rise, flames, swinging blades,
// falling rocks, the plates that set off darts, the darts and fireballs themselves, and a frog's tongue.
import * as THREE from 'three';
import { PixelSprite } from './sprite.js';
import { softTex, PX } from './assets.js';
import { takesBakedLight } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TRAPS, TICK } from './sim/run.js';

const BOLT = { dart: 'dart', fire: 'ember', brick: 'brickbat' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class TrapView {
  constructor(root, sparks) { this.root = root; this.sparks = sparks; this.items = []; this.bolts = new Map(); this.tongues = new Map(); this.tmp = [0, 0, 0]; }
  lit(color, x, y, extra = {}) {
    const m = takesBakedLight(new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra }), false), l = this.world.spriteLight(x, y, this.tmp);
    m.userData.baked.value.setRGB(l[0], l[1], l[2]); return m;
  }
  clear() {
    for (const it of this.items) { this.root.remove(it.group); it.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    for (const s of this.bolts.values()) { this.root.remove(s.group); if (s.dispose) s.dispose(); }
    for (const t of this.tongues.values()) this.root.remove(t);
    this.items = []; this.bolts.clear(); this.tongues.clear();
  }
  setFloor(world, run) {
    this.clear(); this.world = world;
    for (const t of run.traps || []) {
      if (t.roof === undefined) { if (t.kind === 'embers') this.items.push({ t, kind: 'embers', group: new THREE.Group() }); continue; }
      const group = new THREE.Group(), w = t.x1 - t.x0 + 1, cx = t.x0 + w / 2, it = { t, kind: t.kind, group, w, cx };
      if (t.kind === 'spikes') {
        const list = []; for (let k = 0; k < w; k++) for (const a of [-0.3, 0, 0.3]) for (const z of [-0.6, 0, 0.6]) list.push(new THREE.ConeGeometry(0.09, 0.85, 4).translate(t.x0 + k + 0.5 + a, -0.43, z));
        const m = new THREE.Mesh(mergeGeometries(list), this.lit(0xd0d2e0, cx, t.y + 0.5, { metalness: 0.3, flatShading: true })); m.castShadow = true; group.add(m);
      } else if (t.kind === 'flame') {
        it.jets = []; for (let k = 0; k < w; k++) { const s = new PixelSprite('jet', { lit: false, glow: 1.5 }); s.group.position.set(t.x0 + k + 0.5, t.y + 0.05, 0.15); s.clock = k * 0.07; group.add(s.group); it.jets.push(s); }
        it.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex('fx/halo.png'), color: 0xff8a3a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
        it.glow.position.set(cx, t.y + 1, 0.4); it.glow.scale.setScalar(3.4 + w); group.add(it.glow);
      } else if (t.kind === 'blade') {
        const long = Math.max(1.2, t.roof - t.y - 1.25), arm = it.arm = new THREE.Group(); arm.position.set(cx, t.roof - 0.25, 0.05);
        const rod = new THREE.Mesh(new THREE.BoxGeometry(2 / PX, long, 2 / PX), this.lit(0x5a5266, cx, t.y + 1.5)); rod.position.y = -long / 2; rod.castShadow = true;
        const s = it.blade = new PixelSprite('blade', { glow: 1 }); s.group.position.y = -long; arm.add(rod, s.group); group.add(arm);
      } else if (t.kind === 'rock') {
        it.rock = new PixelSprite('boulder', { glow: 1 }); it.rock.setLight(world.spriteLight(cx, t.roof - 0.5, this.tmp)); it.rock.group.position.set(cx, t.roof - 0.45, -0.1); group.add(it.rock.group);
      } else if (t.kind === 'dart') {
        const m = it.plate = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.1, 1.3), this.lit(0xa89a80, cx, t.y + 0.4)); m.position.set(cx, t.y + 0.05, 0); m.receiveShadow = true; group.add(m);
      }
      this.root.add(group); this.items.push(it);
    }
  }
  frame(run, mix, alpha, dt, t) {
    const now = run.t + alpha * TICK;
    for (const it of this.items) {
      const T = it.t, live = run.traps[T.i] || T;
      if (it.kind === 'embers') { if (Math.random() < dt * 4) this.sparks.burst(T.x0 + Math.random() * (T.x1 - T.x0 + 1), T.y + 0.2, 0.2, [2.4, 1.0, 0.3], { count: 1, speed: 0.3, up: 1.2, gravity: -0.8, life: 1.1, spread: 0.2 }); continue; }
      if (it.kind === 'spikes') {                            // tips show just before they come up
        const q = run.trapPhase(T, now), up = q >= 0 ? Math.min(1, q * 9, (1 - q) * 5 + 0.05) : q > -0.5 ? 0.14 : 0;
        it.up = it.up === undefined ? up : it.up + (up - it.up) * Math.min(1, dt * 30); it.group.position.y = T.y + it.up * 0.85; it.group.visible = it.up > 0.02;
      } else if (it.kind === 'flame') {
        const q = run.trapPhase(T, now), tall = q >= 0 ? Math.min(1, q * 7, (1 - q) * 6) : 0;
        for (const s of it.jets) { s.group.visible = tall > 0.02; s.group.scale.set(0.75 + tall * 0.25, Math.max(0.05, tall) * Math.min(1, (T.roof - T.y) / 2.5), 1); s.update(dt); }
        it.glow.material.opacity = tall * (0.4 + 0.06 * Math.sin(t * 31)) + (q < 0 && q > -0.6 ? 0.1 : 0);
        if (q < 0 && q > -0.6 && Math.random() < dt * 22) this.sparks.burst(T.x0 + Math.random() * it.w, T.y + 0.1, 0.2, [2.4, 1.1, 0.3], { count: 1, speed: 0.4, up: 1.4, gravity: 0, life: 0.4, spread: 0.1 });       // a warning
      } else if (it.kind === 'blade') {                      // passes the bottom in the middle of its dangerous moment
        const K = TRAPS.blade, turns = (now + T.phase - K.live / 2) / K.every; it.arm.rotation.z = 1.15 * Math.sin(Math.PI * turns);
        it.blade.setLight(this.world.spriteLight(it.cx, T.y + 1.4, this.tmp)); it.blade.update(0);
      } else if (it.kind === 'rock') {
        const F = live.fall; it.group.visible = !live.spent;
        it.rock.group.position.y = F ? Math.min(T.roof - 0.45, F.y - 0.3) : T.roof - 0.45; it.rock.group.position.x = it.cx + (F && F.wait > 0 ? (Math.random() - 0.5) * 0.08 : 0);
      } else if (it.kind === 'dart') it.plate.position.y += (T.y + (live.spent && !live.dodged ? -0.02 : 0.05) - it.plate.position.y) * Math.min(1, dt * 12);
    }
    // things in flight
    const gone = new Set(this.bolts.keys());
    for (const b of run.bolts || []) {
      gone.delete(b); let s = this.bolts.get(b);
      if (!s) { s = new PixelSprite(BOLT[b.kind] || 'dart', { glow: b.kind === 'fire' ? 3 : 1.4 }); this.root.add(s.group); this.bolts.set(b, s); }
      const x = mix(b.px, b.x), y = mix(b.py, b.y); s.group.position.set(x, y, 0.2); s.face(b.vx < 0 ? -1 : 1, true); s.update(dt);
      if (b.kind === 'brick') s.mesh.rotation.z = t * 11; else if (b.kind === 'fire' && Math.random() < dt * 30) this.sparks.burst(x, y, 0.15, [2.6, 1.2, 0.3], { count: 1, speed: 0.5, life: 0.35 });
      s.setLight(this.world.spriteLight(x, y, this.tmp));
    }
    for (const b of gone) { this.root.remove(this.bolts.get(b).group); this.bolts.delete(b); }
    // a tongue, out and back
    for (const m of run.mobs) if (m.mind === 'frog') {
      let g = this.tongues.get(m.id); const out = m.state === 'tongue' ? Math.sin(Math.PI * clamp(1 - m.timer / 0.4, 0, 1)) : 0;
      if (out <= 0.02) { if (g) g.visible = false; continue; }
      if (!g) { g = new THREE.Mesh(new THREE.BoxGeometry(1, 2 / PX, 2 / PX), new THREE.MeshStandardMaterial({ color: 0xf0708c, emissive: 0x802840, emissiveIntensity: 0.7, roughness: 0.6 })); this.root.add(g); this.tongues.set(m.id, g); }
      const big = m.rank === 'boss', reach = out * Math.min(3.4, Math.max(0.5, Math.abs(run.hero.x - m.x) - m.r * 0.8)), from = m.x + m.face * m.r * 0.9; g.visible = true; g.scale.set(reach, big ? 2.4 : 1, 1); g.position.set(from + m.face * reach / 2, m.y + (big ? 1.65 : 0.44), 0.22);
    }
    for (const [id, g] of this.tongues) if (g.visible && !run.mobs.some((m) => m.id === id)) g.visible = false;
  }
}
