// The loading screen: the name of the game, "Loading" and a bar with its number. It is the first thing each page
// runs (title, town and dungeon) and needs only the lettering, so it is up while everything else arrives.
// The page says in its <body> what to load next (data-page) and about how many files that fetches (data-files).
// The number is real: files that have come in, then what the page itself reports. In a small dungeon window
// inside the town only the bar is shown.
import { drawText, textWidth } from './hud.js';

const PAGE = document.body.dataset.page, FILES = Number(document.body.dataset.files);      // being a little out only makes the bar jump
const SHARE = PAGE === './title.js' ? 60 : 85;             // how much of the bar those files are
const framed = (() => { try { return window.parent !== window && !!window.parent.__closeFrame; } catch { return false; } })();
const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
canvas.id = 'loading'; canvas.style.cssText = 'z-index: 10; image-rendering: pixelated; transition: opacity 0.35s;';
document.body.append(canvas);

let target = 0, shown = 0, done = false, over = false, failed = '', last = performance.now();
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function progress(percent) { target = Math.max(target, Math.min(100, percent)); }      // it never goes backwards
export function ready() { progress(100); done = true; }
// Let the bar be drawn before a long piece of work holds the page up. A hidden page draws nothing, so do not wait for ever.
export const painted = () => new Promise((go) => { setTimeout(go, 150); requestAnimationFrame(() => setTimeout(go, 0)); });

let came = 0;
const watch = new PerformanceObserver((list) => { came += list.getEntries().length; progress(SHARE * Math.min(1, came / FILES)); window.__files = came; });
try { watch.observe({ type: 'resource', buffered: true }); } catch { /* an old browser: the later steps still move the bar */ }

// nothing behind this screen can be pressed until it has gone
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, (e) => { if (!over) e.stopImmediatePropagation(); }, true);

function draw(now) {
  const dt = Math.max(0, now - last) / 1000; last = now;      // true time, however few frames there are: a slow computer must not wait longer for the bar than for the game
  if (!done && !failed) target = Math.max(target, target + (97 - target) * Math.min(dt, 1) * 0.035);      // a big file can take a while to arrive: the bar creeps on meanwhile, slower as it nears the end, and real news overtakes it
  shown = Math.min(target, shown + Math.max(done ? 200 : 12, (target - shown) * 7) * Math.min(dt, done ? 1 : 0.1));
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
    drawText(c, failed, Math.round((W - textWidth(failed)) / 2), y, '#ff9a8a'); drawText(c, again, Math.round((W - textWidth(again)) / 2), y + 12, '#d6ccf2');
  } else {
    drawText(c, 'Loading', x, y, '#d6ccf2'); drawText(c, n, x + w - textWidth(n), y, '#ffcb52');
    const full = w - 2, fill = Math.round(full * shown / 100);
    c.fillStyle = '#5e5878'; c.fillRect(x, y + 12, w, 10); c.fillStyle = '#1a0f2e'; c.fillRect(x + 1, y + 13, full, 8);
    c.fillStyle = '#ffcb52'; c.fillRect(x + 1, y + 13, fill, 8); c.fillStyle = '#fff2a8'; c.fillRect(x + 1, y + 13, fill, 2);
    if (!framed) { const note = 'Can take a while after updates.'; drawText(c, note, Math.round((W - textWidth(note)) / 2), y + 28, '#8a84a6'); }      // the first start of a new version is the slow one
  }
  if (done && shown >= 100) {
    watch.disconnect();
    setTimeout(() => { over = true; canvas.style.opacity = 0; canvas.style.pointerEvents = 'none'; setTimeout(() => canvas.remove(), 400); }, 200);      // long enough to see it reach 100
    return;
  }
  requestAnimationFrame(draw);
}
draw(performance.now());
// only now fetch the rest, so that the big files do not hold this screen up
painted().then(() => import(PAGE)).catch((e) => { console.error('page error:', e.stack || e); failed = 'The game could not be loaded.'; });
