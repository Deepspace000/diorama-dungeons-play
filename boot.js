'use strict';
// What the Windows version starts with. It picks which copy of the game to run: the one it was
// installed with, or a newer one that updater.js has downloaded, and then hands over to its main.js.
// This file and Electron itself are the only parts an update cannot replace.
const { app } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const DIR = path.join(os.homedir(), '.diorama-dungeons', 'update'), NOTE = path.join(DIR, 'now.json');
const own = require('./package.json');
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const read = () => { try { return JSON.parse(fs.readFileSync(NOTE, 'utf8')); } catch { return {}; } };
const write = (note) => { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(NOTE + '.tmp', JSON.stringify(note)); fs.renameSync(NOTE + '.tmp', NOTE); };
// now.json: { version, folder, good, tries } for the copy in use, and { bad } for a version that would not start

function pick() {
  let note = read();
  const folder = note.folder && path.join(DIR, path.basename(note.folder));
  if (folder && (!newer(note.version, own.version) || !fs.existsSync(path.join(folder, 'main.js')))) { note = { bad: note.bad }; write(note); }      // the installed copy has caught up
  else if (folder && !note.good && note.tries >= 2) { note = { bad: note.version }; write(note); }      // it never reached the title page: go back to the installed copy
  for (const name of fs.existsSync(DIR) ? fs.readdirSync(DIR) : []) if (name !== 'now.json' && name !== note.folder) fs.rmSync(path.join(DIR, name), { recursive: true, force: true });
  if (!note.folder) return __dirname;
  if (!note.good) write({ ...note, tries: (note.tries || 0) + 1 });
  return folder;
}

// The game in the project folder is never replaced by a download. DIORAMA_UPDATE_URL is for testing the updater.
const on = app.isPackaged || !!process.env.DIORAMA_UPDATE_URL;
let root = __dirname;
if (on) try { root = pick(); } catch (e) { console.log('update: ' + e.message); }
global.dioramaBoot = { on, DIR, shell: own.shell, newer, read, write };
try { require(path.join(root, 'main.js')); } catch (e) {
  if (root === __dirname) throw e;
  console.log('update: the new version would not start: ' + e.message);
  write({ bad: read().version }); app.relaunch(); app.exit();
}
