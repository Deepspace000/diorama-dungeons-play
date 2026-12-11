// The loading screen: the name of the game, "Loading" and a bar with its number. It is the first thing each page
// runs (title, town and dungeon) and needs only the lettering, so it is up while everything else arrives.
// The page says in its <body> what to load next (data-page) and about how many files that fetches (data-files).
// The bar runs on time: each page remembers how long it took to load last time, and the bar fills over about that
// long, slowing as it nears the end, until the page is ready. The fill is moved by the browser's own animation, which
// keeps going even while the page is busy building the scene and cannot draw anything else. In a small dungeon window
// inside the town only the bar is shown.
import { drawText, textWidth } from './hud.js';

const PAGE = document.body.dataset.page, FILES = Number(document.body.dataset.files);      // being a little out only makes the bar jump
const framed = (() => { try { return window.parent !== window && !!window.parent.__closeFrame; } catch { return false; } })();
const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
canvas.id = 'loading'; canvas.style.cssText = 'z-index: 10; image-rendering: pixelated; transition: opacity 0.35s;';
document.body.append(canvas);
// the time it took last time (a new version's first start is slower: the estimate catches up the time after)
const KEY = `dd-load:${PAGE}${framed ? ':framed' : ''}`, GUESS = { './townwin.js': 40000, './dungeon.js': 15000, './title.js': 8000 }[PAGE] || 12000;
const EST = (() => { try { const v = Number(localStorage.getItem(KEY)); return v > 500 ? v : GUESS; } catch { return GUESS; } })();
const along = (t) => 99 * (1 - Math.exp(-3 * t / EST));         // percent after t ms: 95 at the estimate, then creeping on
const fillEl = document.createElement('div');
fillEl.style.cssText = 'position: fixed; z-index: 11; pointer-events: none; transform-origin: 0 50%; transform: scaleX(0); background: linear-gradient(#fff2a8 0 25%, #ffcb52 25%); transition: opacity 0.35s;';
document.body.append(fillEl);
const STEPS = 24, run = fillEl.animate(Array.from({ length: STEPS + 1 }, (_, i) => ({ offset: i / STEPS, transform: `scaleX(${along(i / STEPS * EST * 3) / 100})` })),
  { duration: EST * 3, delay: -performance.now(), fill: 'forwards' });       // from when the page began to load, not from when this script ran
// The number turns with the bar, the same way: each figure is a strip of 0 to 9 that the browser rolls, so it keeps counting while the page is busy.
const DW = Math.max(...'0123456789'.split('').map((d) => textWidth(d))) + 2, strip = document.createElement('canvas');
strip.width = DW; strip.height = 100;
for (let d = 0; d < 10; d++) drawText(strip.getContext('2d'), String(d), DW - 2 - textWidth(String(d)), d * 10, '#ffcb52');
const atPct = (p) => -EST / 3 * Math.log(1 - p / 99);            // when the curve reaches p percent
const digits = [10, 1].map((unit) => {
  const box = document.createElement('div'), img = new Image(); img.src = strip.toDataURL();
  box.style.cssText = 'position: fixed; z-index: 11; pointer-events: none; overflow: hidden; transition: opacity 0.35s;';
  img.style.cssText = 'display: block; width: 100%; image-rendering: pixelated; transform-origin: 0 0;';
  box.append(img); document.body.append(box);
  const frames = [];
  for (let p = 0; p <= 98; p++) { const d = Math.floor(p / unit) % 10; frames.push({ offset: Math.min(1, atPct(p) / (EST * 3)), transform: `translateY(${-d * 10}%)`, opacity: unit === 10 && p < 10 ? 0 : 1, easing: 'step-end' }); }
  frames.push({ offset: 1, transform: frames[frames.length - 1].transform, opacity: 1 });
  return { box, roll: img.animate(frames, { duration: EST * 3, delay: -performance.now(), fill: 'forwards' }) };
});

let shown = 0, done = false, doneAt = 0, over = false, failed = '', last = performance.now();
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function progress() { }      // the pages still say how far they have got; the bar now goes by time
export function ready() {
  if (done) return; done = true; doneAt = performance.now();
  try { localStorage.setItem(KEY, String(Math.round(Number(localStorage.getItem(KEY)) > 500 ? 0.5 * Number(localStorage.getItem(KEY)) + 0.5 * doneAt : doneAt))); } catch { /* no storage: the guess is used again */ }
  const now = getComputedStyle(fillEl).transform; run.cancel();
  for (const g of digits) { g.roll.cancel(); g.box.style.display = 'none'; }      // the last moment to 100 is drawn by the page again
  fillEl.animate([{ transform: now }, { transform: 'scaleX(1)' }], { duration: 220, fill: 'forwards' });
}
// Let the bar be drawn before a long piece of work holds the page up. A hidden page draws nothing, so do not wait for ever.
export const painted = () => new Promise((go) => { setTimeout(go, 150); requestAnimationFrame(() => setTimeout(go, 0)); });


