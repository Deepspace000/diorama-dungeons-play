// The title page: the name of the game over a slow view of the town, and the main menu.
// A placeholder for now. Start game, Continue, Load, Settings, Exit to desktop.
import * as THREE from 'three';
import { buildTown, YAW } from './town.js';
import { loadSprites } from './sprite.js';
import { Lens } from './post.js';
import { Governor } from './pace.js';
import { Hud, drawText, textWidth, wrapText } from './hud.js';
import { webDesk } from './webdesk.js';
import { sfx, setMuted, isMuted } from './audio.js';

window.addEventListener('error', (e) => console.error('page error:', e.message));
window.addEventListener('unhandledrejection', (e) => console.error('page error:', e.reason && (e.reason.stack || e.reason)));

const params = new URLSearchParams(location.search), rad = THREE.MathUtils.degToRad, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const desk = window.desk || webDesk(), desktop = !!window.desk;

// ── the picture behind the menu: the town, seen from a little further off, drifting ──
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0818);
const FOV = 20, PITCH = rad(34), camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 5, 400);
await loadSprites(['door', 'window', 'sign', 'fire']);
const town = buildTown(); scene.add(town.group);
const lens = new Lens(renderer, { flat: true }), governor = new Governor(renderer, lens), hud = new Hud(document.getElementById('hud'));

let state = await desk.state();
if (state.settings.muted || params.has('mute')) setMuted(true);
desk.onChange((s) => { state = s; });
let panel = params.get('panel');                    // null, or which small page is open: 'confirm', 'load', 'settings', 'bye'
const hasGame = () => state.heroes.length > 0;

// ── what the buttons do ──
async function press(id) {
  if (id === 'nothing') return;
  sfx('click');
  if (id === 'start') { if (hasGame()) panel = 'confirm'; else await desk.newGame(); }
  else if (id === 'startover') await desk.newGame();
  else if (id === 'continue' || id === 'loadit') { if (hasGame()) await desk.town(true); }
  else if (id === 'load') panel = 'load';
  else if (id === 'settings') panel = 'settings';
  else if (id === 'exit') { if (!(await desk.quit())) panel = 'bye'; }
  else if (id === 'back') panel = null;
  else if (id === 'sound') { setMuted(!isMuted()); desk.setting('muted', isMuted()); }
  else if (id === 'nudges') desk.setting('nudges', !(state.settings.nudges !== false));
  else if (id === 'hints') desk.setting('hints', !(state.settings.hints !== false));
  else if (id === 'notify') desk.setting('notify', state.settings.notify !== true);
}

