import { touch } from './touch.js';
import { LOOK } from './look.js';
import { WEAPONS, STACK, plainOf, armOf } from './sim/gear.js';
// The personalities a new adventurer can have, as offered when the very first one arrives (the keys are VOICES in sim/barks.js).
// hint: what they are like and something they might do. Funny, and never a reason to think one is worse than another.
export { PERSONALITIES } from './personalities.js';
import { PERSONALITIES } from './personalities.js';
import { ARTEFACTS } from './game/artefacts.js';

// Everything drawn over the scene, in a hand-made pixel font on a small canvas that is scaled up
// crisply: the stat block, speech bubbles, damage numbers, health bars, buttons, the name prompt
// and the report card.

// Each glyph is rows of '#' and '.', separated by '/'. Seven rows sit on the line; two more hang below.
export const GLYPHS = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#', B: '####./#...#/#...#/####./#...#/#...#/####.',
  C: '.###./#...#/#..../#..../#..../#...#/.###.', D: '####./#...#/#...#/#...#/#...#/#...#/####.',
  E: '#####/#..../#..../####./#..../#..../#####', F: '#####/#..../#..../####./#..../#..../#....',
  G: '.###./#...#/#..../#.###/#...#/#...#/.###.', H: '#...#/#...#/#...#/#####/#...#/#...#/#...#',
  I: '###/.#./.#./.#./.#./.#./###', J: '..###/...#./...#./...#./...#./#..#./.##..',
  K: '#...#/#..#./#.#../##.../#.#../#..#./#...#', L: '#..../#..../#..../#..../#..../#..../#####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#',
  O: '.###./#...#/#...#/#...#/#...#/#...#/.###.', P: '####./#...#/#...#/####./#..../#..../#....',
  Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.', T: '#####/..#../..#../..#../..#../..#../..#..',
  U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.', V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
  W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '#####/....#/...#./..#../.#.../#..../#####',
  a: '...../...../.###./....#/.####/#...#/.####', b: '#..../#..../####./#...#/#...#/#...#/####.',
  c: '..../..../.###/#.../#.../#.../.###', d: '....#/....#/.####/#...#/#...#/#...#/.####',
  e: '...../...../.###./#...#/#####/#..../.###.', f: '..##/.#../###./.#../.#../.#../.#..',
  g: '...../...../.####/#...#/#...#/#...#/.####/....#/.###.', h: '#..../#..../####./#...#/#...#/#...#/#...#',
  i: '#/./#/#/#/#/#', j: '..#/.../..#/..#/..#/..#/..#/#.#/.#.',
  k: '#.../#.../#..#/#.#./##../#.#./#..#', l: '#/#/#/#/#/#/#',
  m: '...../...../##.#./#.#.#/#.#.#/#.#.#/#.#.#', n: '...../...../####./#...#/#...#/#...#/#...#',
  o: '...../...../.###./#...#/#...#/#...#/.###.', p: '...../...../####./#...#/#...#/#...#/####./#..../#....',
  q: '...../...../.####/#...#/#...#/#...#/.####/....#/....#', r: '..../..../#.##/##../#.../#.../#...',
  s: '..../..../.###/#.../.##./...#/###.', t: '.#../.#../###./.#../.#../.#../..##',
  u: '...../...../#...#/#...#/#...#/#...#/.####', v: '...../...../#...#/#...#/#...#/.#.#./..#..',
  w: '...../...../#...#/#.#.#/#.#.#/#.#.#/.#.#.', x: '...../...../#...#/.#.#./..#../.#.#./#...#',
  y: '...../...../#...#/#...#/#...#/#...#/.####/....#/.###.', z: '...../...../#####/...#./..#../.#.../#####',
  0: '.###./#...#/#..##/#.#.#/##..#/#...#/.###.', 1: '..#../.##../..#../..#../..#../..#../.###.',
  2: '.###./#...#/....#/...#./..#../.#.../#####', 3: '####./....#/....#/.###./....#/....#/####.',
  4: '...#./..##./.#.#./#..#./#####/...#./...#.', 5: '#####/#..../####./....#/....#/#...#/.###.',
  6: '.###./#..../#..../####./#...#/#...#/.###.', 7: '#####/....#/...#./..#../..#../..#../..#..',
  8: '.###./#...#/#...#/.###./#...#/#...#/.###.', 9: '.###./#...#/#...#/.####/....#/....#/.###.',
  ' ': '.../.../.../.../.../.../...', '(': '.#/#./#./#./#./#./.#', ')': '#./.#/.#/.#/.#/.#/#.',
  '+': '...../..#../..#../#####/..#../..#../.....', '-': '..../..../..../####/..../..../....',
  '/': '....#/...#./...#./..#../.#.../.#.../#....', '.': '././././././#', ':': './#/././#/./.',
  '!': '#/#/#/#/#/./#', "'": '#/#/././././.', ',': '../../../../../.#/.#/#.',
  '?': '.###./#...#/....#/...#./..#../...../..#..', '_': '...../...../...../...../...../...../#####',
  '%': '##..#/##.#./...#./..#../.#.../.#.##/#..##', ';': '../.#/../../.#/.#/#.', '"': '#.#/#.#/.../.../.../.../...',
  '<': '...#/..#./.#../#.../.#../..#./...#', '>': '#.../.#../..#./...#/..#./.#../#...', '=': '..../..../####/..../####/..../....', '*': '...../#.#.#/.###./#####/.###./#.#.#/.....',
  // little pictures
  '♥': '.##.##./#######/#######/#######/.#####./..###../...#...',
  '†': '......#/.....##/....##./#..##../.###.../.##..../#..#...',
  '◊': '#######/#######/#######/#######/.#####./..###../...#...',
  '✦': '...#.../...#.../..###../#######/..###../...#.../...#...',
  '●': '..###../.#####./#######/#######/#######/.#####./..###..',
  '◆': '...#.../..###../.#####./#######/.#####./..###../...#...',
  '▸': '#..../##.../###../####./###../##.../#....',
  '♪': '..###/..#.#/..#../..#../.##../###../.#...',
  '★': '...#.../...#.../#######/.#####./..###../.##.##./#.....#',
};
const FONT = Object.fromEntries(Object.entries(GLYPHS).map(([k, v]) => [k, v.split('/')]));
export const canDraw = (ch) => Object.hasOwn(FONT, ch);
// Little pictures for what is in a pack.
const ICON_ART = {
  sword:  '.......##/......###/.....###./....###../#..###.../.####..../..##...../.#.##..../#...#....',
  club:   '.....###./....#####/....#####/...#####./..####.../..###..../.##....../##......./#........',
  spear:  '......###/......###/.....####/....#..../...#...../..#....../.#......./#......../.........',
  dagger: '........./......##./.....###./....###../.#.###.../..###..../..###..../.##.#..../.#......./',
  potion: '...###.../...#.#.../...#.#.../..#...#../.#.....#./.#######./.#######./.#######./..#####..',
  coin:   '...###.../.#######./.##...##./###.#.###/###.#.###/###.#.###/.##...##./.#######./...###...',
  gem:    '........./..#####../.#######./#########/.#######./..#####../...###.../....#..../.........',
  sack:   '...###.../..#####../...###.../..#####../.#######./#########/#########/.#######./..#####..',
};
const ICONS = Object.fromEntries(Object.entries(ICON_ART).map(([k, v]) => [k, v.split('/')]));
export const ICON_COLOR = { sword: '#c9d4e8', club: '#c99a5e', spear: '#e2dfc6', potion: '#ff6e8a', coin: '#ffcb52', gem: '#62d8ff', sack: '#9fe8d8' };
export function drawIcon(ctx, name, x, y, color) {
  const g = ICONS[name] || ICONS[plainOf(name)]; if (!g) return;
  ctx.fillStyle = color || ICON_COLOR[name] || ['#c9d4e8', '#c9d4e8', '#e4e8f8', '#8fd0ff', '#ff9a5a', '#ffe04a'][(WEAPONS[name] || {}).tier || 1];      // iron shines, steel is blue, then red and yellow
  for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r].length; c++) if (g[r][c] === '#') ctx.fillRect(x + c, y + r, 1, 1);
}
// One slot of a pack: a small box, with a picture if something is in it.
export function drawSlot(ctx, x, y, icon, { lit = false, dark = true, count = '' } = {}) {
  ctx.fillStyle = lit ? '#fff2a8' : dark ? '#5a4c86' : '#8a744e'; ctx.fillRect(x, y, 13, 13);
  ctx.fillStyle = dark ? 'rgba(18,12,32,0.92)' : '#d6c8a6'; ctx.fillRect(x + 1, y + 1, 11, 11);
  if (icon) drawIcon(ctx, icon, x + 2, y + 2);
  if (count) drawText(ctx, String(count), x + 13 - textWidth(String(count)), y + 15, dark ? '#ffcb52' : '#3d2c22', 1, dark);
}
const GRADE_COLOR = { S: '#f2b21e', A: '#4caf50', B: '#3f8fd8', C: '#e08a2a', D: '#c8402f', '-': '#8a8478' };

