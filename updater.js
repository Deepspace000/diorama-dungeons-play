'use strict';
// Looks for a newer version of the game, and downloads it, for the Windows version.
// The newest game files are on the public play copy. win.json there lists each one with its size and
// sha256 (tools/make-site.js writes it). Files that have not changed are copied from the copy that is
// running; the rest are downloaded and checked. Only when the new copy is complete does now.json name
// it, and boot.js starts it the next time. If anything goes wrong, the game stays as it was.
const { net, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const URL_BASE = (process.env.DIORAMA_UPDATE_URL || 'https://deepspace000.github.io/diorama-dungeons-play/').replace(/\/?$/, '/');
const PAGE = 'https://bickering-goat.itch.io/diorama-dungeons';
const boot = global.dioramaBoot || { on: false }, ROOT = __dirname, version = require('./package.json').version;
const sha = (data) => crypto.createHash('sha256').update(data).digest('hex');
const safe = (rel) => /^[\w@.\- ]+(\/[\w@.\- ]+)*$/.test(rel) && !rel.split('/').some((part) => /^\.+$/.test(part));

// phase: idle, checking, newest, loading, ready, failed, big (needs a fresh download), off (the project folder)
let tell = () => {}, busy = false;
const state = { version, phase: 'idle', asked: false, to: null, got: 0, size: 0 };
const set = (more) => { Object.assign(state, more); tell({ ...state }); };

// Fetches a whole file, reporting each piece as it comes. Gives up after 20 seconds of silence.
async function get(url, piece = () => {}) {
  const stop = new AbortController(); let timer;
  const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), 20000); };
  alive();
  try {
    const res = await net.fetch(url, { cache: 'no-store', signal: stop.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const parts = [], reader = res.body.getReader();
    for (;;) { const { done, value } = await reader.read(); if (done) break; alive(); parts.push(Buffer.from(value)); piece(value.length); }
    return Buffer.concat(parts);
  } finally { clearTimeout(timer); }
}

async function download(list) {
  const folder = 'app-' + list.version, tmp = path.join(boot.DIR, 'part-' + list.version), want = [];
  fs.rmSync(tmp, { recursive: true, force: true });
  const put = (rel, data) => { const file = path.join(tmp, rel); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data); };
  for (const [rel, [hash, size]] of Object.entries(list.files)) {
    if (!safe(rel)) throw new Error('odd file name in the list: ' + rel);
    let have = null; try { have = fs.readFileSync(path.join(ROOT, rel)); } catch { /* a new file */ }
    if (have && sha(have) === hash) put(rel, have); else want.push([rel, hash, size]);
  }
  set({ phase: 'loading', to: list.version, got: 0, size: want.reduce((n, f) => n + f[2], 0) });
  const worker = async () => {
    for (let next = want.shift(); next; next = want.shift()) {
      const [rel, hash] = next;
      for (let tries = 1; ; tries++) {
        let got = 0;
        try {
          const data = await get(`${URL_BASE}${rel.split('/').map(encodeURIComponent).join('/')}?v=${hash.slice(0, 12)}`, (n) => { got += n; set({ got: state.got + n }); });
          if (sha(data) !== hash) throw new Error('does not match the list');
          put(rel, data); break;
        } catch (e) { set({ got: state.got - got }); if (tries >= 3) throw new Error(rel + ': ' + e.message); }
      }
    }
  };
  const all = await Promise.allSettled([1, 2, 3, 4].map(worker)), wrong = all.find((r) => r.status === 'rejected');
  if (wrong) { fs.rmSync(tmp, { recursive: true, force: true }); throw wrong.reason; }
  fs.rmSync(path.join(boot.DIR, folder), { recursive: true, force: true });
  fs.renameSync(tmp, path.join(boot.DIR, folder));
  boot.write({ version: list.version, folder, good: false, tries: 0 });
}

// asked: the player pressed the button, so they are told the answer whatever it is
async function check(asked) {
  if (!boot.on) { if (asked) set({ phase: 'off', asked }); return; }
  if (asked && !state.asked) set({ asked });
  if (busy || state.phase === 'ready') return;
  busy = true; set({ phase: 'checking', asked: !!asked, to: null });
  try {
    const list = JSON.parse(await get(URL_BASE + 'win.json?t=' + Date.now()));
    if (!list.version || !list.files) throw new Error('the list is not valid');
    if (!boot.newer(list.version, version) || (!asked && boot.read().bad === list.version)) set({ phase: 'newest' });
    else if (list.shell !== boot.shell) set({ phase: 'big', to: list.version });
    else { await download(list); set({ phase: 'ready' }); }
  } catch (e) { console.log('update: ' + e.message); set({ phase: 'failed' }); }
  busy = false;
}

// the title page is up, so this copy of the game works
function good() { if (!boot.on) return; const note = boot.read(); if (note.version === version && !note.good) boot.write({ version, folder: note.folder, good: true }); }

module.exports = { check, good, state: () => ({ ...state }), listen: (fn) => { tell = fn; }, page: () => shell.openExternal(PAGE) };