// ── lettering ──
function draw(dt) {
  const c = hud.ctx, W = hud.canvas.width, H = hud.canvas.height, ink = '#3d2c22', faint = '#8a744e', dark = { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' };
  hud.time += dt; c.clearRect(0, 0, W, H); hud.buttons = [];
  const veil = c.createLinearGradient(0, 0, 0, H);
  veil.addColorStop(0, 'rgba(6,4,14,0.78)'); veil.addColorStop(0.5, 'rgba(6,4,14,0.36)'); veil.addColorStop(1, 'rgba(6,4,14,0.8)');
  c.fillStyle = veil; c.fillRect(0, 0, W, H);

  // the name of the game: on one line if it fits, otherwise on two
  const s = clamp(Math.floor((W - 16) / 97), 2, 5), lines = textWidth('DIORAMA DUNGEONS', 3) < W - 16 ? ['DIORAMA DUNGEONS'] : ['DIORAMA', 'DUNGEONS'], big = lines.length > 1 ? clamp(Math.floor((W - 16) / 49), 2, 5) : s;
  let y = Math.round(H * (lines.length > 1 ? 0.08 : 0.13));
  for (const line of lines) {
    const x = Math.round((W - textWidth(line, big)) / 2);
    drawText(c, line, x + big, y + big, '#1a0f2e', big, false); drawText(c, line, x, y, '#ffcb52', big, false);
    c.save(); c.beginPath(); c.rect(0, y, W, big * 3); c.clip(); drawText(c, line, x, y, '#fff2a8', big, false); c.restore();      // a lighter top edge to the letters
    y += big * 9;
  }
  const sub = 'POCKET QUESTS', ss = Math.max(1, big - 2);
  drawText(c, sub, Math.round((W - textWidth(sub, ss)) / 2), y + 2, '#9fe8d8', ss);
  y += ss * 9 + Math.round(H * 0.07);

  // the menu
  const ms = W >= 380 && H >= 300 ? 2 : 1, step = 9 * ms + 7;
  const items = [['start', 'Start game', true], ['continue', 'Continue', hasGame()], ['load', 'Load', true], ['settings', 'Settings', true], ['exit', 'Exit to desktop', true]];
  for (const [id, label, on] of items) {
    const w = textWidth(label, ms), x = Math.round((W - w) / 2), hot = on && !panel && hud.mouse.x >= x - 10 && hud.mouse.x < x + w + 10 && hud.mouse.y >= y - 3 && hud.mouse.y < y + step - 3;
    if (hot) { c.fillStyle = 'rgba(255,203,82,0.16)'; c.fillRect(x - 10, y - 3, w + 20, step - 1); drawText(c, '▸', x - 8 * ms, y, '#ffcb52', ms); }
    drawText(c, label, x, y, !on ? '#5e5878' : hot ? '#ffffff' : '#d6ccf2', ms);
    if (on && !panel) hud.buttons.push({ id, x: x - 10, y: y - 3, w: w + 20, h: step - 1 });
    y += step;
  }
  const note = 'An early build. Everything here is a placeholder.';
  if (textWidth(note) < W - 10) drawText(c, note, Math.round((W - textWidth(note)) / 2), H - 14, '#6a6488');

  // the small pages
  if (panel) {
    c.fillStyle = 'rgba(6,4,14,0.55)'; c.fillRect(0, 0, W, H);
    const w = Math.min(250, W - 12), rows = [];
    let heading = '', buttons = [['back', 'Back']];
    if (panel === 'confirm') { heading = 'Start a new game?'; rows.push(...wrapText('The game you have now will be lost: your adventurers, their kit and everything they have found.', w - 24).map((t) => [t])); buttons = [['startover', 'Start over'], ['back', 'Keep my game']]; }
    else if (panel === 'load') {
      heading = 'Saved games';
      if (hasGame()) { const top = Math.max(...state.heroes.map((h) => h.level)); rows.push([state.heroes.map((h) => h.name).join(', '), ink], [`Level ${top}   ● ${state.gold}   ★ ${state.fame}`, faint, ['loadit', 'Load']]); }
      else rows.push(['Nothing saved yet.']);
      rows.push([''], ['One slot for now. More later.']);
    } else if (panel === 'settings') {
      heading = 'Settings';
      rows.push(['Sound', ink, ['sound', isMuted() ? 'Off' : 'On']], ['Nudges during a run', ink, ['nudges', state.settings.nudges !== false ? 'On' : 'Off']], ['Hints', ink, ['hints', state.settings.hints !== false ? 'On' : 'Off']]);
      if (desktop) rows.push(['Notices when they come home', ink, ['notify', state.settings.notify === true ? 'On' : 'Off']]);
    } else if (panel === 'bye') { heading = 'Exit'; rows.push(...wrapText('This is a browser tab, so there is no desktop to go back to: just close the tab. Your game is saved.', w - 24).map((t) => [t])); }
    const h = 34 + rows.length * 15 + 22, x = Math.round((W - w) / 2), py = Math.max(4, Math.round((H - h) / 2));
    hud.panel(x, py, w, h);
    drawText(c, heading, x + Math.round((w - textWidth(heading)) / 2), py + 10, ink, 1, false);
    rows.forEach(([text, color, button], i) => {
      const ry = py + 30 + i * 15;
      drawText(c, text, x + 12, ry, color || faint, 1, false);
      if (button) hud.button(button[0], button[1], x + w - 12 - textWidth(button[1]) - 8, ry - 3, dark);
    });
    const total = buttons.reduce((a, b) => a + textWidth(b[1]) + 8, 0) + (buttons.length - 1) * 6; let bx = x + Math.round((w - total) / 2);
    for (const [id, label] of buttons) bx += hud.button(id, label, bx, py + h - 19, dark) + 6;
    hud.buttons.push({ id: 'nothing', x, y: py, w, h });
  }
}

window.addEventListener('pointermove', (e) => { const over = hud.click(e.clientX, e.clientY); hud.hover(e.clientX, e.clientY); document.body.style.cursor = over && over !== 'nothing' ? 'pointer' : 'default'; });
window.addEventListener('pointerdown', (e) => { const hit = hud.click(e.clientX, e.clientY); if (hit) press(hit); else if (panel) panel = null; });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') panel = null; if (e.key === 'Enter' && !panel) press(hasGame() ? 'continue' : 'start'); });
function resize() { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); lens.setSize(); hud.resize(w, h); }
window.addEventListener('resize', resize); resize();

let last = performance.now(), t = 0;
function frame(now) {
  governor.frame((now - last) / 1000);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  const viewH = Math.max(town.view * 0.8, town.view * 1.45 / camera.aspect), dist = viewH / (2 * Math.tan(rad(FOV / 2)));
  const tx = town.centre.x + Math.sin(t * 0.05) * 7, tz = town.centre.z + Math.cos(t * 0.04) * 4;                 // a slow drift across the island
  camera.position.set(tx + Math.sin(YAW) * Math.cos(PITCH) * dist, Math.sin(PITCH) * dist, tz + Math.cos(YAW) * Math.cos(PITCH) * dist);
  camera.lookAt(tx, 0.6, tz); camera.updateMatrixWorld();
  town.update(t, dt, renderer.domElement.height, FOV);
  lens.render(scene, camera, 0.5, 0.2);
  draw(dt);
  window.__frames = (window.__frames || 0) + 1;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
