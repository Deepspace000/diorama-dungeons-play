// Adventurers on a visit to a settled dungeon (src/visit.js). They have no fighting to do: they walk about, stop at whatever
// takes their eye, and say what they think of it. Point at something and the nearest one goes over to look: a house, a shop, a
// flower, a ladder. The people who live there stop what they are doing and answer. How long they stay, and what it does for
// them, is the game's business (doing.what === 'visit' in src/game/state.js); this is only what is seen of it.
import { Nav } from './sim/grid.js';
import { WEAPONS } from './sim/gear.js';
import { tongue } from './sim/barks.js';
import { loadSprites, hasSheet, PixelSprite } from './sprite.js';
import { drawText, textWidth, wrapText } from './hud.js';
import { VISIT_TALK, VILLAGER_TALK, VISIT_VOICE } from './game/visittalk.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), any = (list) => list[Math.floor(Math.random() * list.length)];
const WALK = 1.7, CLIMB = 1.7, FAR = 60;            // blocks a second, and the longest walk (in steps) they will make to look at something
// the dungeon's own scenery, by what there is to say about it
const FEATS = { fountain: 'fountain', cfeed: 'water', water: 'water', window: 'window', rose: 'window', slit: 'window', moonslit: 'window', lamp: 'lamp', lampbay: 'lamp', glamp: 'lamp', lamppost: 'lamp', brazier: 'lamp', chandelier: 'lamp', statue: 'statue', cstatue: 'statue',
  bench: 'bench', tree: 'tree', greattree: 'tree', trunk: 'tree', log: 'tree', grave: 'grave', crypt: 'grave', column: 'stonework', pillar: 'stonework', gaudiPillar: 'stonework', altar: 'stonework', bridge: 'stonework', arch: 'stonework', tower: 'stonework' };
const INSECTS = new Set(['ladybug', 'bee', 'firefly', 'butterfly', 'moth', 'snail']);

export class Visitors {
  // place: { root, project, sparks, light(x, y), shadowOf(w, d), talk() }
  constructor(place) { this.place = place; this.list = new Map(); this.floor = -1; this.pois = []; this.nav = null; this.follow = null; this.buffer = [0, 0, 0]; }

