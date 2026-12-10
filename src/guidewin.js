// The Guide's card: a sheet of parchment in a corner of the town page, with a contents list and pages to turn.
// What it says comes from src/guide.js. It is not one of the town's own cards (the "chosen" one): it stays
// open beside a shop or a Kit page, and is drawn last, over everything, with its buttons ahead of all the others.
//   g: { open, topic: a topic's id or null for the contents, page, dx, dy }   dx, dy: how far it has been dragged
// Buttons: guide:shut, guide:home, guide:go:<topic>, guide:page:<n>, and 'guidebody' for the parchment itself.
// Every topic has its own colour, and every thing in it its picture: all of them art the game already has
// (the goods sheet, the sprite sheets, the folk and animals of src/folkart.js), so nothing here can go stale.
import { drawText, textWidth, wrapText, drawIcon } from './hud.js';
import { TOPICS, topicOf } from './guide.js';
import { ASSETS } from './assets.js';
import { personCanvas, animalCanvas, flowerCanvas } from './folkart.js';
import { makePerson } from './game/folk.js';

const INK = '#3d2c22', SOFT = '#6a4e34', FAINT = '#8a744e', COIN = '#a8741a', CREAM = '#fff6dc';
const QUIET = { fill: '#cbbd98', edge: '#8a744e', color: '#3d2c22', flat: true }, DIM = { fill: '#cfc3a4', edge: '#b9ab88', color: '#978a6c', flat: true };
const WIDE = 274, TALL = 262, LINE = 10, PIC = 20, HEAD = 30;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = () => performance.now() / 1000;

