// The title page: the name of the game over a slow view of the town, and the main menu.
// A placeholder for now. Start game, Continue, Load, Settings, Exit to desktop. The Windows version
// also has Check for update, and shows a new version coming down at the foot of the page.
import * as THREE from 'three';
import { buildTown, YAW } from './town.js';
import { loadSprites } from './sprite.js';
import { Lens } from './post.js';
import { Governor } from './pace.js';
import { Hud, drawText, textWidth, wrapText } from './hud.js';
import { webDesk } from './webdesk.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { progress, ready, painted } from './loading.js';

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
progress(60);
await loadSprites(['door', 'window', 'sign', 'fire']);
progress(68); await painted();
// the town's pictures arrive on their own once it is built; the loading screen stays until they are in
const pictures = new Promise((go) => { const m = THREE.DefaultLoadingManager; m.onProgress = (url, got, all) => progress(80 + 15 * got / all); m.onLoad = go; setTimeout(go, 15000); });
const town = buildTown(); scene.add(town.group);
progress(80); await painted();
const lens = new Lens(renderer, { flat: true }), governor = new Governor(renderer, lens), hud = new Hud(document.getElementById('hud'));

let state = await desk.state();
if (state.settings.muted || params.has('mute')) setMuted(true);
desk.onChange((s) => { state = s; });
let update = null, barAt = 0;                       // the Windows version updating itself (see updater.js), and how far along the bar is drawn
if (desktop) { desk.update.onChange((u) => { update = u; }); update = await desk.update.state(); }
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
  else if (id === 'update') { if (update.phase === 'ready') await desk.update.restart(); else await desk.update.check(); }
  else if (id === 'restart') await desk.update.restart();
  else if (id === 'page') await desk.update.page();
  else if (id === 'back') panel = null;
  else if (id === 'sound') { setMuted(!isMuted()); desk.setting('muted', isMuted()); }
  else if (id === 'nudges') desk.setting('nudges', !(state.settings.nudges !== false));
  else if (id === 'hints') desk.setting('hints', !(state.settings.hints !== false));
  else if (id === 'notify') desk.setting('notify', state.settings.notify !== true);
}

// ── a new version, at the foot of the page: what is happening, a bar while it comes down, and what to press ──
function drawUpdate(c, W, H, dt) {
  const u = update, mb = (n) => (n / 1048576).toFixed(1), y = H - 40;
  let text = '', color = '#d6ccf2', button = null;
  if (u.phase === 'checking' && u.asked) text = 'Checking for an update...';
  else if (u.phase === 'newest' && u.asked) text = `You have the newest version, ${u.version}.`;
  else if (u.phase === 'failed' && (u.asked || u.to)) { text = u.to ? `Version ${u.to} could not be downloaded.` : 'Could not check for an update.'; color = '#ff9a8a'; }
  else if (u.phase === 'off') text = 'This copy runs from the project folder and does not update itself.';
  else if (u.phase === 'loading') text = `Downloading version ${u.to}   ${mb(u.got)} of ${mb(u.size)} MB`;
  else if (u.phase === 'ready') { text = `Version ${u.to} is ready.`; color = '#9fe8a0'; button = ['restart', 'Restart now']; }
  else if (u.phase === 'big') { text = `Version ${u.to} needs a new download.`; button = ['page', 'Open the page']; }
  if (!text) return false;
  const loading = u.phase === 'loading', bw = button ? textWidth(button[1]) + 8 : 0, tw = textWidth(text) + (button ? 8 + bw : 0), w = Math.min(W - 8, Math.max(tw, loading ? 200 : 0) + 20), x = Math.round((W - w) / 2), tx = Math.round((W - tw) / 2);
  c.fillStyle = 'rgba(10,6,22,0.86)'; c.fillRect(x, y, w, loading ? 30 : 20);
  drawText(c, text, tx, y + 7, color);
  if (button) hud.button(button[0], button[1], tx + tw - bw, y + 4);
  if (loading) {
    const full = w - 20, to = u.size ? clamp(u.got / u.size, 0, 1) : 1;
    barAt = to < barAt ? to : barAt + (to - barAt) * Math.min(1, dt * 10);
    c.fillStyle = '#5e5878'; c.fillRect(x + 9, y + 18, full + 2, 8); c.fillStyle = '#1a0f2e'; c.fillRect(x + 10, y + 19, full, 6);
    c.fillStyle = '#ffcb52'; c.fillRect(x + 10, y + 19, Math.round(full * barAt), 6); c.fillStyle = '#fff2a8'; c.fillRect(x + 10, y + 19, Math.round(full * barAt), 1);
  } else barAt = 0;
  return true;
}

// ── lettering ──
function draw(dt) {
  const c = hud.ctx, W = hud.canvas.width, H = hud.canvas.height, ink = '#3d2c22', faint = '#8a744e', dark = { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' };
  hud.time += dt; c.clearRect(0, 0, W, H); hud.buttons = []; hud.dialog = null;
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
  const items = [['start', 'Start game', true], ['continue', 'Continue', hasGame()], ['load', 'Load', true], ['settings', 'Settings', true], ...(update ? [['update', update.phase === 'ready' ? 'Restart to update' : 'Check for update', !['checking', 'loading'].includes(update.phase)]] : []), ['exit', 'Exit to desktop', true]];
  for (const [id, label, on] of items) {
    const w = textWidth(label, ms), x = Math.round((W - w) / 2), hot = on && !panel && hud.mouse.x >= x - 10 && hud.mouse.x < x + w + 10 && hud.mouse.y >= y - 3 && hud.mouse.y < y + step - 3;
    if (hot) { c.fillStyle = 'rgba(255,203,82,0.16)'; c.fillRect(x - 10, y - 3, w + 20, step - 1); drawText(c, '▸', x - 8 * ms, y, '#ffcb52', ms); }
    drawText(c, label, x, y, !on ? '#5e5878' : hot ? '#ffffff' : '#d6ccf2', ms);
    if (on && !panel) hud.buttons.push({ id, x: x - 10, y: y - 3, w: w + 20, h: step - 1 });
    y += step;
  }
  const note = 'An early build. Everything here is a placeholder.';
  if (!(update && drawUpdate(c, W, H, dt)) && textWidth(note) < W - 10) drawText(c, note, Math.round((W - textWidth(note)) / 2), H - 14, '#6a6488');
  if (update) drawText(c, 'v' + update.version, 5, H - 12, '#6a6488');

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
    hud.panel(x, py, w, h, 'back');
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

window.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const over = hud.click(e.clientX, e.clientY); hud.hover(e.clientX, e.clientY); document.body.style.cursor = over && over !== 'nothing' ? 'pointer' : 'default'; });
window.addEventListener('pointerdown', (e) => { const hit = e.pointerType === 'touch' ? hud.tap(e.clientX, e.clientY) : hud.click(e.clientX, e.clientY); if (hit) press(hit); else if (panel) panel = null; });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') panel = null; if (e.key === 'Enter' && !panel) press(hasGame() ? 'continue' : 'start'); });
function resize() { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); lens.setSize(); hud.resize(w, h); }
window.addEventListener('resize', resize); resize();

await pictures; progress(95); await painted();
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
  if (window.__frames === 2) ready();                  // the first picture is the slow one
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