  // A floor has been built: what there is to look at on it, and somewhere for everybody to stand
  setFloor(index, floor, village, live, centre, dressed) {
    const same = index === this.floor; this.floor = index; this.live = live; this.dressed = dressed; this.centre = centre;
    if (!same) this.nav = new Nav(floor.grid);
    const out = [], add = (kind, x, y, up = 0.6, r = 0.8) => { if (Number.isFinite(x) && Number.isFinite(y)) out.push({ kind, x, y, up, r }); };
    if (village) {
      for (const h of village.houses) add('house', h.x, h.y, 1.0, 1.2);
      if (village.shop) out.push({ kind: 'shop', x: village.shop.x, y: village.shop.y, up: 0.7, r: 0.75, shop: village.shop });
    }
    for (const q of (village && village.things) || []) add(q.kind, q.x, q.y);
    for (const d of floor.decor || []) if (VISIT_TALK[d.kind] && !d.hanging) add(d.kind, d.x, d.y);
    for (const f of floor.feats || []) { const kind = FEATS[f.kind]; if (kind) add(kind, f.w ? f.x + f.w / 2 : f.x1 != null ? (f.x + f.x1 + 1) / 2 : f.x + 0.5, f.y, 0.9, 1.0); }
    const G = floor.grid; for (let x = 0; x < G.w; x++) for (let y = 0; y < G.h; y++) if (G.ladder(x, y) && !G.ladder(x, y - 1)) { let top = y; while (G.ladder(x, top + 1)) top++; out.push({ kind: 'ladder', x: x + 0.5, y, up: (top - y) / 2, r: 0.5, tall: top - y }); }
    this.pois = out;
    for (const v of this.list.values()) if (!same || !this.nav.nodes.has(v.node.key)) this.settle(v);
    // the shopkeeper minds the shop
    if (village && village.shop) live.keep(village.shop);
  }
  // Who is here now: they come in and go home as the game says
  sync(heroes, dungeon, now) {
    const here = new Set();
    for (const h of heroes) {
      const d = h.doing; if (h.runId || !d || d.what !== 'visit' || d.where !== dungeon || d.until <= now) continue;
      here.add(h.id); const had = this.list.get(h.id); if (had) { had.hero = h; continue; }
      const look = h.look > 1 ? 'hero' + h.look : 'hero', blow = (WEAPONS[(h.weapons || [])[0]] || {}).blow, armed = blow === 'bash' || blow === 'stab' ? `${look}_${blow}` : look;
      const v = { id: h.id, hero: h, loading: true, x: 0, y: 0, node: null, path: [], seg: null, look: null, wait: 1.5 + Math.random() * 1.5, line: null, face: 1, shown: false, seen: [] }; this.list.set(h.id, v);
      loadSprites([look, armed]).then(() => {
        if (this.list.get(h.id) !== v) return;
        v.sprite = new PixelSprite(look, { glow: 1.4 }); if (armed !== look && hasSheet(armed)) v.sprite.setSheet(armed); v.shadow = this.place.shadowOf(1.1, 0.6);
        this.place.root.add(v.sprite.group, v.shadow); v.loading = false; if (this.nav) { this.settle(v); this.say(v, 'hello'); this.puff(v); }
      }).catch((e) => console.error('visitor picture:', e.message));
    }
    for (const [id, v] of this.list) if (!here.has(id)) { if (v.sprite) { this.puff(v); this.place.root.remove(v.sprite.group, v.shadow); v.sprite.dispose(); v.shadow.geometry.dispose(); v.shadow.material.dispose(); } this.list.delete(id); if (this.follow === id) this.follow = null; }
  }
  puff(v) { this.place.sparks.burst(v.x, v.y + 0.9, 0.7, [1.6, 1.3, 0.6], { count: 16, speed: 1.2, up: 0.8, life: 0.7, spread: 0.4 }); }
  // Put somebody down on the floor being looked at: near the houses, not on top of one another
  settle(v) {
    const n = [...this.list.values()].indexOf(v), x = this.centre.x + ((n % 5) - 2) * 1.1; let best = null, bd = Infinity;
    for (const q of this.nav.nodes.values()) { if (!q.floor) continue; const d = Math.abs(q.x + 0.5 - x) + Math.abs(q.h - this.centre.y) * 3; if (d < bd) { bd = d; best = q; } }
    v.node = best; v.x = best.x + 0.5; v.y = best.h; v.path = []; v.seg = null; v.look = null; v.shown = true; v.wait = 1.5 + Math.random() * 2;
  }
  // The place to stand to look at something: the nearest footing beside it, or below it
  footing(p, from) {
    let best = null, bd = Infinity; const side = p.shop ? Math.sign(p.shop.x - p.shop.keeperX) || 1 : Math.sign(from.x - p.x) || 1, want = p.x + side * (p.shop ? 0.95 : p.who ? 1.4 : p.kind === 'ladder' ? 0.9 : 0.75);
    for (const q of this.nav.nodes.values()) {
      if (!q.floor || q.ladder) continue; const dx = Math.abs(q.x + 0.5 - want), dy = q.h - p.y; if (dx > 2.6 || dy > 1.6 || dy < -9) continue;
      const d = dx + Math.abs(dy) * 1.5; if (d < bd) { bd = d; best = q; }
    }
    return best;
  }
  go(v, p, asked) {
    const to = this.footing(p, v), path = to && this.nav.path(v.node, to); if (!path || path.length > (asked ? FAR : 20)) return false;
    if (v.seg) { v.path = path; } else { v.path = path; v.seg = null; }
    v.look = { p, asked, at: false, t: 0 }; if (p.who && !p.who.flying) this.stay(p.who, path.length / WALK + 9);
    v.seen = [...v.seen.slice(-5), p]; return true;
  }
  stay(who, sec) { if (who.state !== 'in') { who.state = 'wait'; who.t = Math.max(who.t, sec); } }
  // ── what is said ──
  words(v, kind) {
    const voice = VISIT_VOICE[v.hero.voice]; if (voice && v.hero.voice === 'quiet') return any(voice);
    return voice && Math.random() < 0.25 && !['going', 'far', 'poked', 'hello', 'bye', 'villager', 'worker'].includes(kind) ? any(voice) : any(VISIT_TALK[kind] || VISIT_TALK.nothing);
  }
  speak(who, text) { if (this.place.talk() > 0) who.line = { text, lines: wrapText(text, 120), age: 0, hold: Math.max(2.4, 1.2 + text.length * 0.06) }; }
  say(v, kind) { this.speak(v, tongue(v.hero.kin, this.words(v, kind), v.hero.name)); }
  arrived(v) {
    const L = v.look, p = L.p; v.last = p.kind; L.at = true; L.t = 0; const tx = p.who ? p.who.x : p.x; if (Math.abs(tx - v.x) > 0.1) v.face = Math.sign(tx - v.x); v.sprite.face(v.face);
    v.wait = p.who && !p.beast || p.kind === 'shop' ? 7.5 : 4 + Math.random() * 2;
    if (L.asked || Math.random() * 10 < this.place.talk()) this.say(v, p.kind);
    if (p.who && !p.who.flying) { this.stay(p.who, 7); if (!p.beast) p.who.sprite.face(Math.sign(v.x - p.who.x) || 1); }
    const other = p.kind === 'shop' ? this.live.folk().find((f) => f.shop) : p.beast ? null : p.who; if (other) L.answer = { who: other, in: v.line ? v.line.text.length / 34 + 1.1 : 0.8, kind: other.shop ? other.shop.id : VILLAGER_TALK[other.kind] ? other.kind : 'villager' };
  }
  // ── the player points ──
  under(cx, cy) {                                    // what is under the pointer, nearest the middle of it first; people and animals before scenery
    let best = null, bd = Infinity; const per = Math.max(10, Math.abs(this.place.project(0, 1)[1] - this.place.project(0, 0)[1]));
    const test = (o, x, y, up, r, z, bonus) => { const [sx, sy] = this.place.project(x, y + up, z), d = Math.hypot((cx - sx), Math.max(0, Math.abs(cy - sy) - (o.tall || 0) * per / 2)) / per; if (d < r && d - bonus < bd) { bd = d - bonus; best = o; } };
    for (const v of this.list.values()) if (v.shown) test({ visitor: v }, v.x, v.y, 0.8, 0.5, 0.7, 0.3);
    for (const f of this.live.folk()) if (f.state !== 'in') test(f.shop ? this.pois.find((p) => p.shop) : { kind: f.kind ? 'worker' : 'villager', who: f, x: f.x, y: f.y }, f.x, f.y, 0.55, 0.5, f.z, 0.25);
    for (const b of this.live.beasts()) test({ kind: b.kind === 'goat' ? 'goat' : INSECTS.has(b.kind) ? 'insect' : 'animal', who: b, beast: true, x: b.x, y: b.home.y }, b.x, b.y, 0.3, INSECTS.has(b.kind) ? 0.28 : 0.45, b.z, INSECTS.has(b.kind) ? 0 : 0.3);
    for (const p of this.pois) test(p, p.x, p.y, p.up, p.r, 0, p.kind === 'house' ? -0.6 : p.shop ? 0.3 : 0);
    return best;
  }
  nearest(x, y) { let best = null, bd = Infinity; for (const v of this.list.values()) if (v.shown) { const d = Math.hypot(v.x - x, (v.y - y) * 1.5); if (d < bd) { bd = d; best = v; } } return best; }
  point(cx, cy, wx, wy) {
    const hit = this.under(cx, cy);
    if (hit && hit.visitor) { this.follow = hit.visitor.id; this.stick = false; this.say(hit.visitor, 'poked'); return true; }
    let p = hit; if (!p) { let g = null; for (let k = 0; k < 2 && !g; k++) g = this.nav.node(Math.floor(wx), Math.floor(wy) - k); p = { kind: this.dressed && g && g.floor && wy - g.h < 0.9 ? 'flowers' : 'nothing', x: wx, y: wy }; }
    const v = this.nearest(p.x, p.y); if (!v) return false;
    this.follow = v.id; this.stick = false; v.face = Math.sign(p.x - v.x) || v.face; v.sprite.face(v.face);
    if (this.go(v, p, true)) { if (v.path.length > 3) this.say(v, 'going'); } else { v.path = []; v.look = null; v.wait = 3; this.say(v, 'far'); }
    this.place.sparks.burst(wx, wy, 0.8, [2.4, 0.7, 1.6], { count: 10, speed: 1.4, up: 0.6, life: 0.5 });
    return true;
  }
  // ── every frame ──
  frame(dt, now) {
    for (const who of [...this.list.values(), ...this.live.folk()]) if (who.line) { who.line.age += dt; if (who.line.age > who.line.hold) who.line = null; }
    for (const v of this.list.values()) {
      if (v.loading || !v.node) continue;
      let anim = 'idle';
      if (!v.seg && v.path.length) {
        const s = v.path.shift(), from = { x: v.x, y: v.y }, to = { x: s.node.x + 0.5, y: s.node.h }, len = Math.hypot(to.x - from.x, to.y - from.y);
        v.seg = { s, from, to, t: 0, T: Math.max(0.08, s.kind === 'climb' ? len / CLIMB : s.kind === 'drop' ? 0.25 + Math.sqrt(len) * 0.2 : s.kind === 'jump' ? 0.3 + len * 0.14 : len / WALK) }; v.node = s.node;
        if (Math.abs(to.x - from.x) > 0.1) v.face = Math.sign(to.x - from.x);
      }
      if (v.seg) {
        const g = v.seg; g.t += dt; const k = Math.min(1, g.t / g.T), hop = g.s.kind === 'hop' ? 0.45 : g.s.kind === 'jump' ? 0.8 : 0;
        v.x = g.from.x + (g.to.x - g.from.x) * k; v.y = g.from.y + (g.to.y - g.from.y) * (g.s.kind === 'drop' ? k * k : k) + hop * 4 * k * (1 - k);
        anim = g.s.kind === 'climb' ? 'climb' : g.s.kind === 'drop' ? 'fall' : 'walk'; if (k >= 1) v.seg = null;
      } else if (v.look && !v.look.at) this.arrived(v);
      else {
        v.wait -= dt; const L = v.look;
        if (L && L.answer) { L.answer.in -= dt; if (L.answer.in <= 0) { const a = L.answer; L.answer = null; if (a.who.state !== 'in') { a.who.sprite.face(Math.sign(v.x - a.who.x) || 1); this.speak(a.who, any(VILLAGER_TALK[a.kind])); } } }
        if (v.hero.doing && v.hero.doing.until - now < 5000 && !v.bye) { v.bye = true; v.wait = 9; this.say(v, 'bye'); }
        if (v.wait <= 0) { if (L && L.asked && this.follow === v.id && !this.stick) this.follow = null; v.look = null; this.wander(v); }
      }
      const spr = v.sprite; spr.face(v.face); spr.play(anim); spr.update(dt); const z = anim === 'climb' ? 0.35 : 0.72;
      v.z = (v.z ?? z) + (z - (v.z ?? z)) * Math.min(1, dt * 8); spr.group.position.set(v.x, v.y, v.z); v.shadow.position.set(v.x, v.y + 0.03, v.z); v.shadow.visible = anim !== 'climb' && anim !== 'fall';
      spr.setLight(this.place.light(v.x, v.y + 0.7, this.buffer));
    }
  }
  // Nobody has asked for anything: something not looked at lately, not too far off
  wander(v) {
    const near = (p) => Math.abs(p.x - v.x) < 13 && Math.abs(p.y - v.y) < 9 && !v.seen.includes(p) && p.kind !== v.last && !v.seen.some((s) => s.who && s.who === p.who);
    const people = this.live.folk().filter((f) => f.state !== 'in' && !f.shop).map((f) => ({ kind: f.kind ? 'worker' : 'villager', who: f, x: f.x, y: f.y })), beasts = this.live.beasts().filter((b) => !b.flying).map((b) => ({ kind: b.kind === 'goat' ? 'goat' : INSECTS.has(b.kind) ? 'insect' : 'animal', who: b, beast: true, x: b.x, y: b.y }));
    for (let k = 0; k < 5; k++) {
      const pool = (Math.random() < 0.45 ? [...people, ...beasts] : this.pois).filter(near); if (!pool.length) continue;
      if (this.go(v, any(pool), false)) return;
    }
    v.seen = []; v.wait = 2 + Math.random() * 3;
  }
  // ── what is written over them ──
  draw(hud, W, H) {
    const c = hud.ctx, zoom = hud.zoom || 1, boxes = [];
    for (const v of this.list.values()) if (v.shown) { const [sx, sy] = this.place.project(v.x, v.y + 2.35, v.z || 0.7); drawText(c, v.hero.name, Math.round(sx / zoom - textWidth(v.hero.name) / 2), Math.round(sy / zoom), '#fff2a8'); }
    for (const who of [...this.live.folk(), ...this.list.values()]) {
      const b = who.line; if (!b || who.state === 'in') continue; const tall = who.hero ? 2.4 : who.name ? 1.55 : 1.3, [px, py] = this.place.project(who.x, who.y + tall, who.z || 0.7), sx = Math.round(px / zoom), sy = Math.round(py / zoom) - (who.hero ? 6 : 0);
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 60) continue;
      const bw = Math.max(...b.lines.map((l) => textWidth(l))) + 10, bh = b.lines.length * 10 + 7, bx = clamp(sx - Math.round(bw / 2), 3, W - bw - 3); let by = clamp(sy - bh - 5, 3, H - bh - 8);
      for (let k = 0; k < 4; k++) { const o = boxes.find((q) => bx < q[0] + q[2] && q[0] < bx + bw && by < q[1] + q[3] && q[1] < by + bh); if (o) by = Math.max(3, o[1] - bh - 4); } boxes.push([bx, by, bw, bh]);
      c.fillStyle = '#17111f'; c.fillRect(bx - 1, by, bw + 2, bh); c.fillRect(bx, by - 1, bw, bh + 2); c.fillStyle = who.hero ? '#f6f0df' : '#dff0d0'; c.fillRect(bx, by, bw, bh);
      const tx = clamp(sx, bx + 4, bx + bw - 8); c.fillStyle = '#17111f'; c.fillRect(tx - 1, by + bh, 5, 1); c.fillRect(tx, by + bh + 1, 3, 1); c.fillStyle = who.hero ? '#f6f0df' : '#dff0d0'; c.fillRect(tx, by + bh - 1, 3, 2);
      let left = Math.floor(b.age * 34); b.lines.forEach((line, i) => { drawText(c, line.slice(0, Math.max(0, left)), bx + 5, by + 5 + i * 10, '#2a2038', 1, false); left -= line.length + 1; });
    }
  }
}