// ── pictures ──
const sheets = {};                                          // sprite sheets asked for so far: { img, meta }
function sheetOf(id) {
  let s = sheets[id];
  if (!s) { s = sheets[id] = { img: new Image(), meta: null }; s.img.src = `${ASSETS}sprites/${id}.png`; fetch(`${ASSETS}sprites/${id}.json`).then((r) => r.json()).then((m) => { s.meta = m; }).catch(() => {}); }
  return s.meta && s.img.complete && s.img.naturalWidth ? s : null;
}
const people = {}, boxes = new Map();
// Where the drawing is inside a 32 by 32 frame of a picture made by folkart.js, so that it can sit in the middle of its box.
function inked(canvas) {
  if (boxes.has(canvas)) return boxes.get(canvas);
  let b = { x: 4, y: 6, w: 24, h: 24 };
  try {
    const d = canvas.getContext('2d').getImageData(0, 0, 32, 32).data; let x0 = 32, y0 = 32, x1 = -1, y1 = -1;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (d[(y * 32 + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return b;                                   // nothing painted yet: ask again next time
    b = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  } catch { /* a picture that cannot be read keeps the usual box */ }
  boxes.set(canvas, b); return b;
}
// One picture in a box of a given size. backed: with a little frame behind it. walk: which way a moving sprite faces (-1 mirrors it).
export function paint(c, spec, x, y, box, { backed = true, face = 1, snug = false } = {}) {      // snug: it must fit inside the box
  const cut = spec.indexOf(':'), kind = spec.slice(0, cut), id = spec.slice(cut + 1), t = now();
  c.imageSmoothingEnabled = false;
  if (kind === 'd') {                                       // a plain gem in a colour
    const gx = x + Math.round((box - 9) / 2), gy = y + Math.round((box - 9) / 2);
    drawIcon(c, 'gem', gx + 1, gy + 1, 'rgba(61,44,34,0.35)'); drawIcon(c, 'gem', gx, gy, id); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(gx + 3, gy + 2, 2, 1);
    return;
  }
  if (backed) {
    const dark = kind === 's';
    c.fillStyle = dark ? '#2e2238' : '#c9b88e'; c.fillRect(x, y, box, box);
    c.fillStyle = dark ? '#4a3550' : '#f6eeda'; c.fillRect(x + 1, y + 1, box - 2, box - 2);
    c.fillStyle = dark ? '#5e4662' : '#fffaf0'; c.fillRect(x + 1, y + 1, box - 2, Math.round(box * 0.45));
  }
  if (kind === 'g') {
    const s = sheetOf('goods'); if (!s) return; const n = s.meta.ids.indexOf(id), w = s.meta.size; if (n < 0) return;
    c.drawImage(s.img, n * w, 0, w, w, x + Math.round((box - w) / 2), y + Math.round((box - w) / 2), w, w); return;
  }
  if (kind === 's') {
    const s = sheetOf(id); if (!s) return; const m = s.meta, A = m.anims || {}, an = A.walk || A.fly || A.hop || A.idle || Object.values(A)[0] || { frames: [0], fps: 1 };
    const f = an.frames[Math.floor(t * (an.fps || 4)) % an.frames.length];
    const low = (m.baseline ?? m.frameH) >= m.frameH * 0.75 ? (m.baseline ?? m.frameH) + 1 : m.frameH;      // where its feet are; a flier's sheet has it hanging under the line, so the whole frame counts
    const fine = 16 / (m.pxPerUnit || 16), fw = m.frameW * fine, fl = low * fine;      // the creatures are drawn twice as fine as the rest
    const spare = snug ? 2 : 8, k = (fw <= box + spare && fl <= box + spare ? 1 : fw * 0.5 <= box + 4 && fl * 0.5 <= box + 4 ? 0.5 : 1 / 3) * fine;      // whole steps only, so the pixels stay square
    const dw = Math.round(m.frameW * k), dh = Math.round(m.frameH * k), dx = x + Math.round((box - dw) / 2), dy = y + box - 2 - Math.round(low * k);
    c.save(); if (backed) { c.beginPath(); c.rect(x + 1, y + 1, box - 2, box - 2); c.clip(); }
    if (face < 0) { c.translate(dx + dw, dy); c.scale(-1, 1); c.drawImage(s.img, f * m.frameW, 0, m.frameW, m.frameH, 0, 0, dw, dh); }
    else c.drawImage(s.img, f * m.frameW, 0, m.frameW, m.frameH, dx, dy, dw, dh);
    c.restore(); return;
  }
  const canvas = kind === 'a' ? animalCanvas(id, 0) : kind === 'fl' ? flowerCanvas(id) : kind === 'p' ? personCanvas(people[id] ||= makePerson(id, 3, 'guide-' + id)) : null;
  if (!canvas) return;
  const b = inked(canvas), f = canvas.width >= 64 ? Math.floor(t * 2) % 2 : 0, k = b.w <= box + (snug ? 2 : 8) && b.h <= box + (snug ? 2 : 8) ? 1 : 0.5, dw = Math.round(b.w * k), dh = Math.round(b.h * k);
  c.drawImage(canvas, f * 32 + b.x, b.y, b.w, b.h, x + Math.round((box - dw) / 2), y + box - 2 - dh, dw, dh);
}

// ── words in colour ──
// Figures and a few telling words are picked out: what is gained in green, what is lost in red, plain numbers in blue,
// what a thing needs before it can be bought in red-brown, the three kinds of blow each in their own colour.
const GOOD = '#2f7a3a', BAD = '#b8322a', NUM = '#2a5f9e', NEED = '#a04a1e';
const WORDS = { 'plain.': '#7a6a52', 'iron.': '#5a6878', 'steel.': '#2a6aa8', 'fire-steel.': '#c2551a', 'citrine.': '#a8820a', slash: '#b8322a', bash: '#a86a1a', stab: '#2a6aa8' };
function tinted(lines, base) {
  let need = false; const out = [];
  for (const line of lines) {
    const spans = []; let at = 0;
    for (const word of line.split(' ')) {
      const bare = word.replace(/[.,:;()]+$/, '').replace(/^\(/, ''), low = word.toLowerCase();
      if (word === 'Needs') need = true;
      const colour = need ? NEED : WORDS[low] || WORDS[bare.toLowerCase()] || (/^\+\d[\d.,]*%?$/.test(bare) ? GOOD : /^-\d[\d.,]*%?$/.test(bare) ? BAD : /^\d[\d.,]*%?$/.test(bare) ? NUM : base);
      if (need && /\.$/.test(word)) need = false;
      const last = spans[spans.length - 1];
      if (last && last.colour === colour) last.text += ' ' + word; else spans.push({ at, text: word, colour });
      at += word.length + 1;
    }
    out.push({ text: line, spans });
  }
  return out;
}
function drawSpans(c, row, x, y) { for (const s of row.spans) drawText(c, s.text, x + (s.at ? textWidth(row.text.slice(0, s.at)) : 0), y, s.colour, 1, false); }
const coined = (cost) => (!cost ? '' : /^(\d|from )/.test(cost) ? `● ${cost}` : /\d/.test(cost) && !cost.startsWith('power') ? `${cost} ●` : cost);

// ── laying the pages out ──
// A topic as rows, each as wide as the card allows. keep: never the last row of a page. b: the block a row belongs to.
function rowsOf(topic, width) {
  const rows = [], gap = (h) => { if (rows.length && !rows[rows.length - 1].gap) rows.push({ gap: true, h }); };
  let b = 0;                                                // a heading and the entry after it are one block
  for (const e of topic.build()) {
    const from = rows.length;
    if (e.h) { gap(7); rows.push({ kind: 'h', text: e.h, h: 16, keep: true }); }
    else if (e.t) { for (const r of tinted(wrapText(e.t, width), INK)) rows.push({ kind: 't', ...r, h: LINE }); gap(5); }
    else if (e.g) { rows.push({ kind: 'g', what: e, h: e.g === 'heroes' ? 34 : 30 }); gap(5); }
    else if (e.gal) { for (let i = 0; i < e.gal.length; i += 2) rows.push({ kind: 'gal', cells: e.gal.slice(i, i + 2), h: 31 }); gap(4); }
    else {
      const gem = e.p.startsWith('d:'), box = gem ? 11 : e.ps || PIC, inset = box + (gem ? 4 : 6), cost = coined(e.c);
      const names = wrapText(e.n, width - inset - (cost ? textWidth(cost) + 8 : 0)), said = tinted(wrapText(e.d, width - inset), SOFT);
      names.forEach((text, i) => rows.push({ kind: 'n', text, cost: i ? '' : cost, inset, pic: i ? null : e.p, box, h: LINE, keep: true }));
      for (const r of said) rows.push({ kind: 'd', ...r, inset, h: LINE });
      const tall = (names.length + said.length) * LINE; if (!gem && tall < box + 1) rows.push({ kind: 'pad', h: box + 1 - tall });      // room for the picture
      gap(5);
    }
    for (let i = from; i < rows.length; i++) rows[i].b = b;
    if (!e.h) b++;
  }
  return rows;
}
// The rows shared out over pages of a given height. Worked out once for each topic and size.
const laid = new Map();
function pagesOf(topic, width, room) {
  const key = `${topic.id}:${width}:${room}`; if (laid.has(key)) return laid.get(key);
  const rows = rowsOf(topic, width), pages = [[]]; let used = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]; let page = pages[pages.length - 1];
    if (r.gap) { if (page.length) { page.push(r); used += r.h; } continue; }
    let need = r.h; for (let j = i; rows[j] && rows[j].keep && rows[j + 1]; j++) need += rows[j + 1].h;      // a heading, or a thing's name, takes the row after it along
    if (!rows[i - 1] || rows[i - 1].b !== r.b) { let whole = 0; for (let j = i; rows[j] && rows[j].b === r.b; j++) if (!rows[j].gap) whole += rows[j].h; if (whole <= room * 0.7) need = whole; }      // a short block is never split over two pages
    if (used + need > room && page.length) { pages.push(page = []); used = 0; }
    page.push(r); used += r.h;
  }
  for (const page of pages) while (page.length && page[page.length - 1].gap) page.pop();
  laid.set(key, pages); return pages;
}

// ── drawings made for the Guide ──
const GRAPHICS = {
  // six adventurers walking on the spot
  heroes(c, e, x, y, w) {
    c.fillStyle = '#2e2238'; c.fillRect(x, y, w, 32); c.fillStyle = '#4a3550'; c.fillRect(x + 1, y + 1, w - 2, 30); c.fillStyle = '#5e4662'; c.fillRect(x + 1, y + 1, w - 2, 13); c.fillStyle = '#3a2a40'; c.fillRect(x + 1, y + 27, w - 2, 4);
    for (let i = 0; i < 6; i++) paint(c, 's:' + (i ? 'hero' + (i + 1) : 'hero'), x + Math.round((w - 6 * 34) / 2) + i * 34 + 4, y + 2, 26, { backed: false });
  },
  // the morale bar, with its bands and where each begins
  morale(c, e, x, y, w) {
    const marks = e.marks, tints = ['#c8402f', '#e08a2a', '#d8c050', '#9ac86a', '#4caf50'], at = (v) => x + Math.round((w - 1) * v / 100);
    c.fillStyle = INK; c.fillRect(x - 1, y + 1, w + 2, 12);
    for (let i = 0; i < marks.length - 1; i++) { c.fillStyle = tints[i]; c.fillRect(at(marks[i]), y + 2, at(marks[i + 1]) - at(marks[i]) + (i === marks.length - 2 ? 1 : 0), 10); c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(at(marks[i]), y + 2, at(marks[i + 1]) - at(marks[i]), 3); }
    for (const v of marks) { const label = String(v), lx = clamp(at(v) - Math.round(textWidth(label) / 2), x, x + w - textWidth(label)); if (v > 0 && v < 100) { c.fillStyle = INK; c.fillRect(at(v), y + 2, 1, 10); } drawText(c, label, lx, y + 16, SOFT, 1, false); }
    const m = 50 + 45 * Math.sin(now() * 0.7), mx = at(m); c.fillStyle = CREAM; c.fillRect(mx - 1, y, 3, 14); c.fillStyle = INK; c.fillRect(mx, y, 1, 14);      // a marker wandering along it
  },
  // the tiredness bar filling up, over and over
  tired(c, e, x, y, w) {
    const part = (now() % 6) / 5, full = part >= 1, bw = w - textWidth(e.label) - 10;
    c.fillStyle = INK; c.fillRect(x - 1, y + 3, bw + 2, 10); c.fillStyle = '#d6c8a6'; c.fillRect(x, y + 4, bw, 8);
    c.fillStyle = full ? '#c8402f' : '#5a7ae0'; c.fillRect(x, y + 4, Math.round(bw * Math.min(1, part)), 8); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x, y + 4, Math.round(bw * Math.min(1, part)), 2);
    drawText(c, e.label, x + bw + 8, y + 4, full ? BAD : SOFT, 1, false); drawText(c, full ? 'Full: to bed after this run.' : 'Filling while they are down a dungeon.', x, y + 17, full ? BAD : FAINT, 1, false);
  },
};

// The header band of a page: the topic's colour, its name, its picture.
function header(c, x, y, w, colour, title, icon) {
  c.fillStyle = colour; c.fillRect(x + 3, y + 3, w - 6, 25); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(x + 3, y + 3, w - 6, 2); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 3, y + 26, w - 6, 2);
  const big = textWidth(title, 2) <= w - 58; drawText(c, title, x + 12, y + (big ? 9 : 12), CREAM, big ? 2 : 1, true);
  if (icon) { c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x + w - 42, y + 4, 26, 23); c.save(); c.beginPath(); c.rect(x + w - 42, y + 4, 26, 23); c.clip(); paint(c, icon, x + w - 41, y + 3, 24, { backed: false }); c.restore(); }
}

