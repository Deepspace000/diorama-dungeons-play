'use strict';
// Diorama Dungeons — the desktop shell.
// It keeps the game (who you have hired, what you own, who is out where), saves it, and opens
// the windows: one for the town, and one for each dungeon run you choose to watch.
// Runs do not depend on their windows: they are worked out from the clock (src/game/state.js).

const { app, BrowserWindow, protocol, net, ipcMain, Notification } = require('electron');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const updater = require('./updater.js');

const ROOT = __dirname;
const arg = (name) => {
  const hit = process.argv.find((s) => s.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
};
const flag = (name) => process.argv.includes(`--${name}`);

// ── testing aids ──
//   --shot=<file.png> --solo [--query=a=b&c=d]   one stand-alone dungeon window, pictured, then quit
//   --shots=<prefix> [--save=<file.json>] [--do=hire;send:1:1]   the whole game; every window pictured
//       --do steps: hire, send:<hero>:<level>, go:<leader>:<level>:<id,id>, wait:<ms>, type:<text>, enter, click:<town or run>:<x>:<y>
//   --shot=<file.png> --page=src/town.html [--web] [--js=a.js,b.js]   any page; --web leaves out the desktop app, as in a browser;
//       --js runs each script file in the page in turn
//   --profile=<file.txt>   with any of the above: six seconds of each window under the profiler; lists where each frame's work went
//   --title   with --shots: open on the title page, as the game itself does
//   --fps   print how many frames a second each window manages
//   --shot-delay=<ms>   how long to wait before the pictures
//   --record=<dir> --record-secs=<s> [--record-win=town|run|title]   film a window: every frame it draws, as numbered JPEGs
//       with frames.txt (each frame's time in ms), for the videos; the --js scripts can set timers that act during the filming
//   --width=<px> --height=<px>   the size of the town window (and of a run window, with --run-size)
const shotPath = arg('shot'), shotsPrefix = arg('shots'), testing = !!(shotPath || shotsPrefix);
const shotDelay = Number(arg('shot-delay') || 1500);
const query = arg('query');
// Electron would name its own folder after the game, but Windows allows no colon in a folder name and the game crashes on starting.
app.setPath('userData', testing ? path.join(app.getPath('temp'), 'diorama-dungeons-test') : path.join(os.homedir(), '.diorama-dungeons', 'electron'));
if (testing) app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');      // and still draw at full speed there
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');     // sound without a first click
app.setAppUserModelId('com.dioramadungeons.pocketquests');                       // lets Windows show our notices

// Saved progress lives in the user's home folder, well away from anything Windows may redirect.
// Test runs use a throwaway folder so they can never touch a real save.
const saveDir = testing ? path.join(os.tmpdir(), 'diorama-dungeons-test') : path.join(os.homedir(), '.diorama-dungeons');
// Four saved games. The first is the file there has always been, so nobody loses theirs; slot.json says which is being played.
const SLOTS = 4, fileOf = (n) => path.join(saveDir, n > 1 ? `save${n}.json` : 'save.json'), slotNote = path.join(saveDir, 'slot.json');
let slot = 1; try { if (!testing) slot = Math.min(SLOTS, Math.max(1, Number(JSON.parse(fs.readFileSync(slotNote, 'utf8')).slot) || 1)); } catch { /* the first slot */ }
const raw = (n) => { try { return JSON.parse(fs.readFileSync(fileOf(n), 'utf8')); } catch { return null; } };
function readSave(boot = true) {
  try {
    const fixture = boot && testing && arg('save');
    if (boot && testing && !fixture) return null;
    const data = JSON.parse(fs.readFileSync(fixture ? path.resolve(fixture) : fileOf(slot), 'utf8'));
    if (fixture) {                             // fixtures give ages and seconds left instead of dates
      data.lastSeen = Date.now(); for (const r of data.runs || []) r.startedAt = Date.now() - (r.age || 0) * 1000;
      for (const h of data.heroes || []) { h.moraleAt = Date.now(); if (h.doing && h.doing.left) h.doing.until = Date.now() + h.doing.left * 1000; if (h.drunkLeft) h.drunkUntil = Date.now() + h.drunkLeft * 1000; if (h.haul && h.haul.left) { h.haul.since = Date.now() - (h.haul.gone || 0) * 1000; h.haul.until = Date.now() + h.haul.left * 1000; } }
    }
    return data;
  } catch { return null; }
}
function writeSave() {
  if (!game) return;
  fs.mkdirSync(saveDir, { recursive: true });
  fs.writeFileSync(fileOf(slot) + '.tmp', JSON.stringify(game, null, 2));
  fs.renameSync(fileOf(slot) + '.tmp', fileOf(slot));
}
// What the title page shows of each slot
function slotList() {
  return Array.from({ length: SLOTS }, (_, i) => { const n = i + 1, d = n === slot ? game : raw(n), heroes = (d && d.heroes) || [];
    return { n, current: n === slot, empty: !heroes.length, names: heroes.map((h) => h.name), level: Math.max(0, ...heroes.map((h) => h.level || 1)), gold: (d && d.gold) || 0, fame: (d && d.fame) || 0 }; });
}
// Put the game being played away and take up another slot: a new game there (fresh), or the one saved in it
function useSlot(n, fresh) {
  n = Math.min(SLOTS, Math.max(1, Number(n) || slot)); const old = game; writeSave();
  slot = n; fs.mkdirSync(saveDir, { recursive: true }); fs.writeFileSync(slotNote, JSON.stringify({ slot }));
  game = fresh ? stateModule.startOver(old, Date.now()) : new stateModule.Game(readSave(false), Date.now());
  if (!fresh) { const missed = game.advance(Date.now()); if (missed.length) game.away = stateModule.summarise(missed); }
  writeSave();
}

// The game's own files are served under game://app/ so pages can load modules and images.
protocol.registerSchemesAsPrivileged([
  { scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

// ── windows ──
let game = null, stateModule = null, townWin = null;
const runWins = new Map();            // run id (or 'intro') → window
const allWindows = () => [townWin, ...runWins.values()].filter((w) => w && !w.isDestroyed());
// The title, the town and the first dungeon take turns as the game's one big window. Each is a new window, so each
// takes the place and size the last one was left at (and is maximised or full screen if that was), also after a restart.
const placeNote = path.join(saveDir, 'window.json');
let place = null; try { if (!testing) place = JSON.parse(fs.readFileSync(placeNote, 'utf8')); } catch { /* the first start: the usual size, centred */ }
let placeTimer = null;
function keepPlace(win) {
  const note = () => {
    if (win.isDestroyed() || win.isMinimized()) return;
    const max = win.isMaximized(), full = win.isFullScreen();
    place = { ...(max || full ? (place || {}) : { bounds: win.getNormalBounds() }), max, full };
    if (!place.bounds) place.bounds = win.getNormalBounds();
    clearTimeout(placeTimer); placeTimer = setTimeout(() => { try { fs.writeFileSync(placeNote, JSON.stringify(place)); } catch { /* not worth stopping for */ } }, 500);
  };
  for (const ev of ['move', 'resize', 'maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen']) win.on(ev, note);
}
function inSight(b) {      // a screen that has since been unplugged must not keep the window out of sight
  const { screen } = require('electron');
  return screen.getAllDisplays().some((d) => { const a = d.workArea; return b.x + 80 < a.x + a.width && b.x + b.width - 80 > a.x && b.y >= a.y - 20 && b.y + 40 < a.y + a.height; });
}

function openWindow(page, opts) {
  const win = new BrowserWindow({
    width: opts.width, height: opts.height, useContentSize: true, backgroundColor: '#000000',
    title: opts.title, autoHideMenuBar: true, show: false, x: opts.x, y: opts.y,
    ...(opts.main && place && place.bounds && !testing && inSight(place.bounds) ? { ...place.bounds, useContentSize: false } : {}),
    webPreferences: { contextIsolation: true, backgroundThrottling: false, ...(opts.bare ? {} : { preload: path.join(ROOT, 'preload.js') }) },      // bare: no desktop app behind the page, as in a browser
  });
  win.webContents.on('console-message', (m) => {
    console.log(`[${opts.tag}:${m.level}] ${m.message} (${path.basename(String(m.sourceId || ''))}:${m.lineNumber})`);
  });
  if (testing) win.setPosition(-6000, 100);               // out of sight: tests never get in the way of whoever is using the computer
  if (testing) win.webContents.setAudioMuted(true);       // a test run never makes a sound, whatever the page is told
  if (opts.main && !testing) keepPlace(win);
  win.once('ready-to-show', () => { if (testing) win.showInactive(); else { if (opts.main && place && place.max) win.maximize(); win.show(); if (opts.main && place && place.full) win.setFullScreen(true); } });
  win.loadURL('game://app/' + page);
  return win;
}
function openTown() {
  if (townWin && !townWin.isDestroyed()) { townWin.focus(); return townWin; }
  townWin = openWindow('src/town.html' + (query ? '?' + query : ''), { width: (testing && Number(arg('width'))) || 1280, height: (testing && Number(arg('height'))) || 760, title: 'Diorama Dungeons', tag: 'town', main: true });
  townWin.on('closed', () => { townWin = null; });
  return townWin;
}
function openTitle() {
  const had = runWins.get('title');
  if (had && !had.isDestroyed()) { had.focus(); return had; }
  const win = openWindow('src/title.html' + (query ? '?' + query : ''), { width: 1280, height: 760, title: 'Diorama Dungeons', tag: 'title', main: true });
  runWins.set('title', win);
  win.on('closed', () => { for (const [k, w] of runWins) if (w === win) runWins.delete(k); });
  return win;
}
function openRun(id) {
  const had = runWins.get(id);
  if (had && !had.isDestroyed()) { had.focus(); return had; }
  const n = runWins.size, rec = game && game.run(id);
  const win = openWindow(`src/dungeon.html?${id === 'intro' ? 'intro=1' : 'run=' + id}${query ? '&' + query : ''}`, {
    width: (testing && flag('run-size') && Number(arg('width'))) || 1100, height: (testing && flag('run-size') && Number(arg('height'))) || 620, x: 80 + n * 48, y: 60 + n * 44, tag: 'run' + id, main: id === 'intro',
    title: rec ? `${rec.hero.name} in ${stateModule.levelName(rec.levelId)}` : 'Diorama Dungeons',
  });
  runWins.set(id, win);
  win.on('closed', () => { for (const [k, w] of runWins) if (w === win) runWins.delete(k); });
  return win;
}

// ── the game ──
function snapshot() {
  return {
    now: Date.now(), gold: game.gold, gems: game.gems, fame: game.fame, materials: game.materials, heroes: game.heroes, runs: game.runs,
    clears: game.clears, pop: game.pop, villagers: game.villagers, defs: game.defs, decor: game.decor || {}, settings: game.settings, away: game.away, hire: { cost: stateModule.HIRE_COST, beds: game.beds(), ...game.canHire() }, offers: game.offers, built: game.built, score: game.score(), newFaces: game.newFaces || 0, ...game.shared(),
    watching: [...runWins.keys()],
  };
}
function changed(save = true) {
  if (save) writeSave();
  const s = snapshot();
  for (const w of allWindows()) w.webContents.send('game:changed', s);
}
function tell(done) {
  if (game.settings.notify !== true || !Notification.isSupported()) return;
  for (const d of done) {
    if (d.again && !d.levelUp) continue;                           // someone on repeat only reports the big moments
    const what = d.kind === 'won' ? `is back from ${d.levelName} with grade ${d.letter}` : d.kind === 'failed' ? `limped home from ${d.levelName}` : `came back from ${d.levelName}`;
    new Notification({ title: 'Diorama Dungeons', body: `${d.heroName} ${what}.` + (d.levelUp ? ` Now level ${d.level}!` : '') }).show();
  }
}

function wire() {
  ipcMain.handle('game:state', () => snapshot());
  ipcMain.handle('game:run', (e, id) => { const rec = game.run(id); return rec ? { rec, now: Date.now() } : null; });
  ipcMain.handle('game:begin', (e, name, voice) => {                      // the very first adventurer sets off
    const hero = game.heroes[0] || game.addHero(String(name).slice(0, 12) || 'Wren', { voice });      // the personality the player picked (an unknown one is replaced in Game.fit)
    const rec = game.send(hero.id, 1, Date.now()) || game.run(hero.runId);
    const win = runWins.get('intro'); if (win) { runWins.delete('intro'); runWins.set(rec.id, win); }
    changed(); return { rec, now: Date.now() };
  });
  ipcMain.handle('game:send', (e, heroId, levelId, watch, withIds) => {
    const rec = game.send(heroId, levelId, Date.now(), false, withIds || []);
    if (!rec) return null;
    const from = BrowserWindow.fromWebContents(e.sender);
    if (watch === 'here' && from !== townWin) { for (const [k, w] of runWins) if (w === from) runWins.delete(k); runWins.set(rec.id, from); }
    else if (watch && watch !== 'here') openRun(rec.id);      // 'here' from the town's own window: the frame the run was in shows the new one
    changed(); return { rec, now: Date.now() };
  });
  ipcMain.handle('game:watch', (e, id) => { if (game.run(id)) { openRun(id); changed(false); } return true; });
  ipcMain.handle('game:nudge', (e, id, step, kind) => { const ok = game.nudge(id, step, kind); if (ok) writeSave(); return ok; });
  ipcMain.handle('game:hire', (e, offerId) => { const h = game.hire(Date.now(), offerId); if (h) changed(); return h; });
  ipcMain.handle('game:act', (e, what, ...args) => { const ok = game.act(what, args, Date.now()); if (ok) changed(); return ok; });
  ipcMain.handle('game:repeat', (e, heroId, levelId) => { const h = game.hero(heroId); if (h) { h.repeat = levelId || null; changed(); } return true; });
  ipcMain.handle('game:setting', (e, key, value) => { game.settings[key] = value; changed(); return true; });
  ipcMain.handle('game:awaySeen', () => { game.away = []; changed(); return true; });
  ipcMain.handle('game:town', (e, closeMe) => { openTown(); if (closeMe) { const w = BrowserWindow.fromWebContents(e.sender); if (w && w !== townWin) setTimeout(() => w.close(), 300); } return true; });
  ipcMain.handle('game:title', (e) => { const me = BrowserWindow.fromWebContents(e.sender); openTitle(); if (me && me !== runWins.get('title')) setTimeout(() => !me.isDestroyed() && me.close(), 300); return true; });
  ipcMain.handle('game:slots', () => slotList());
  ipcMain.handle('game:load', (e, n) => {                         // another saved game: every other window goes, and its town opens
    if (Number(n) !== slot && !raw(Number(n))) return false;
    const me = BrowserWindow.fromWebContents(e.sender), old = allWindows().filter((w) => w !== me);
    if (Number(n) !== slot) { useSlot(n, false); for (const w of old) w.close(); }
    if (!game.heroes.length) openRun('intro'); else openTown();
    setTimeout(() => me && !me.isDestroyed() && me.close(), 300);
    return true;
  });
  ipcMain.handle('game:new', (e, n) => {                           // a fresh game: every other window goes, and the first adventurer is named again
    const me = BrowserWindow.fromWebContents(e.sender), old = allWindows().filter((w) => w !== me);
    useSlot(n, true);
    openRun('intro');
    for (const w of old) w.close();
    setTimeout(() => me && !me.isDestroyed() && me.close(), 300);
    return true;
  });
  ipcMain.handle('app:quit', () => { if (!testing) writeSave(); setTimeout(() => app.quit(), 50); return true; });
  updater.listen((s) => { for (const w of allWindows()) w.webContents.send('update:changed', s); });
  ipcMain.handle('update:state', () => { updater.good(); return updater.state(); });
  ipcMain.handle('update:check', () => { updater.check(true); return true; });
  ipcMain.handle('update:restart', () => { writeSave(); app.relaunch(); app.quit(); return true; });
  ipcMain.handle('update:page', () => { updater.page(); return true; });
  ipcMain.handle('music:list', () => { try { return fs.readdirSync(path.join(ROOT, 'assets', 'music')); } catch { return []; } });
}

async function boot() {
  stateModule = await import(pathToFileURL(path.join(ROOT, 'src', 'game', 'state.js')).href);
  game = new stateModule.Game(readSave(), Date.now());
  wire();

  // whatever finished while the game was closed is waiting as news
  const missed = game.advance(Date.now());
  if (missed.length) game.away = stateModule.summarise(missed);
  writeSave();
  setInterval(() => {
    const done = game.advance(Date.now());
    if (done.length) tell(done);
    changed(done.length > 0);
  }, 500);

  if (shotPath && arg('page')) runWins.set('page', openWindow(arg('page') + (query ? '?' + query : ''), { width: Number(arg('width') || 1280), height: Number(arg('height') || 720), title: 'Diorama Dungeons', tag: 'page', bare: flag('web') }));      // any page, for a picture of it
  else if (shotPath && flag('solo')) runWins.set('solo', openWindow('src/dungeon.html?solo=1' + (query ? '&' + query : ''), { width: 1280, height: 720, title: 'Diorama Dungeons', tag: 'solo' }));
  else if (!testing || flag('title')) openTitle();                // the game opens on its title page
  else if (!game.heroes.length) openRun('intro');                 // test runs go straight in
  else openTown();

  if (!testing || process.env.DIORAMA_UPDATE_URL) updater.check(false);      // look for a newer version every time the game starts
  if (testing) test();
}

async function test() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const settle = async () => {
    for (let i = 0; i < 160; i++) {
      const ready = await Promise.all(allWindows().map((w) => w.webContents.executeJavaScript('window.__frames || 0').catch(() => 0)));
      if (ready.length && ready.every((n) => n >= 5)) return;
      await sleep(250);
    }
  };
  await settle();
  for (const step of (arg('do') || '').split(';').filter(Boolean)) {
    const [what, a, b, c] = step.split(':');
    // pretend to be the player: type into the first run window, press Enter, or click in a window
    const target = a === 'town' ? townWin : [...runWins.values()][0];
    if (what === 'type') for (const ch of a) for (const type of ['keyDown', 'char', 'keyUp']) [...runWins.values()][0].webContents.sendInputEvent({ type, keyCode: ch });
    if (what === 'enter') for (const type of ['keyDown', 'keyUp']) [...runWins.values()][0].webContents.sendInputEvent({ type, keyCode: 'Enter' });
    if (what === 'click' && target) {
      const x = Number(b), y = Number(c);
      target.webContents.sendInputEvent({ type: 'mouseMove', x, y });
      target.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
      target.webContents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
    }
    if (what === 'hire') game.hire(Date.now());
    if (what === 'send') { const rec = game.send(Number(a), Number(b || 1), Date.now()); if (rec) openRun(rec.id); }
    if (what === 'sendw') { const rec = game.send(Number(a), Number(b || 1), Date.now(), false, (c || '').split(',').filter(Boolean).map(Number)); if (rec) openRun(rec.id); }      // sendw:<leader>:<level>:<companions>, in a window of its own
    if (what === 'go') game.send(Number(a), Number(b || 1), Date.now(), false, (c || '').split(',').filter(Boolean).map(Number));       // go:<leader>:<level>:<companions> sends without opening a window
    if (what === 'wait') await sleep(Number(a));
    changed(); await sleep(400); await settle();
  }
  // --js=a.js,b.js: run each file's script in the first window, waiting for the page to settle after each
  for (const f of (arg('js') || '').split(',').filter(Boolean)) { await (arg('js-win') === 'run' ? [...runWins.values()].find((w) => w !== runWins.get('title')) : allWindows()[0]).webContents.executeJavaScript(fs.readFileSync(path.resolve(f), 'utf8')).catch((e) => console.log('js step failed:', e.message)); await sleep(2500); await settle(); }
  // --fps: count the frames each window draws over five seconds, and say what its graphics card is
  if (flag('fps')) for (const w of allWindows()) {
    const before = await w.webContents.executeJavaScript('window.__frames || 0'); await sleep(5000);
    const after = await w.webContents.executeJavaScript('window.__frames || 0'), info = await w.webContents.executeJavaScript(`(() => { const c = document.createElement('canvas').getContext('webgl2'), e = c && c.getExtension('WEBGL_debug_renderer_info'); return [e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown', devicePixelRatio, innerWidth, innerHeight].join(' | '); })()`);
    console.log(`FPS ${((after - before) / 5).toFixed(1)}  ${w.getTitle()}  ${info}`);
  }
  // --profile=<file>: six seconds of each window under the sampling profiler; writes where the processor time went, by function
  if (arg('profile')) {
    const out = [];
    for (const w of allWindows()) {
      const d = w.webContents.debugger; try { d.attach('1.3'); } catch { continue; }
      await d.sendCommand('Profiler.enable'); await d.sendCommand('Profiler.setSamplingInterval', { interval: 250 }); await d.sendCommand('Profiler.start');
      const f0 = await w.webContents.executeJavaScript('window.__frames || 0'); await sleep(6000); const f1 = await w.webContents.executeJavaScript('window.__frames || 0');
      const { profile } = await d.sendCommand('Profiler.stop'); d.detach();
      const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n])); let all = 0, idle = 0;
      profile.samples.forEach((id, i) => { const n = byId.get(id), dt = profile.timeDeltas[i] || 0, f = n.callFrame, key = `${f.functionName || '(anonymous)'}  ${f.url.split('/').slice(-2).join('/')}:${f.lineNumber + 1}`; all += dt; if (f.functionName === '(idle)') idle += dt; self.set(key, (self.get(key) || 0) + dt); });
      const frames = Math.max(1, f1 - f0), busy = all - idle;
      out.push(`== ${w.webContents.getURL().split('/').pop().slice(0, 70)}   ${frames} frames in 6 s, ${(busy / 1000 / frames).toFixed(2)} ms of work a frame, ${Math.round(100 * busy / all)}% of the time busy`);
      for (const [k, v] of [...self].filter(([k]) => !k.startsWith('(idle)')).sort((a, b) => b[1] - a[1]).slice(0, 45)) out.push(`${(v / 1000 / frames).toFixed(3).padStart(8)} ms/frame ${String(Math.round(100 * v / busy)).padStart(3)}%  ${k}`);
    }
    fs.writeFileSync(path.resolve(arg('profile')), out.join('\n') + '\n');
  }
  if (arg('scroll')) for (const w of allWindows()) await w.webContents.executeJavaScript(`window.scrollTo(0, ${Number(arg('scroll'))})`);
  if (arg('record')) {
    const dir = path.resolve(arg('record')), which = arg('record-win') || 'town', secs = Number(arg('record-secs') || 10);
    const w = which === 'town' ? townWin : which === 'title' ? runWins.get('title') : [...runWins.entries()].find(([k]) => k !== 'title')?.[1];
    fs.mkdirSync(dir, { recursive: true }); for (const f of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, f));
    const times = []; let n = 0; const t0 = Date.now();
    w.webContents.beginFrameSubscription(false, (image) => { n++; times.push(Date.now() - t0); fs.writeFileSync(path.join(dir, `f${String(n).padStart(5, '0')}.jpg`), image.toJPEG(90)); });
    await sleep(secs * 1000); w.webContents.endFrameSubscription();
    fs.writeFileSync(path.join(dir, 'frames.txt'), times.join('\n'));
    console.log(`recorded ${n} frames in ${secs} s`); app.quit(); return;
  }
  await sleep(shotDelay);
  // --series=<n>: first a run of pictures of the first window, two seconds apart, to choose from
  for (let i = 0; i < Number(arg('series') || 0); i++) { fs.writeFileSync(path.resolve(`${shotsPrefix}-s${i}.png`), (await allWindows()[0].webContents.capturePage()).toPNG()); await sleep(2000); }
  for (const w of allWindows()) {
    const tag = w === townWin ? 'town' : 'run' + [...runWins].find(([, v]) => v === w)[0];
    const file = path.resolve(shotPath || `${shotsPrefix}-${tag}.png`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, (await w.webContents.capturePage()).toPNG());
  }
  app.quit();
}

app.whenReady().then(() => {
  protocol.handle('game', (request) => {
    const rel = decodeURIComponent(new URL(request.url).pathname);
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  boot();
});

app.on('before-quit', () => { if (!testing) writeSave(); });
app.on('window-all-closed', () => app.quit());
