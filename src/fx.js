// Little square sparks: hits, dust, coins, sparkles. One pool of them, drawn in a single go.
import * as THREE from 'three';

const MAX = 900;

export class Sparks {
  constructor(scene) {
    this.list = []; this.later = []; this.time = 0; this.onBang = null;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.c = new THREE.Color();
  }
  // color: [r,g,b] (values above 1 glow). opts: count, speed, up, spread, life, size, gravity, home (a point to fly to)
  burst(x, y, z, color, o = {}) {
    const n = o.count ?? 8;
    for (let i = 0; i < n && this.list.length < MAX; i++) {
      const a = Math.random() * Math.PI * 2, s = (o.speed ?? 2.5) * (0.4 + Math.random() * 0.8);
      this.list.push({
        x: x + (Math.random() - 0.5) * (o.spread ?? 0.2), y: y + (Math.random() - 0.5) * (o.spread ?? 0.2), z: z + (Math.random() - 0.5) * 0.3,
        vx: Math.cos(a) * (o.ring ? o.speed : s), vy: o.ring ? Math.sin(a) * o.speed : Math.sin(a) * s * 0.8 + (o.up ?? 1.5), vz: o.ring ? 0 : (Math.random() - 0.5) * s * 0.6,
        life: 0, max: (o.life ?? 0.6) * (0.6 + Math.random() * 0.7), size: (o.size ?? 1) / 16 * (Math.random() < 0.3 ? 2 : 1),
        r: color[0], g: color[1], b: color[2], gravity: o.gravity ?? 9, home: o.home || null, drag: o.drag || 0,
      });
    }
  }
  // A firework: a streak climbing to a point, then a round burst there.
  firework(x, y, z, color) {
    const top = { x: x + (Math.random() - 0.5) * 5, y: y + 2.6 + Math.random() * 2.2 };
    this.later.push({ at: this.time, fn: () => this.burst(x, y + 1, z, [2.4, 2.2, 1.6], { count: 5, speed: 0.3, up: 7, gravity: 6, life: 0.45, spread: 0.1 }) });
    this.later.push({ at: this.time + 0.42, fn: () => {
      this.burst(top.x, top.y, z, color, { count: 64, ring: true, speed: 5.6, gravity: 1.6, drag: 2.2, life: 1.4, spread: 0.05, size: 2 });
      this.burst(top.x, top.y, z, [2.6, 2.6, 2.6], { count: 16, ring: true, speed: 2.2, gravity: 1.2, drag: 2.4, life: 0.9, spread: 0.05 });
      if (this.onBang) this.onBang();
    } });
  }
  update(dt) {
    this.time += dt;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.later[i].at <= this.time) this.later.splice(i, 1)[0].fn();
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]; p.life += dt;
      if (p.life >= p.max) { this.list.splice(i, 1); continue; }
      if (p.home && p.life > 0.3) {                      // coins swing round and fly to the adventurer
        const t = p.home(), k = Math.min(1, dt * 9);
        p.vx += ((t.x - p.x) * 9 - p.vx) * k; p.vy += ((t.y - p.y) * 9 - p.vy) * k; p.vz += ((t.z - p.z) * 9 - p.vz) * k;
        if (Math.abs(t.x - p.x) + Math.abs(t.y - p.y) < 0.2) p.max = p.life;
      } else { p.vy -= p.gravity * dt; if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; } }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
    for (const p of this.list) {
      const fade = p.home ? 1 : Math.min(1, (p.max - p.life) / (p.max * 0.4));
      this.m.makeScale(p.size, p.size, 1); this.m.setPosition(p.x, p.y, p.z);
      this.mesh.setMatrixAt(n, this.m);
      this.mesh.setColorAt(n, this.c.setRGB(p.r * fade, p.g * fade, p.b * fade));
      n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}