export function drawGuide(hud, g, W, H) {
  const c = hud.ctx, w = Math.min(WIDE, W - 12), h = Math.min(TALL, H - 16), x0 = W - w - 8, y0 = 26;
  const x = clamp(x0 + Math.round(g.dx || 0), 4, W - w - 4), y = clamp(y0 + Math.round(g.dy || 0), 8, Math.max(8, H - h - 6)); g.dx = x - x0; g.dy = y - y0; g.top = y + HEAD;      // it cannot be dragged off the window; g.top: below it, on a topic's pages, a drag turns the page instead of moving the card
  const others = hud.buttons, box = hud.dialog; hud.buttons = [];
  hud.panel(x, y, w, h); hud.dialog = box; hud.cross('guide:shut', x + w, y);
  const topic = g.topic ? topicOf(g.topic) : null, left = x + 12, width = w - 24, foot = y + h - 20;
  if (!topic) {
    header(c, x, y, w, '#3d2c22', 'Guide', null);
    const ask = 'What do you want to read about?'; drawText(c, ask, x + w - 14 - textWidth(ask), y + 12, '#e8d8b0', 1, false);
    const half = Math.ceil(TOPICS.length / 2), cw = Math.floor(width * 0.53), pitch = Math.min(22, Math.floor((h - HEAD - 6 - 30) / half));
    TOPICS.forEach((T, i) => {
      const bx = left + (i < half ? 0 : cw), by = y + HEAD + 5 + (i % half) * pitch, bw = (i < half ? cw : width - cw) - (i < half ? 3 : 0), hot = hud.mouse.x >= bx && hud.mouse.x < bx + bw && hud.mouse.y >= by && hud.mouse.y < by + pitch - 1;
      c.fillStyle = hot ? T.colour : '#e2d5b4'; c.fillRect(bx, by, bw, pitch - 2); c.fillStyle = T.colour; c.fillRect(bx, by, 3, pitch - 2);
      if (!hot) { c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(bx + 3, by, bw - 3, 1); }
      paint(c, T.icon, bx + 6, by + Math.round((pitch - 2 - 18) / 2) - 1, 18, { backed: false, snug: true });
      drawText(c, T.name, bx + 28, by + Math.round((pitch - 2 - 7) / 2), hot ? CREAM : INK, 1, hot);
      hud.buttons.push({ id: `guide:go:${T.id}`, x: bx, y: by, w: bw, h: pitch - 1 });
    });
    // a goat walks up and down along the foot of the page
    const tip = 'Swipe a page to turn it.', from = textWidth(tip) + 6, span = width - from - 28, lap = (now() * 12) % (span * 2), gx = left + from + (lap < span ? lap : span * 2 - lap);
    drawText(c, tip, left, y + h - 14, FAINT, 1, false);
    paint(c, 's:goat1', Math.round(gx), y + h - 31, 26, { backed: false, face: lap < span ? 1 : -1 });
  } else {
    header(c, x, y, w, topic.colour, topic.name, topic.icon);
    const top = y + HEAD + 4, pages = pagesOf(topic, width, foot - 4 - top), page = clamp(g.page || 0, 0, pages.length - 1); g.page = page;
    let ty = top;
    for (const r of pages[page]) {
      if (r.kind === 'h') { c.fillStyle = topic.colour; c.fillRect(left, ty + 1, width, 12); c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(left, ty + 1, width, 1); drawText(c, r.text, left + 5, ty + 4, CREAM, 1, false); }
      else if (r.kind === 't') drawSpans(c, r, left, ty);
      else if (r.kind === 'n') { if (r.pic) paint(c, r.pic, left, ty - 1, r.box); drawText(c, r.text, left + r.inset, ty, topic.colour, 1, false); if (r.cost) drawText(c, r.cost, left + width - textWidth(r.cost), ty, COIN, 1, false); }
      else if (r.kind === 'd') drawSpans(c, r, left + r.inset, ty);
      else if (r.kind === 'g') GRAPHICS[r.what.g](c, r.what, left, ty, width);
      else if (r.kind === 'gal') r.cells.forEach((q, i) => {
        const cx = left + i * Math.floor(width / 2); paint(c, q.p, cx, ty, 28);
        drawText(c, q.n, cx + 33, ty + (q.c ? 5 : 10), INK, 1, false); if (q.c) drawText(c, coined(q.c), cx + 33, ty + 16, COIN, 1, false);
      });
      ty += r.h;
    }
    let bx = left; bx += hud.button('guide:home', 'Contents', bx, foot, QUIET) + 8;
    if (pages.length > 1) {
      const count = `${page + 1} of ${pages.length}`, mw = textWidth('More') + 8, bw = textWidth('Back') + 8; bx = left + width - mw - bw - textWidth(count) - 12;
      bx += hud.button(`guide:page:${Math.max(0, page - 1)}`, 'Back', bx, foot, page ? QUIET : DIM) + 6; drawText(c, count, bx, foot + 3, SOFT, 1, false); bx += textWidth(count) + 6;
      hud.button(`guide:page:${Math.min(pages.length - 1, page + 1)}`, 'More', bx, foot, page < pages.length - 1 ? QUIET : DIM);
    }
  }
  hud.buttons = [...hud.buttons, { id: 'guidebody', x: x - 2, y: y - 2, w: w + 4, h: h + 4 }, ...others];      // its own buttons first: nothing under the card is pressed through it
}
