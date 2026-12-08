// Playing with fingers, on a tablet or a touch screen.
// touch.on is true from the start on a device without a mouse, and from the first touch on any other.
// The page then has the class "touch", which makes the window controls finger-sized (see page.css).
export const touch = { on: false };
function turnOn() { if (touch.on) return; touch.on = true; document.documentElement.classList.add('touch'); window.dispatchEvent(new Event('resize')); }
if (window.matchMedia('(pointer: coarse)').matches) { touch.on = true; document.documentElement.classList.add('touch'); }
window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') turnOn(); }, true);
window.addEventListener('gesturestart', (e) => e.preventDefault());       // Safari would zoom the whole page

// Two fingers. start() is called as the second comes down; move(ratio, x, y, dx, dy) as they go:
// how much further apart they are than last time, the point between them, and how far that has slid.
export function onPinch(start, move) {
  const down = new Map(); let was = null;
  const now = () => { const [a, b] = [...down.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; };
  window.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; if (e.isPrimary) down.clear(); down.set(e.pointerId, { x: e.clientX, y: e.clientY }); was = down.size === 2 ? now() : null; if (was) start(); });
  window.addEventListener('pointermove', (e) => {
    if (!down.has(e.pointerId)) return;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.size !== 2 || !was) return;
    const n = now(); move(n.d / was.d, n.x, n.y, n.x - was.x, n.y - was.y); was = n;
  });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => { down.delete(e.pointerId); was = null; });
}
