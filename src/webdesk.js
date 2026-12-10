// The game kept in the browser itself, for when there is no desktop app behind the page: the
// preview, and later a phone. It offers the same calls as the desktop app (see preload.js).
// There is one window, so "watching" a run means going to its page, and progress is saved in
// the browser's own storage. Runs are worked out from the clock, so they carry on whichever
// page is open, and while none is.
import { Game, startOver, HIRE_COST, BEDS, summarise } from './game/state.js';

// ?slot=name keeps a separate game under that name, so tests never touch the real one
// Four saved games. The first is the key there has always been, so nobody loses theirs; BASE.slot says which is being played.
const SLOT = new URLSearchParams(location.search).get('slot'), BASE = 'diorama-game' + (SLOT ? '-' + SLOT : ''), SLOTS = 4;
const keyOf = (n) => BASE + (n > 1 ? '.s' + n : ''), NOW = Math.min(SLOTS, Math.max(1, Number(localStorage.getItem(BASE + '.slot')) || 1)), KEY = keyOf(NOW);
let made = null;

export function webDesk() {
  if (made) return made;
  // a dungeon shown in a frame inside the town page shares the town's copy of the game
  try { if (window.parent !== window && window.parent.__desk) return (made = window.parent.__desk); } catch { /* not ours to look at */ }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* start fresh */ }
  const game = new Game(saved, Date.now()), listeners = [];
  const missed = game.advance(Date.now());
  if (missed.length) game.away = [...game.away, ...summarise(missed)];
  let wiped = false;                       // set when the game is thrown away, so that nothing saves it back
  const save = () => { if (!wiped) localStorage.setItem(KEY, JSON.stringify(game)); };
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const snapshot = () => copy({
    now: Date.now(), gold: game.gold, gems: game.gems, fame: game.fame, materials: game.materials, heroes: game.heroes, runs: game.runs,
    clears: game.clears, pop: game.pop, villagers: game.villagers, defs: game.defs, decor: game.decor || {}, settings: game.settings, away: game.away, hire: { cost: HIRE_COST, beds: game.beds(), ...game.canHire() }, watching: [], offers: game.offers || [], built: game.built, score: game.score(), newFaces: game.newFaces || 0, ...game.shared(),
  });
  const tell = (s) => { for (let i = listeners.length - 1; i >= 0; i--) { try { listeners[i](s); } catch { listeners.splice(i, 1); } } };      // a frame that has closed drops out
  const changed = () => { save(); tell(snapshot()); };
  let viewer = null;                       // the town page can show a run itself, in a floating frame
  const show = (id) => { if (viewer) viewer(id); else go('dungeon.html?run=' + id); };
  const page = (name) => { location.href = new URL(name, import.meta.url).href.replace('/webdesk.js', '/'); };
  const go = (file) => { location.href = new URL('./' + file + (SLOT ? (file.includes('?') ? '&' : '?') + 'slot=' + SLOT : ''), location.href).href; };
  save();
  setInterval(() => { const done = game.advance(Date.now()); if (done.length) save(); tell(snapshot()); }, 500);
  window.addEventListener('pagehide', save);
  void page;

  made = {
    state: async () => snapshot(),
    run: async (id) => { const rec = game.run(id); return rec ? { rec: copy(rec), now: Date.now() } : null; },
    begin: async (name, voice) => {
      const hero = game.heroes[0] || game.addHero(String(name).slice(0, 12) || 'Wren', { voice });
      const rec = game.send(hero.id, 1, Date.now()) || game.run(hero.runId);
      changed(); return { rec: copy(rec), now: Date.now() };
    },
    send: async (heroId, levelId, watch, withIds) => {
      const rec = game.send(heroId, levelId, Date.now(), false, withIds || []);
      if (!rec) return null;
      changed();
      if (watch && watch !== 'here') show(rec.id);
      return { rec: copy(rec), now: Date.now() };
    },
    watch: async (id) => { if (game.run(id)) show(id); return true; },
    act: async (what, ...args) => { const ok = game.act(what, args, Date.now()); if (ok) changed(); return ok; },
    setViewer: (fn) => { viewer = fn; },
    nudge: async (id, step, kind) => { const ok = game.nudge(id, step, kind); if (ok) save(); return ok; },
    hire: async (offerId) => { const h = game.hire(Date.now(), offerId); if (h) changed(); return h ? copy(h) : null; },
    repeat: async (heroId, levelId) => { const h = game.hero(heroId); if (h) { h.repeat = levelId || null; changed(); } return true; },
    setting: async (key, value) => { game.settings[key] = value; changed(); return true; },
    awaySeen: async () => { game.away = []; changed(); return true; },
    town: async () => { go('town.html'); return true; },
    title: async () => { go('title.html'); return true; },
    newGame: async (n) => {
      n = Math.min(SLOTS, Math.max(1, Number(n) || NOW)); if (n === NOW) wiped = true; else save();      // the game being played is kept, unless it is its own slot that starts again
      localStorage.setItem(keyOf(n), JSON.stringify(startOver(game, Date.now()))); localStorage.setItem(BASE + '.slot', String(n)); wiped = true; go('dungeon.html?intro=1'); return true;
    },
    slots: async () => Array.from({ length: SLOTS }, (_, i) => {
      const n = i + 1; let d = null; try { d = n === NOW ? game : JSON.parse(localStorage.getItem(keyOf(n)) || 'null'); } catch { /* nothing there */ }
      const heroes = (d && d.heroes) || [];
      return { n, current: n === NOW, empty: !heroes.length, names: heroes.map((h) => h.name), level: Math.max(0, ...heroes.map((h) => h.level || 1)), gold: (d && d.gold) || 0, fame: (d && d.fame) || 0 };
    }),
    loadSlot: async (n) => {
      n = Number(n); if (n !== NOW) { if (!localStorage.getItem(keyOf(n))) return false; save(); wiped = true; localStorage.setItem(BASE + '.slot', String(n)); }
      go(n === NOW && !game.heroes.length ? 'dungeon.html?intro=1' : 'town.html'); return true;
    },
    quit: async () => false,            // a browser tab has no desktop to go back to
    music: async () => [],
    onChange: (fn) => { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },      // gives back the way to stop listening
    reset: () => { localStorage.removeItem(KEY); },
  };
  window.__desk = made;
  return made;
}
