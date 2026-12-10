'use strict';
// The one doorway between a game window and the desktop app, which keeps the game itself.
const { contextBridge, ipcRenderer } = require('electron');
const ask = (what) => (...args) => ipcRenderer.invoke(what, ...args);

contextBridge.exposeInMainWorld('desk', {
  state: ask('game:state'),            // everything a window needs to draw the game as it stands
  run: ask('game:run'),                // one run's record, by id
  begin: ask('game:begin'),            // (name, personality) the first adventurer, sent in
  send: ask('game:send'),              // (heroId, levelId, watch, [others who go along]) send someone out
  watch: ask('game:watch'),            // open the window for a run in progress
  nudge: ask('game:nudge'),            // (runId, step, kind) a nudge the player gave
  hire: ask('game:hire'),
  act: ask('game:act'),                // (what, heroId, ...) buy, carry, favour, plan, auto, treat: see Game.act
  repeat: ask('game:repeat'),          // (heroId, levelId or null) a standing order
  setting: ask('game:setting'),        // (key, value)
  awaySeen: ask('game:awaySeen'),
  town: ask('game:town'),              // open the town window; pass true to close this one
  title: ask('game:title'),            // back to the title page, closing this window
  newGame: ask('game:new'),            // (slot) begin again in that slot, or in the one being played
  slots: ask('game:slots'),            // the saved games: [{ n, current, empty, names, level, gold, fame }]
  loadSlot: ask('game:load'),          // (slot) take up the game saved there
  quit: ask('app:quit'),               // save and leave
  music: ask('music:list'),
  update: {                            // the Windows version updating itself: see updater.js
    state: ask('update:state'), check: ask('update:check'), restart: ask('update:restart'), page: ask('update:page'),
    onChange: (fn) => ipcRenderer.on('update:changed', (event, state) => fn(state)),
  },
  onChange: (fn) => { const heard = (event, state) => fn(state); ipcRenderer.on('game:changed', heard); return () => ipcRenderer.removeListener('game:changed', heard); },      // gives back the way to stop listening
});