// nothing behind this screen can be pressed until it has gone
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, (e) => { if (!over) e.stopImmediatePropagation(); }, true);

function draw(now) {
  const dt = Math.max(0, now - last) / 1000; last = now;      // true time, however few frames there are: a slow computer must not wait longer for the bar than for the game
  shown = done ? Math.min(100, shown + 100 * dt / 0.22) : Math.max(shown, along(now));      // the number follows the same curve as the bar
  const cssW = window.innerWidth, cssH = window.innerHeight, zoom = clamp(Math.round(Math.min(cssH / 330, cssW / 300)), 1, 3), W = Math.ceil(cssW / zoom), H = Math.ceil(cssH / zoom);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  c.fillStyle = '#0a0818'; c.fillRect(0, 0, W, H);
  const one = textWidth('DIORAMA DUNGEONS', 3) < W - 16, lines = one ? ['DIORAMA DUNGEONS'] : ['DIORAMA', 'DUNGEONS'], big = clamp(Math.floor((W - 16) / (one ? 97 : 49)), 2, 5);
  let y = framed ? Math.round(H / 2) - 12 : Math.round((H - lines.length * big * 9 - 50) / 2);
  if (!framed) for (const line of lines) {
    const x = Math.round((W - textWidth(line, big)) / 2);
    drawText(c, line, x + big, y + big, '#1a0f2e', big, false); drawText(c, line, x, y, '#ffcb52', big, false);
    c.save(); c.beginPath(); c.rect(0, y, W, big * 3); c.clip(); drawText(c, line, x, y, '#fff2a8', big, false); c.restore();
    y += big * 9;
  }
  if (!framed) y += 24;
  const w = Math.min(framed ? 150 : 220, W - 24), x = Math.round((W - w) / 2), n = `${Math.floor(shown + 0.001)}%`;
  if (failed) {
    const again = 'Check your connection, then open it again.';
    fillEl.style.display = 'none'; run.cancel(); for (const g of digits) g.box.style.display = 'none';
    drawText(c, failed, Math.round((W - textWidth(failed)) / 2), y, '#ff9a8a'); drawText(c, again, Math.round((W - textWidth(again)) / 2), y + 12, '#d6ccf2');
  } else {
    drawText(c, 'Loading', x, y, '#d6ccf2');
    if (done) drawText(c, n, x + w - textWidth(n), y, '#ffcb52');
    else {      // the figures are the rolling strips; the page draws only the % sign after them
      drawText(c, '%', x + w - textWidth('%'), y, '#ffcb52');
      const z = cssW / W, right = x + w - textWidth('%') - 1;
      digits.forEach((g, i) => Object.assign(g.box.style, { left: `${(right - DW * (2 - i)) * z}px`, top: `${y * z}px`, width: `${DW * z}px`, height: `${10 * z}px` }));
    }
    const full = w - 2, fill = Math.round(full * shown / 100);
    c.fillStyle = '#5e5878'; c.fillRect(x, y + 12, w, 10); c.fillStyle = '#1a0f2e'; c.fillRect(x + 1, y + 13, full, 8);
    const z = cssW / W;      // the fill is the animated block over the bar, placed in the page's own pixels
    Object.assign(fillEl.style, { left: `${(x + 1) * z}px`, top: `${(y + 13) * z}px`, width: `${full * z}px`, height: `${8 * z}px`, display: '' });
    if (!framed) { const note = 'Can take a while after updates.'; drawText(c, note, Math.round((W - textWidth(note)) / 2), y + 28, '#8a84a6'); }      // the first start of a new version is the slow one
  }
  if (done && shown >= 100) {
    setTimeout(() => { over = true; canvas.style.opacity = 0; fillEl.style.opacity = 0; setTimeout(() => { fillEl.remove(); for (const g of digits) g.box.remove(); }, 400); canvas.style.pointerEvents = 'none'; setTimeout(() => canvas.remove(), 400); }, 200);      // long enough to see it reach 100
    return;
  }
  requestAnimationFrame(draw);
}
draw(performance.now());
// only now fetch the rest, so that the big files do not hold this screen up
painted().then(() => import(PAGE)).catch((e) => { console.error('page error:', e.stack || e); failed = 'The game could not be loaded.'; });