export function textWidth(text, scale = 1) {
  let w = 0;
  for (const ch of text) w += (FONT[ch] || FONT[' '])[0].length + 1;
  return (w - 1) * scale;
}
// Lettering is drawn once into a small picture of its own, a string in a colour at a size, and stamped from then on. Drawing every
// pixel of every letter afresh on every frame was a quarter of the work of a frame (`--profile` in main.js shows it).
const inked = new Map(), INKED_MOST = 1400;
export function drawText(ctx, text, x, y, color, scale = 1, shadow = true) {
  if (!text) return;
  if (typeof document === 'undefined' || typeof color !== 'string') { paintText(ctx, text, x, y, color, scale, shadow); return; }
  const key = scale + (shadow ? 's' : 'n') + color + '\n' + text; let ink = inked.get(key);
  if (!ink) {
    ink = document.createElement('canvas'); ink.width = textWidth(text, scale) + 2 * scale; ink.height = 10 * scale;
    paintText(ink.getContext('2d'), text, 0, 0, color, scale, shadow);
    if (inked.size >= INKED_MOST) inked.clear();      // a full table is thrown away whole: what is on show is drawn again on the next frame
    inked.set(key, ink);
  }
  ctx.drawImage(ink, Math.round(x), Math.round(y)); ctx.fillStyle = color;      // the colour is left set, as it was when the letters were painted straight on
}
function paintText(ctx, text, x, y, color, scale, shadow) {
  for (const pass of shadow ? [1, 0] : [0]) {
    ctx.fillStyle = pass ? 'rgba(8,4,16,0.85)' : color;
    let cx = x + pass * scale;
    for (const ch of text) {
      const g = FONT[ch] || FONT[' '];
      for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r].length; c++)
        if (g[r][c] === '#') ctx.fillRect(cx + c * scale, y + (r + pass) * scale, scale, scale);
      cx += (g[0].length + 1) * scale;
    }
  }
}
export function wrapText(text, maxPx) {
  const lines = []; let line = '';
  for (const word of text.split(' ')) {
    const next = line ? line + ' ' + word : word;
    if (textWidth(next) > maxPx && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export const PARTY_H = 80;            // how much of the foot of the window a party's boxes take up
export class Hud {
  constructor(canvas, { least = 300, bigger = 0 } = {}) {      // least: how many font pixels wide the page must be; bigger: how readily the lettering goes up a size on a tablet
    this.least = least; this.bigger = bigger;
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.floats = []; this.bubble = null; this.buttons = []; this.mouse = { x: -1, y: -1 };
    this.report = null; this.naming = null; this.picking = null; this.titleT = 0; this.warnT = 0; this.time = 0; this.bannerT = 0; this.bannerText = ''; this.streak = 0; this.streakT = 0;
  }
  resize(cssW, cssH) {
    if (this.css && (this.css[0] !== cssW || this.css[1] !== cssH)) this.shrink = 0;      // a window of another size: work out the lettering afresh
    this.css = [cssW, cssH];
    this.zoom = Math.max(1, Math.min(3, Math.round(Math.min(cssH / 330, cssW / this.least) + (touch.on ? this.bigger : 0))) - (this.shrink || 0));      // screen pixels per font pixel: big, but never so big that a narrow window runs out of room
    this.canvas.width = Math.ceil(cssW / this.zoom); this.canvas.height = Math.ceil(cssH / this.zoom);
  }
  // ── things the game tells the HUD ──
  say(text, who = 0) { this.bubble = { text, who, lines: wrapText(text, 132), age: 0, hold: Math.max(2.4, 1.2 + text.length * 0.06) }; }      // who: which companion, 0 for the leader
  strike(wx, wy, dmg) { (this.strikes ||= []).push({ wx, wy, dmg, age: 0 }); }      // the god hand came down: a burst, GOD STRIKE! and the damage, big
  drawStrikes(c, at, dt, W, H) {
    const bold = (text, x, y, color, s) => {      // thick letters: a dark edge all round, then the letter twice side by side
      for (const [dx, dy] of [[-1, 0], [2, 0], [0, -1], [0, 1], [1, -1], [1, 1], [-1, 1], [2, 1]]) drawText(c, text, x + dx * s, y + dy * s, '#1a0820', s, false);
      drawText(c, text, x, y, color, s, false); drawText(c, text, x + s, y, color, s, false);
    };
    for (let i = (this.strikes || []).length - 1; i >= 0; i--) {
      const k = this.strikes[i]; k.age += dt; const a = k.age;
      if (a > 1.5) { this.strikes.splice(i, 1); continue; }
      const [sx, sy] = at(k.wx, k.wy);
      if (a < 0.12) { c.fillStyle = `rgba(255,240,250,${0.45 * (1 - a / 0.12)})`; c.fillRect(0, 0, W, H); }      // the whole screen flashes
      if (a < 0.6) {                                   // rays burst out from where it struck
        const r = 10 + a * 150, fade = 1 - a / 0.6; c.save(); c.translate(sx, sy);
        for (let n = 0; n < 14; n++) {
          const ang = n / 14 * Math.PI * 2 + 0.2, len = r * (n % 2 ? 0.6 : 1), w = n % 2 ? 0.07 : 0.11;
          c.fillStyle = n % 2 ? `rgba(255,90,180,${fade})` : `rgba(255,230,120,${fade})`;
          c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(ang - w) * len, Math.sin(ang - w) * len); c.lineTo(Math.cos(ang + w) * len, Math.sin(ang + w) * len); c.closePath(); c.fill();
        }
        c.fillStyle = `rgba(255,255,255,${fade})`; c.beginPath(); c.arc(0, 0, 6 + a * 30, 0, Math.PI * 2); c.fill(); c.restore();
      }
      const show = a < 1.3 || Math.floor(a * 30) % 2, pop = a < 0.08 ? 4 : 3, lift = Math.round(a * 10);
      if (!show) continue;
      const t = 'GOD STRIKE!', tw = textWidth(t, pop), tx = Math.max(4, Math.min(W - tw - 6, sx - Math.round(tw / 2))), ty = Math.max(4, sy - 62 - lift);
      bold(t, tx, ty, a < 0.08 ? '#ffffff' : '#ffd84a', pop);
      const d = `-${k.dmg}`, ds = a < 0.1 ? 5 : 4, dw = textWidth(d, ds), dx = Math.max(4, Math.min(W - dw - 6, sx - Math.round(dw / 2)));
      bold(d, dx, ty + 8 * pop + 4, a < 0.1 ? '#ffffff' : '#ff5ab4', ds);
    }
  }
  float(text, wx, wy, color, big = false) { this.floats.push({ text, wx: wx + (Math.random() - 0.5) * 0.3, wy, color, big, age: 0 }); }
  // notes: extra lines under the loot, each { text, color }
  showReport(result, buttons, notes = []) { this.report = { result, buttons, age: 0, shown: 0, notes: notes.flatMap((n) => wrapText(n.text, 222).map((text) => ({ text, color: n.color }))) }; }
  askName(suggestion) { this.naming = { text: suggestion || '', age: 0 }; }
  askVoice(name) { this.picking = { name }; }      // then their personality, from all of them (PERSONALITIES)
  // A box of advice that waits for any key. Hints are turned off in Settings, on the title screen.
  // floating: it sits near the top while the game carries on under it, types itself out, and closes itself after a while.
  showHint(text, prompt = touch.on ? 'Tap to start' : 'Press any key to start', floating = false) { this.hint = { text, prompt, floating, age: 0 }; }
  startRun() { this.hint = null; if (this.shrink) { this.shrink = 0; this.resize(...this.css); } this.report = null; this.naming = null; this.titleT = 0; this.floats = []; this.strikes = []; this.bubble = null; this.gauges = {}; this.warnT = 0; }
  warn() { this.warnT = 6; }
  beaten() { this.streak = (this.streakT > 0 ? this.streak : 0) + 1; this.streakT = 2.6; }      // one more down, and how many that makes without a pause
  banner(text) { this.bannerText = text; this.bannerT = 3.2; }

  // Level and a bar that fills towards the next one. The newest gain glows for a moment.
  // o: { bw: how long the bar is, who: whose it is, where several are shown, plain: no numbers }
  levelGauge(x, y, h, dt, ink = null, o = {}) {
    const c = this.ctx, label = `Lv ${h.level}`, bx = x + textWidth(label) + 5, bw = o.bw ?? 62, g = ((this.gauges ||= {})[o.who || 0] ||= { flash: 0, from: 0 });
    const span = Math.max(1, h.xpNext - h.xpFrom), have = Math.max(0, h.xp - h.xpFrom), fill = Math.min(bw, Math.round(bw * have / span));
    if (g.xp !== undefined && h.xp > g.xp + 1e-6) { g.flash = 0.7; g.from = Math.min(bw, Math.round(bw * Math.max(0, g.xp - h.xpFrom) / span)); }
    g.xp = h.xp; g.flash = Math.max(0, g.flash - dt);
    drawText(c, label, x, y, ink || '#fff2a8', 1, !ink);
    c.fillStyle = ink ? '#3d2c22' : 'rgba(8,4,16,0.85)'; c.fillRect(bx - 1, y - 1, bw + 2, 9);
    c.fillStyle = ink ? '#cbbd98' : '#2c3a2a'; c.fillRect(bx, y, bw, 7);
    c.fillStyle = '#7fd857'; c.fillRect(bx, y, fill, 7);
    c.fillStyle = '#b6f08a'; c.fillRect(bx, y, fill, 2);
    if (g.flash > 0 && fill > g.from) { c.fillStyle = `rgba(255,255,255,${Math.min(1, g.flash * 2)})`; c.fillRect(bx + g.from, y, fill - g.from, 7); }
    if (!o.plain) drawText(c, `${Math.floor(have)}/${span}`, bx + bw + 5, y, ink ? '#8a744e' : '#92e56c', 1, !ink);
  }
  // A whole party along the foot of the window: for each of them everything one adventurer's block shows.
  partyBoxes(view, dt, W, H) {
    const c = this.ctx, all = [view.hero, ...view.mates.filter((m) => !m.out)], n = all.length, bw = Math.min(146,      /* whoever dropped out has gone home, and leaves the line-up */ Math.floor((W - 6) / n) - 3), tight = bw < 124, top = H - PARTY_H + 4, fit = (t, room) => { while (t && textWidth(t) > room) t = t.slice(0, -1); return t; };
    all.forEach((p, i) => {
      const x = 4 + i * (bw + 3), tx = x + 4, room = bw - 8, out = !!p.out, hp = Math.max(0, p.hp), low = hp / p.hpMax < 0.35, blink = low && !out && Math.floor(this.time * 4) % 2; let y = top + 4;
      const bh = PARTY_H - 8; c.fillStyle = i ? 'rgba(138,120,196,0.6)' : 'rgba(255,203,82,0.85)'; c.fillRect(x - 1, top - 1, bw + 2, 1); c.fillRect(x - 1, top + bh, bw + 2, 1); c.fillRect(x - 1, top, 1, bh); c.fillRect(x + bw, top, 1, bh);
      c.fillStyle = 'rgba(14,9,28,0.3)'; c.fillRect(x, top, bw, bh);      // see-through: the dungeon shows behind them. The leader's is edged in gold
      const name = fit(p.name, room); drawText(c, name, tx, y, out ? '#7d7896' : '#ffffff');
      if (!i && p.voice && p.voiceKnown && textWidth(p.name) + 7 + textWidth(p.voice) <= room) drawText(c, p.voice, tx + textWidth(p.name) + 7, y, '#8f88aa');
      y += 11; const lead = textWidth(`Lv ${p.level}`) + 5, nums = textWidth(`${Math.floor(Math.max(0, p.xp - p.xpFrom))}/${p.xpNext - p.xpFrom}`) + 5;
      this.levelGauge(tx, y, p, dt, null, { who: i + 1, bw: Math.max(10, tight ? room - lead - 1 : Math.min(62, room - lead - nums)), plain: tight });
      y += 11; const text = `${hp}/${p.hpMax}`, hx = tx + (tight ? 10 : lead), hw = Math.max(8, Math.min(62, x + bw - 4 - hx - textWidth(text) - 4)), fill = Math.round(hw * hp / p.hpMax);
      drawText(c, '♥', tx, y, blink ? '#ffffff' : '#ff5a6e'); c.fillStyle = 'rgba(8,4,16,0.85)'; c.fillRect(hx - 1, y - 1, hw + 2, 9); c.fillStyle = '#4a2130'; c.fillRect(hx, y, hw, 7);
      c.fillStyle = blink ? '#ffffff' : low ? '#ff8a3a' : '#ff5a6e'; c.fillRect(hx, y, fill, 7); c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(hx, y, fill, 2); drawText(c, text, hx + hw + 4, y, blink ? '#ffffff' : '#ff9aa8');
      y += 11; const w = WEAPONS[p.wield]; drawText(c, fit(`† ${Math.round((p.atk + ((armOf(p, p.wield) || {}).atk || 0)) * 10) / 10}  ${w ? w.short.toLowerCase() : p.weapon}`, room), tx, y, '#62b0ff');
      y += 11; drawText(c, fit(`◊ ${p.def}  ${tight ? 'P' : 'Power'} ${p.power}`, room), tx, y, '#c98bff');
      y += 11; const state = out ? 'out of it' : p.downed ? 'down!' : p.web > 0 ? 'webbed' : !i && view.drunk ? 'drunk' : '';
      const carries = i ? (p.potions ? `${p.potions} draught${p.potions > 1 ? 's' : ''}` : '') : `● ${p.gold}` + (p.gems ? `  ◆ ${p.gems}` : '');
      drawText(c, fit(state && i ? state : carries, room), tx, y, state && i ? '#ff8a6a' : i ? '#ff9ab0' : '#ffcb52'); if (state && !i && textWidth(carries) + 8 + textWidth(state) <= room) drawText(c, state, tx + textWidth(carries) + 8, y, '#ff8a6a');
    });
    drawText(c, `Party power ${view.power}`, 5, top - 12, '#c98bff'); this.goatLines(view, top - 13);
  }
  // any goats, as a name and a small bar each, going up from y
  goatLines(view, y) {
    const c = this.ctx;
    (view.goats || []).forEach((m, i, all) => {
      const my = y - 1 - (all.length - i) * 10, hp = Math.max(0, m.hp), bx = 8 + 58, bw = 40;
      drawText(c, m.name.slice(0, 10), 8, my, m.out ? '#7d7896' : '#cfc8e8');
      if (m.out) { drawText(c, 'gone home', bx, my, '#ff8a6a'); return; }
      c.fillStyle = 'rgba(8,4,16,0.85)'; c.fillRect(bx - 1, my, bw + 2, 7); c.fillStyle = '#4a2130'; c.fillRect(bx, my + 1, bw, 5);
      c.fillStyle = hp / m.hpMax < 0.35 ? '#ff8a3a' : '#ff5a6e'; c.fillRect(bx, my + 1, Math.round(bw * hp / m.hpMax), 5);
      drawText(c, `${hp}/${m.hpMax}`, bx + bw + 5, my, '#ff9aa8');
    });
  }

  // The name as typed in a real text box: the same letters and length as by key.
  typeName(text) { if (this.naming) this.naming.text = [...text].filter((ch) => FONT[ch] && /[A-Za-z0-9 '\-]/.test(ch)).join('').slice(0, 12); return this.naming ? this.naming.text : ''; }
  // Typing a name. Returns the finished name when Enter is pressed.
  key(e) {
    const n = this.naming; if (!n) return null;
    if (e.key === 'Enter') { const name = n.text.trim() || 'Wren'; this.naming = null; return name; }
    if (e.key === 'Backspace') n.text = n.text.slice(0, -1);
    else if (e.key.length === 1 && FONT[e.key] && /[A-Za-z0-9 '\-]/.test(e.key) && n.text.length < 12) n.text += e.key;
    return null;
  }
  // A click, in screen pixels. Returns the name of the button hit, if any.
  click(cssX, cssY) {
    const x = cssX / this.zoom, y = cssY / this.zoom, PAD = 3;      // PAD: how far outside a button (in lettering pixels) still counts as on it
    const direct = this.buttons.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    if (direct && direct.id !== 'nothing' && direct.id !== 'hintbox') return direct.id;
    // just off the edge of a button: the nearest one within reach, so long as it is drawn on whatever the pointer is over
    let best = null, bd = Infinity;
    for (const b of this.buttons) {
      if (b.id === 'nothing' || b.id === 'hintbox' || b.w > 200 || b.h > 40) continue;      // only real buttons grow: a whole card or list box does not
      if (direct && !(b.x + b.w / 2 >= direct.x && b.x + b.w / 2 <= direct.x + direct.w && b.y + b.h / 2 >= direct.y && b.y + b.h / 2 <= direct.y + direct.h)) continue;      // over a card: only that card's own buttons, never one hidden behind it
      const dx = Math.max(b.x - x, x - b.x - b.w, 0), dy = Math.max(b.y - y, y - b.y - b.h, 0), d = Math.hypot(dx, dy);
      if (dx <= PAD && dy <= PAD && d < bd) { bd = d; best = b; }
    }
    return best ? best.id : direct ? direct.id : null;
  }
  // A finger, which is wider than a pointer: whatever it lands on, or else the nearest button whose
  // edge it is close to, as if every button were at least 44 screen pixels each way.
  tap(cssX, cssY) {
    const x = cssX / this.zoom, y = cssY / this.zoom, want = 44 / this.zoom, direct = this.buttons.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    let hit = direct;
    if (!direct || direct.id === 'nothing' || direct.id === 'hintbox' || direct.id === 'guidebody') {
      let best = Infinity;
      for (const b of this.buttons) {
        if (b.id === 'nothing' || b.id === 'hintbox' || b.id === 'guidebody') continue;
        if (direct && direct.id === 'guidebody' && !(b.x >= direct.x && b.x + b.w <= direct.x + direct.w && b.y >= direct.y - 8 && b.y + b.h <= direct.y + direct.h)) continue;      // on the Guide: only the Guide's own buttons
        const dx = Math.max(b.x - x, x - b.x - b.w, 0), dy = Math.max(b.y - y, y - b.y - b.h, 0), d = Math.hypot(dx, dy);
        if (dx <= Math.max(0, (want - b.w) / 2) && dy <= Math.max(0, (want - b.h) / 2) && d < best) { best = d; hit = b; }
      }
    }
    const real = hit && hit.id !== 'nothing' && hit.id !== 'hintbox', spot = real ? { x: hit.x + hit.w / 2, y: hit.y + hit.h / 2 } : { x, y };
    this.mouse.x = spot.x; this.mouse.y = spot.y;            // lights up what was pressed, or shows what there is to say about it
    clearTimeout(this.lift); this.lift = setTimeout(() => { this.mouse.x = this.mouse.y = -1; this.armed = null; }, real && !hit.id.startsWith('pack:') ? 180 : 5000);
    return hit ? hit.id : null;
  }
  hover(cssX, cssY) { this.mouse.x = cssX / this.zoom; this.mouse.y = cssY / this.zoom; return !!this.click(cssX, cssY); }

  button(id, label, x, y, opts = {}) {
    const c = this.ctx, w = textWidth(label) + 8, h = 13, hot = this.mouse.x >= x && this.mouse.x < x + w && this.mouse.y >= y && this.mouse.y < y + h;
    c.fillStyle = opts.fill || (hot ? 'rgba(70,56,110,0.92)' : 'rgba(18,12,32,0.78)'); c.fillRect(x, y, w, h);
    c.fillStyle = opts.edge || (hot ? '#c9b8ff' : '#5a4c86'); c.fillRect(x, y, w, 1); c.fillRect(x, y + h - 1, w, 1); c.fillRect(x, y, 1, h); c.fillRect(x + w - 1, y, 1, h);
    drawText(c, label, x + 4, y + 3, opts.color || (hot ? '#ffffff' : '#d6ccf2'), 1, !opts.flat);      // flat: dark letters on a pale button want no shadow
    this.buttons.push({ id, x, y, w, h });
    return w;
  }

  // A slider from 0 to 10, on parchment. Press anywhere along it or drag; slideAt says what a place on it stands for.
  slider(id, value, x, y, w) {
    const c = this.ctx, k = x + Math.round(w * value / 10); (this.sliders ||= {})[id] = { x, w };
    c.fillStyle = '#3d2c22'; c.fillRect(x - 2, y + 2, w + 4, 4); c.fillStyle = '#e8a82a'; c.fillRect(x - 1, y + 3, Math.max(0, k - x), 2);
    for (let n = 0; n <= 10; n += 5) { c.fillStyle = '#8a744e'; c.fillRect(x + Math.round(w * n / 10), y + 7, 1, 2); }
    c.fillStyle = '#3d2c22'; c.fillRect(k - 4, y - 2, 8, 12); c.fillStyle = '#ffcb52'; c.fillRect(k - 3, y - 1, 6, 10);
    this.buttons.push({ id, x: x - 6, y: y - 4, w: w + 12, h: 15 });
  }
  slideAt(id, cssX) { const s = this.sliders[id]; return Math.round(Math.max(0, Math.min(1, (cssX / this.zoom - s.x) / s.w)) * 10); }
  // The light of the dungeon, set while looking at it: a small card under the buttons.
  drawLook(look, W) {
    const w = 150, x = W - w - 8, y = 26, dark = { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' }; this.panel(x, y, w, 76, 'lookshut');
    LOOK.forEach(([k, label], i) => { drawText(this.ctx, label, x + 10, y + 11 + i * 16, '#3d2c22', 1, false); this.slider('look:' + k, look[k], x + 54, y + 11 + i * 16, 82); });
    this.button('lookreset', 'As it was', x + Math.round((w - textWidth('As it was') - 8) / 2), y + 58, dark); this.buttons.push({ id: 'nothing', x, y, w, h: 76 });
  }

  // ── drawing, once per frame ──
  // view: { project(x,y,z) → [screenX, screenY] in screen pixels, hero, mobs, level, speed, nudges, muted, running }
  draw(dt, view) {
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height, z = this.zoom;
    const at = (x, y, zz = 0) => { const p = view.project(x, y, zz); return [Math.round(p[0] / z), Math.round(p[1] / z)]; };
    this.time += dt; this.titleT += dt; this.warnT = Math.max(0, this.warnT - dt);
    c.clearRect(0, 0, W, H); this.buttons = []; this.dialog = null;

    if (view.running && view.hero) {
      const h = view.hero;
      // health bars over hurt creatures, and a long one for the boss
      for (const m of view.mobs) {
        if (m.rank === 'boss') {
          if (!m.awake) continue;
          const bw = Math.min(220, W - 160), bx = Math.round((W - bw) / 2), by = H - 22 - ((view.mates || []).length ? PARTY_H : 0);
          drawText(c, m.name, Math.round((W - textWidth(m.name)) / 2), by - 11, '#ffd9f4');
          c.fillStyle = 'rgba(8,4,16,0.85)'; c.fillRect(bx - 1, by - 1, bw + 2, 7);
          c.fillStyle = '#4a2140'; c.fillRect(bx, by, bw, 5);
          c.fillStyle = '#ff5ab4'; c.fillRect(bx, by, Math.round(bw * Math.max(0, m.hp) / m.hpMax), 5);
        } else if (m.mini) {                                 // a mini boss: its name and a longer bar over its head, once it has seen somebody
          if (!m.awake) continue;
          const [sx, sy] = at(m.x, m.y + (m.span ? m.r * 2 + 0.5 : m.r + 0.55));
          drawText(c, m.name, Math.round(sx - textWidth(m.name) / 2), sy - 10, '#ffd9a0');
          c.fillStyle = 'rgba(8,4,16,0.85)'; c.fillRect(sx - 17, sy - 1, 34, 5);
          c.fillStyle = '#4a2a18'; c.fillRect(sx - 16, sy, 32, 3);
          c.fillStyle = '#ffa040'; c.fillRect(sx - 16, sy, Math.max(1, Math.round(32 * Math.max(0, m.hp) / m.hpMax)), 3);
        } else if (m.hp < m.hpMax) {
          const [sx, sy] = at(m.x, m.y + (m.span ? m.r * 2 + 0.25 : m.r + 0.3));
          c.fillStyle = 'rgba(8,4,16,0.85)'; c.fillRect(sx - 7, sy - 1, 14, 4);
          c.fillStyle = '#ff5a6e'; c.fillRect(sx - 6, sy, Math.max(1, Math.round(12 * m.hp / m.hpMax)), 2);
        }
      }
      // damage numbers and pick-ups drift upward
      for (let i = this.floats.length - 1; i >= 0; i--) {
        const f = this.floats[i]; f.age += dt;
        if (f.age > 1.1) { this.floats.splice(i, 1); continue; }
        const [sx, sy] = at(f.wx, f.wy + f.age * 0.9 + (f.age < 0.12 ? f.age * 2.5 : 0.3)), s = f.big ? 2 : 1;
        if (f.age < 0.95 || Math.floor(f.age * 30) % 2) drawText(c, f.text, sx - Math.round(textWidth(f.text, s) / 2), sy, f.color, s);
      }
      this.drawStrikes(c, at, dt, W, H);
      if (view.tip && !this.report) this.creatureNote(view.tip, at, W, H);
      // what the adventurer is saying
      if (this.bubble) {
        const b = this.bubble; b.age += dt;
        if (b.age > b.hold) this.bubble = null;
        else {
          const shown = Math.floor(b.age * 34); let left = shown;
          const bw = Math.max(...b.lines.map((l) => textWidth(l))) + 10, bh = b.lines.length * 10 + 7;
          const sp = (b.who && (view.mates || []).find((c) => c.mate === b.who)) || h, [hx, hy] = at(sp.x, sp.y + 2.05);
          const bx = Math.max(3, Math.min(W - bw - 3, hx - Math.round(bw / 2))), by = Math.max(3, hy - bh - 5);
          c.fillStyle = '#17111f'; c.fillRect(bx - 1, by, bw + 2, bh); c.fillRect(bx, by - 1, bw, bh + 2);
          c.fillStyle = '#f6f0df'; c.fillRect(bx, by, bw, bh);
          const tx = Math.max(bx + 4, Math.min(bx + bw - 8, hx));
          c.fillStyle = '#17111f'; c.fillRect(tx - 1, by + bh, 5, 1); c.fillRect(tx, by + bh + 1, 3, 1); c.fillRect(tx + 1, by + bh + 2, 1, 2);
          c.fillStyle = '#f6f0df'; c.fillRect(tx, by + bh - 1, 3, 2); c.fillRect(tx + 1, by + bh + 1, 1, 1);
          b.lines.forEach((line, i) => { const part = line.slice(0, Math.max(0, left)); left -= line.length + 1; drawText(c, part, bx + 5, by + 5 + i * 10, '#2a2038', 1, false); });
          b.typed = Math.min(shown, b.text.length);
        }
      }
      // the stat block
      const L = view.level, lines = [
        [h.name, '#ffffff'],
        ['gauge', ''],
        ['health', ''],
        [`† ${Math.round((h.atk + ((armOf(h, h.wield) || {}).atk || 0)) * 10) / 10}  ${WEAPONS[h.wield] ? WEAPONS[h.wield].short.toLowerCase() : h.weapon}`, '#62b0ff'],
        [`◊ ${h.def}   Power ${h.power}`, '#c98bff'],
        [`● ${h.gold}` + (h.gems ? `  ◆ ${h.gems}` : ''), '#ffcb52'],
      ];
      if (h.web > 0) lines.push(['webbed', '#d9d6e6']);
      if (view.drunk) lines.push(['drunk', '#ffcb52']);
      let y = H - 8 - lines.length * 11;
      const party = (view.mates || []).length > 0; if (party) this.partyBoxes(view, dt, W, H); else this.goatLines(view, y - 2);
      for (const [text, color] of party ? [] : lines) {
        if (text === 'gauge') this.levelGauge(8, y, h, dt);
        else if (text === 'health') {                          // a bar, with the numbers beside it
          const hp = Math.max(0, h.hp), low = hp / h.hpMax < 0.35, blink = low && Math.floor(this.time * 4) % 2, bx = 8 + textWidth('Lv 1') + 5, bw = 62, fill = Math.round(bw * hp / h.hpMax);
          drawText(c, '♥', 8, y, blink ? '#ffffff' : '#ff5a6e');
          c.fillStyle = 'rgba(8,4,16,0.85)'; c.fillRect(bx - 1, y - 1, bw + 2, 9); c.fillStyle = '#4a2130'; c.fillRect(bx, y, bw, 7);
          c.fillStyle = blink ? '#ffffff' : low ? '#ff8a3a' : '#ff5a6e'; c.fillRect(bx, y, fill, 7); c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(bx, y, fill, 2);
          drawText(c, `${hp}/${h.hpMax}`, bx + bw + 5, y, blink ? '#ffffff' : '#ff9aa8');
        } else drawText(c, text, 8, y, color);
        if (text === h.name && h.voice && h.voiceKnown) drawText(c, h.voice, 8 + textWidth(h.name) + 7, y, '#8f88aa');      // what kind of talker they are, once you have heard them out
        y += 11;
      }
      this.drawPack(h, view, W, party ? H - PARTY_H + 4 : H);
      if (this.streakT > 0) {                                 // a party in a crowd: how many have gone down in a row
        this.streakT -= dt;
        if (this.streak >= 5) { const s = this.streak >= 10 && this.streakT > 2.4 ? 3 : 2, text = `${this.streak} in a row!`; c.globalAlpha = Math.min(1, this.streakT * 2); drawText(c, text, W - 10 - textWidth(text, s), 26, this.streak >= 20 ? '#ff5ab4' : this.streak >= 10 ? '#ff9a3a' : '#ffe36a', s); c.globalAlpha = 1; }
      }
      if (this.bannerT > 0) {                                // a big shout across the top, e.g. on a new level
        this.bannerT -= dt;
        const s = 3, bob = Math.round(Math.sin(this.time * 9) * 2), flash = Math.floor(this.time * 8) % 2;
        if (this.bannerT > 0.4 || flash) drawText(c, this.bannerText, Math.round((W - textWidth(this.bannerText, s)) / 2), Math.round(H * 0.2) + bob, flash ? '#fff2a8' : '#ffcb52', s);
      }
      // title: large at first, then tucked into the corner with the clock
      const mm = Math.floor(view.time / 60), ss = String(Math.floor(view.time % 60)).padStart(2, '0');
      if (this.titleT < 5) {
        c.globalAlpha = Math.min(1, 5 - this.titleT);
        const title = `Level ${L.level}`;
        drawText(c, title, Math.round((W - textWidth(title, 2)) / 2), 22, '#f4f0ff', 2);
        drawText(c, L.name, Math.round((W - textWidth(L.name)) / 2), 42, '#9fe8d8');
        if (L.power) { const P = view.rated || L.power, mine = view.power || h.power, rated = `${view.hard && view.hard !== 'Normal' ? `${view.hard}. ` : ''}Rated power ${P[0]} to ${P[1]}. ${(view.mates || []).length ? 'The party' : h.name} has ${mine}.`; drawText(c, rated, Math.round((W - textWidth(rated)) / 2), 54, mine < P[0] ? '#ff8a8a' : mine < P[1] ? '#ffcb52' : '#92e56c'); }
        c.globalAlpha = 1;
      }
      // buttons, right to left along the top
      let bx = W - 6;
      const place = (id, label, opts) => { bx -= textWidth(label) + 8; this.button(id, label, bx, 5, opts); bx -= 3; };
      place('mute', view.muted ? '♪ off' : '♪ on');
      if (!this.report) place('look', 'Light');
      if (view.speed) place('speed', `▸ ${view.speed}x`);
      if (!this.report) place('nudges', view.nudges ? 'Nudges on' : 'Nudges off');
      if (view.centre && !this.report) place('centre', 'Centre');
      if (view.nudges && !this.report) place('retreat', 'Call back', this.warnT > 0 && Math.floor(this.time * 3) % 2 ? { fill: 'rgba(150,40,50,0.95)', edge: '#ffb0a8', color: '#ffffff' } : undefined);
      if (view.away && !this.report) {      // the adventurer is off the screen: an arrow at the edge points to them
        const a = view.away, ax = a.x / z, ay = a.y / z, pulse = 0.75 + 0.25 * Math.sin(this.time * 6);
        c.save(); c.translate(Math.round(ax), Math.round(ay)); c.rotate(a.a); c.globalAlpha = pulse;
        c.fillStyle = 'rgba(14,9,28,0.8)'; c.beginPath(); c.moveTo(10, 0); c.lineTo(-7, -8); c.lineTo(-3, 0); c.lineTo(-7, 8); c.closePath(); c.fill();
        c.fillStyle = '#ffe36a'; c.beginPath(); c.moveTo(8, 0); c.lineTo(-5, -6); c.lineTo(-2, 0); c.lineTo(-5, 6); c.closePath(); c.fill();
        c.restore(); c.globalAlpha = 1;
      }
      // where and when, shortened if the window is too narrow to fit it beside the buttons
      const long = `Level ${L.level}  ${L.name}  ${view.floors > 1 ? `Floor ${view.floor}/${view.floors}  ` : ''}${mm}:${ss}`, fits = textWidth(long) < bx - 12, topY = fits || bx > 40 ? 8 : 22;
      const clock = `${mm}:${ss}`, brief = view.floors > 1 ? `Floor ${view.floor}/${view.floors}  ${clock}` : clock, room = topY === 8 ? bx - 12 : W - 16, where = `Level ${L.level}  ${L.name}`, more = fits ? 0 : 12;
      const plate = (text, y) => { c.fillStyle = 'rgba(14,9,28,0.66)'; c.fillRect(4, y - 3, textWidth(text) + 8, 12); drawText(c, text, 8, y, '#ece6fa'); };      // on a dark plate: a pale sky behind it hid the words
      if (fits) plate(long, topY);
      else {                                                   // two lines: the floor and the clock, then the dungeon under them
        const both = textWidth(brief) < room, fl = both || view.floors < 2 ? '' : `  Floor ${view.floor}/${view.floors}`;      // the floor goes below if it does not fit beside the buttons
        plate(both ? brief : clock, topY);
        plate([where + fl, L.name + fl, `Level ${L.level}` + fl].find((s) => textWidth(s) < W - 16) || fl.trim() || L.name, topY + 12);
      }
      // how many monsters still live in this dungeon: a box of its own under the top line, with the number writ large
      const mon = view.monsters, monH = mon ? 24 : 0;
      if (mon) { const n = String(mon.left), of = `of ${mon.max}`, w = 8 + textWidth('Monsters') + 8 + textWidth(n, 2) + 6 + textWidth(of) + 8, y0 = topY + 12 + more;
        c.fillStyle = '#8a744e'; c.fillRect(7, y0 - 1, w + 2, 22); c.fillStyle = 'rgba(14,9,28,0.92)'; c.fillRect(8, y0, w, 20);
        drawText(c, 'Monsters', 16, y0 + 6, '#cfc8e8'); drawText(c, n, 16 + textWidth('Monsters') + 8, y0 + 3, mon.left ? '#ffcb52' : '#92e56c', 2); drawText(c, of, 16 + textWidth('Monsters') + 8 + textWidth(n, 2) + 6, y0 + 6, '#9a92b8'); }
      // what they have been asked to see to down here
      (view.quests || []).forEach((q, i) => { const done = q.got >= q.n; drawText(c, `★ ${q.title}${q.n > 1 ? ` ${q.got}/${q.n}` : ''}${done ? ': done' : ''}`, 8, (fits || bx > 40 ? 20 : 34) + more + monH + i * 11, done ? '#92e56c' : '#ffe36a'); });
    }
    if (view.look && !this.report) this.drawLook(view.look, W);
    if (view.veil > 0) { c.fillStyle = `rgba(4,2,10,${Math.min(1, view.veil)})`; c.fillRect(0, 0, W, H); if (view.floors > 1 && view.veil > 0.25) { const text = `Floor ${view.floor}`; drawText(c, text, Math.round((W - textWidth(text, 2)) / 2), Math.round(H / 2) - 8, '#cfc8e8', 2); } }
    if (this.naming) this.drawNaming(dt, W, H);
    if (this.picking) this.drawPicking(W, H);
    if (this.hint) this.drawHint(dt, W, H);
    if (this.report) this.drawReport(dt, W, H);
  }

  // The pack, along the bottom on the right: one box per slot. With nudges on, a weapon can be
  // clicked to take it in hand and a draught to drink it; "auto" hands the pack back to the adventurer.
  drawPack(h, view, W, H) {
    const c = this.ctx, items = [];
    for (const w of h.weapons) items.push({ icon: w, lit: w === h.wield, id: w === h.wield ? null : `pack:equip:${w}`, tip: `${WEAPONS[w].name}, ${WEAPONS[w].blow}` + (w === h.wield ? ' (in hand)' : '') });
    for (let i = 0; i < h.potions; i++) items.push({ icon: 'potion', id: 'pack:potion', tip: `Healing draught, heals ${h.heals}` });
    const bar = h.goldStack || STACK.gold; for (let g = h.gold; g > 0; g -= bar) items.push({ icon: 'coin', tip: `${Math.min(g, bar)} gold` });
    for (let g = h.gems; g > 0; g -= STACK.gems) items.push({ icon: 'gem', tip: `${Math.min(g, STACK.gems)} gem${Math.min(g, STACK.gems) > 1 ? 's' : ''}` });
    for (const [k, v] of Object.entries(h.materials)) for (let g = v; g > 0; g -= STACK.material) items.push({ icon: 'sack', tip: `${Math.min(g, STACK.material)} ${k}` });
    const n = Math.max(h.slots, items.length), row = Math.min(n, Math.max(5, Math.floor((W - 190) / 13))), rows = Math.ceil(n / row), x0 = W - 8 - row * 13, y = (W < 560 && view.mobs.some((m) => m.rank === 'boss' && m.awake) ? H - 50 : H - 21) - (rows - 1) * 14, can = (view.nudges || h.auto === false) && !this.report;
    let tip = null;
    for (let i = 0; i < n; i++) {
      const it = items[i], x = x0 + (i % row) * 13, sy = y + Math.floor(i / row) * 14, hot = this.mouse.x >= x && this.mouse.x < x + 13 && this.mouse.y >= sy && this.mouse.y < sy + 13;
      drawSlot(c, x, sy, it && it.icon, { lit: (it && it.lit) || (hot && can && it && it.id) });
      if (it && hot) tip = it.tip + (can && it.id ? `: ${touch.on ? 'tap again' : 'click'} to ${it.icon === 'potion' ? 'drink' : 'use'}` : '');
      if (it && it.id && can) this.buttons.push({ id: it.id, x, y: sy, w: 13, h: 13 });
    }
    const full = items.length >= h.slots, label = `Pack ${Math.min(items.length, h.slots)}/${h.slots}`;
    drawText(c, label, x0, y - 10, full ? '#ff8a6a' : '#cfc8e8');
    if (can) { const text = h.auto ? 'auto' : 'by hand'; this.button('pack:auto', text, x0 - textWidth(text) - 12, y, h.auto ? undefined : { fill: 'rgba(90,60,20,0.92)', edge: '#ffcb52', color: '#fff2a8' }); }
    if (h.handsMax) {      // strikes of the god hand left this run, always shown on the line above the pack's label: a pink square for each one left
      const t = `God hand ${h.hands} left`, pips = h.handsMax * 8, x = Math.max(4, W - 8 - pips - 5 - textWidth(t));
      drawText(c, t, x, y - 22, h.hands ? '#ff8ad0' : '#8f88aa');
      for (let i = 0; i < h.handsMax; i++) {
        const px = x + textWidth(t) + 5 + i * 8, on = i < h.hands;
        c.fillStyle = 'rgba(8,4,16,0.85)'; c.fillRect(px - 1, y - 23, 8, 9);
        c.fillStyle = on ? '#ff5ab4' : '#4a3a5a'; c.fillRect(px, y - 22, 6, 7);
        if (on) { c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(px, y - 22, 6, 2); }
      }
    }
    if (tip) drawText(c, tip, Math.max(4, W - 8 - textWidth(tip)), h.handsMax ? y - 34 : y - 22, '#fff2a8');
  }
  // The note over a creature the pointer is on: its name and health, what hurts it most, what glances off it,
  // and whether this adventurer knows that and carries the weapon for it.
  creatureNote(t, at, W, H) {
    const c = this.ctx, BLOW = { slash: '#ff8a7a', bash: '#ffb85a', stab: '#7ac0ff' }, VERB = { slash: 'slashes', bash: 'bashes', stab: 'stabs' }, up = (s) => s[0].toUpperCase() + s.slice(1);
    const rows = [[[t.name, '#ffffff']]];                        // each row: pieces of text, each in its colour
    if (t.weak) rows.push([['Weak to ', '#ffe36a'], [t.weak, BLOW[t.weak] || '#ffe36a']]);
    if (t.resist) rows.push([[up(t.resist), BLOW[t.resist] || '#9aa0b8'], [' glances off', '#9aa0b8']]);
    if (t.weak) rows.push(t.known ? [[`${t.who} knows this`, '#b6f08a']] : [[`${t.who} has not learned this`, '#cfc8e8']]);
    if (t.weak) rows.push(t.has ? [[t.wields === t.weak ? 'Right weapon in hand' : 'Right weapon in the pack', '#8fd0ff']] : [[`Carries nothing that ${VERB[t.weak] || t.weak}`, '#ff9a8a']]);
    const health = `♥ ${t.hp}/${t.hpMax}`, wide = (r) => r.reduce((a, [s]) => a + textWidth(s), 0);
    const w = Math.max(wide(rows[0]) + 10 + textWidth(health), ...rows.map(wide)) + 10, h = rows.length * 10 + 7, [sx, sy] = at(t.x, t.y), reach = Math.abs(at(t.x + t.r, t.y)[0] - sx) + 5;
    // above the creature and above the adventurer, clear of both; if there is no room up there, beside the creature on the side away from the adventurer
    const top = Math.min(at(t.x, t.top)[1], Math.abs(t.heroX - t.x) < 9 ? at(t.heroX, t.heroTop)[1] : 1e9), over = top - h - 10 >= 16;
    const x = Math.max(2, Math.min(W - w - 2, over ? sx - Math.round(w / 2) : t.x < t.heroX ? sx - reach - w : sx + reach)), y = over ? top - h - 10 : Math.max(16, Math.min(H - h - 44, sy - Math.round(h / 2)));
    c.fillStyle = '#6a5a8a'; c.fillRect(x - 1, y - 1, w + 2, h + 2); c.fillStyle = 'rgba(22,15,34,0.94)'; c.fillRect(x, y, w, h);
    c.fillStyle = '#6a5a8a'; c.fillRect(x + 4, y + 12, w - 8, 1);
    drawText(c, health, x + w - 5 - textWidth(health), y + 3, '#ff8a9a', 1, false);
    rows.forEach((r, i) => { let tx = x + 5; for (const [s, colour] of r) { drawText(c, s, tx, y + 3 + i * 10 + (i ? 2 : 0), colour, 1, false); tx += textWidth(s); } });
  }
  // shut: what closing it does. It puts a red cross on the corner, and a click outside does the same.
  panel(x, y, w, h, shut = null) {
    const c = this.ctx;
    c.fillStyle = 'rgba(8,4,16,0.55)'; c.fillRect(x + 3, y + 4, w, h);
    c.fillStyle = '#3d2c22'; c.fillRect(x - 2, y - 2, w + 4, h + 4);
    c.fillStyle = '#eadfc4'; c.fillRect(x, y, w, h);
    c.fillStyle = '#d6c8a6'; c.fillRect(x, y + h - 3, w, 3); c.fillRect(x + w - 2, y, 2, h);
    c.fillStyle = '#b9a67e'; c.fillRect(x + 4, y + 4, w - 8, 1); c.fillRect(x + 4, y + h - 6, w - 8, 1);
    if (shut) { this.dialog = { id: shut, x, y, w, h }; this.cross(shut, x + w, y); }
  }
  // The red cross, sitting on a corner so that it covers as little as it can.
  cross(id, right, top) {
    const c = this.ctx, n = 13, x = Math.min(this.canvas.width - n - 1, right - 7), y = Math.max(1, top - 6), hot = this.mouse.x >= x && this.mouse.x < x + n && this.mouse.y >= y && this.mouse.y < y + n;
    c.fillStyle = '#3d1210'; c.fillRect(x, y, n, n); c.fillStyle = hot ? '#ff5a48' : '#d0342a'; c.fillRect(x + 1, y + 1, n - 2, n - 2); c.fillStyle = hot ? '#ff9a8a' : '#e8685a'; c.fillRect(x + 1, y + 1, n - 2, 1);
    c.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) { c.fillRect(x + 3 + i, y + 3 + i, 1, 1); c.fillRect(x + 9 - i, y + 3 + i, 1, 1); if (i < 6) { c.fillRect(x + 4 + i, y + 3 + i, 1, 1); c.fillRect(x + 8 - i, y + 3 + i, 1, 1); } }
    this.buttons.unshift({ id, x, y, w: n, h: n });          // first, so nothing under it is pressed instead
  }
  // What a click here closes: the dialogue on top, if the click is outside it.
  outside(cssX, cssY) { const d = this.dialog, x = cssX / this.zoom, y = cssY / this.zoom; return d && (x < d.x || x >= d.x + d.w || y < d.y || y >= d.y + d.h) ? d.id : null; }
  drawHint(dt, W, H) {
    const c = this.ctx, n = this.hint; n.age += dt;
    const typing = n.text.length / 26;                       // seconds a floating box takes to type itself out
    if (n.floating && n.age > typing + 12) { this.hint = null; return; }
    const w = Math.min(262, W - 12), lines = wrapText(n.text, w - 28), h = 24 + lines.length * 11 + 20, x = Math.round((W - w) / 2);
    const y = !n.floating ? Math.max(4, Math.round((H - h) / 2) - 6) : W >= 560 ? H - h - 8 : Math.min(24, Math.max(4, H - h - 4));      // floating: along the bottom, between the stat block and the pack, where there is room
    this.panel(x, y, w, h, 'hintbox');
    let left = n.floating ? Math.floor(n.age * 26) : Infinity;
    lines.forEach((l, i) => { drawText(c, l.slice(0, Math.max(0, left)), x + 14, y + 14 + i * 11, '#3d2c22', 1, false); left -= l.length + 1; });
    n.typed = Math.min(n.text.length, n.floating ? Math.floor(n.age * 26) : n.text.length);
    if (!n.floating || n.age > typing) drawText(c, n.prompt, x + Math.round((w - textWidth(n.prompt)) / 2), y + h - 18, !n.floating && Math.floor(n.age * 2) % 2 ? '#b8741a' : '#7a5a3a', 1, false);      // it glows on and off, and never goes away
    if (n.floating) this.buttons.push({ id: 'hintbox', x, y, w, h });       // a click anywhere on it closes it
  }
  drawPicking(W, H) {
    const c = this.ctx, rows = Object.entries(PERSONALITIES), w = Math.min(W - 8, 104 + Math.max(...rows.map(([, p]) => textWidth(p.hint)))), h = 44 + rows.length * 15, x = Math.round((W - w) / 2), y = Math.max(4, Math.round((H - h) / 2) - 6);
    this.panel(x, y, w, h);
    const head = `What is ${this.picking.name} like?`; drawText(c, head, x + Math.round((w - textWidth(head)) / 2), y + 12, '#3d2c22', 1, false);
    rows.forEach(([id, p], i) => { const yy = y + 30 + i * 15; this.button(`voice:${id}`, p.label, x + 12, yy, { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' }); drawText(c, p.hint, x + 92, yy + 3, '#7a5a3a', 1, false); });
  }
  drawNaming(dt, W, H) {
    const c = this.ctx, n = this.naming; n.age += dt;
    const w = 210, h = touch.on ? 98 : 86, x = Math.round((W - w) / 2), y = touch.on ? Math.round(H * 0.1) : Math.round((H - h) / 2) - 10;      // near the top on a tablet, clear of its keyboard
    this.panel(x, y, w, h);
    const mid = (text, yy, color, s = 1) => drawText(c, text, x + Math.round((w - textWidth(text, s)) / 2), yy, color, s, false);
    mid('A new adventurer arrives', y + 12, '#3d2c22');
    mid('at the mouth of the cave.', y + 23, '#3d2c22');
    mid('What is their name?', y + 40, '#7a5a3a');
    const shown = n.text + (Math.floor(n.age * 2.5) % 2 ? '_' : ' ');
    c.fillStyle = '#fbf6e6'; c.fillRect(x + 40, y + 52, w - 80, 14); c.fillStyle = '#b9a67e'; c.fillRect(x + 40, y + 66, w - 80, 1);
    if (n.text || !touch.on) drawText(c, shown, x + Math.round((w - textWidth(n.text + '_')) / 2), y + 56, '#2a2038', 1, false);
    n.box = [x + 36, y + 46, w - 72, 24].map((v) => v * this.zoom);        // where the unseen typing box goes, in screen pixels
    if (touch.on) { const go = 'Set off'; this.button('setoff', go, x + Math.round((w - textWidth(go) - 8) / 2), y + 76, { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' }); if (!n.text) mid('Tap to type', y + 56, '#b9a67e'); }
    else mid('Enter to set off', y + 72, '#9a8460');
  }
  // The report card scrolls when the window is too short for all of it. by: font pixels, down is more.
  scrollReport(by) { const R = this.report; if (!R || !R.max) return false; R.scroll = Math.max(0, Math.min(R.max, (R.scroll || 0) + by)); R.held = true; return true; }
  drawReport(dt, W, H) {
    const c = this.ctx, R = this.report, r = R.result; R.age += dt;
    const rows = r.rows, notes = R.notes || [], w = 250, h = 60 + rows.length * 12 + 86 + notes.length * 10 + (notes.length ? 2 : 0), x = Math.round((W - w) / 2), tall = Math.min(h, H - 8), top = Math.max(4, Math.round((H - h) / 2));
    const ink = '#3d2c22', faint = '#8a744e';
    if (h > H - 4 && this.zoom > 1) { this.shrink = (this.shrink || 0) + 1; this.resize(...this.css); return; }      // too tall for this window: letter it smaller
    const last = R.buttons[R.buttons.length - 1]; this.panel(x, top, w, tall, last && last.id !== 'again' ? last.id : null);
    // the buttons stay at the foot; everything above them moves
    const step = 0.32, count = Math.min(rows.length, Math.floor((R.age - 0.5) / step)), tLoot = 0.5 + rows.length * step + 0.3, tStamp = tLoot + 0.7, room = tall - 30;
    R.max = h - tall;
    if (!R.max) R.scroll = 0;
    else if (!R.held) { const to = R.age > tLoot ? R.max : Math.max(0, Math.min(R.max, 46 + count * 12 + 14 - room)); R.scroll = (R.scroll || 0) + (to - (R.scroll || 0)) * Math.min(1, dt * 6); }      // follow the lines as they are stamped, until the player scrolls
    R.scroll = Math.max(0, Math.min(R.max, R.scroll));
    const y = top - Math.round(R.scroll);
    c.save(); if (R.max) { c.beginPath(); c.rect(x, top + 5, w, tall - 29); c.clip(); }
    const heading = r.kind === 'won' ? 'REPORT CARD' : r.kind === 'failed' ? 'LIMPED HOME' : 'CALLED BACK';
    drawText(c, heading, x + Math.round((w - textWidth(heading, 2)) / 2), y + 11, ink, 2, false);
    const sub = `${r.hero.name}  -  Level ${r.level.level}: ${r.level.name}`;
    drawText(c, sub, x + Math.round((w - textWidth(sub)) / 2), y + 31, faint, 1, false);
    // one line appears at a time, each with a stamp
    for (let i = 0; i < count; i++) {
      const row = rows[i], yy = y + 46 + i * 12;
      drawText(c, row.name, x + 14, yy, ink, 1, false);
      if (row.note) drawText(c, row.note, x + w - 44 - textWidth(row.note), yy, faint, 1, false);
      c.fillStyle = GRADE_COLOR[row.letter]; c.fillRect(x + w - 34, yy - 2, 20, 11);
      drawText(c, row.letter, x + w - 34 + Math.round((20 - textWidth(row.letter)) / 2), yy, '#ffffff', 1, false);
    }
    let tick = count;
    const yy = y + 46 + rows.length * 12 + 4;
    if (R.age > tLoot) {
      tick++;
      c.fillStyle = '#b9a67e'; c.fillRect(x + 12, yy - 3, w - 24, 1);
      const bonus = r.handsOff ? `Hands-off bonus  +${r.handsOff}` : 'Nudged along the way';
      drawText(c, bonus, x + 14, yy + 2, r.handsOff ? '#3d7a3a' : faint, 1, false);
      const mats = Object.entries(r.loot.materials).map(([k, v]) => k.startsWith('art:') ? `artefact: ${(ARTEFACTS[k.slice(4)] || { name: k }).name}${v > 1 ? ` x${v}` : ''}` : `${v} ${k}`).join(', ');      // an artefact by its name, for a collector in the village
      drawText(c, `● ${r.loot.gold}` + (r.loot.gems ? `   ◆ ${r.loot.gems}` : '') + `   ✦ ${r.loot.xp}`, x + 14, yy + 15, ink, 1, false);
      if (mats) drawText(c, mats, x + 14, yy + 27, faint, 1, false);
      this.levelGauge(x + 14, yy + 40, r.hero, 0, ink);
      if (r.hero.levelsGained) drawText(c, 'New level!', x + 14 + 150, yy + 40, '#3d7a3a', 1, false);
      notes.forEach((n, i) => drawText(c, n.text, x + 14, yy + 54 + i * 10, n.color || faint, 1, false));
    }
    if (R.age > tStamp) {
      tick++;
      const s = R.age - tStamp < 0.12 ? 5 : 4, col = GRADE_COLOR[r.letter], sx = x + w - 62, sy = yy + 6;
      c.fillStyle = col; c.fillRect(sx - 3, sy - 3, 50, 44); c.fillStyle = '#eadfc4'; c.fillRect(sx - 1, sy - 1, 46, 40);
      c.fillStyle = col; c.fillRect(sx + 1, sy + 1, 42, 36);
      drawText(c, r.letter, sx + Math.round((44 - textWidth(r.letter, s)) / 2), sy + Math.round((38 - 7 * s) / 2), '#fff7e0', s, false);
    }
    c.restore();
    R.bar = null;
    if (R.max) {                                             // how far down the card you are
      const len = tall - 34, thumb = Math.max(10, Math.round(len * len / (len + R.max))), bx = x + w - 10, by = top + 7;
      c.fillStyle = '#b9a67e'; c.fillRect(x + 4, top + tall - 24, w - 8, 1);
      c.fillStyle = '#cbbd98'; c.fillRect(bx, by, 5, len); c.fillStyle = '#7a5a3a'; c.fillRect(bx, by + Math.round((len - thumb) * R.scroll / R.max), 5, thumb);
      R.bar = { x: bx - 3, w: 12, y: by, travel: Math.max(1, len - thumb) };
    }
    if (R.age > tStamp + 0.6) {
      for (const b of R.buttons) if (b.live) Object.assign(b, b.live());      // a button whose words and use change while the card is up
      const total = R.buttons.reduce((a, b) => a + textWidth(b.label) + 8, 0) + (R.buttons.length - 1) * 5;
      let bx = x + 14 + Math.max(0, Math.round((w - 90 - total) / 2));
      for (const b of R.buttons) bx += this.button(b.off ? 'nothing' : b.id, b.label, bx, top + tall - 19, b.off ? { fill: '#cfc3a4', edge: '#b9ab88', color: '#978a6c', flat: true } : { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' }) + 5;
    }
    const sound = tick > R.shown ? (tick === rows.length + 2 ? 'bigstamp' : 'stamp') : null;
    R.shown = tick;
    this.reportSound = sound;
  }
}
