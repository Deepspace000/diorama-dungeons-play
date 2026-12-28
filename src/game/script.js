// The script: changes to what people say, made in the dialogue editor (dialogue-editor.html, built by
// tools/make-editor.mjs) and loaded on the title page under Settings. Every line has an address, such as
// voice/chatty/idle or quest/letters/ask. A script is { stamp, edits: [{ at, was, now }], adds: [{ at, text }] };
// now is null for a line taken out. Changes are made to the tables themselves, so whatever reads them needs
// to know nothing about this, and they are put back before another script is used.
import { BARKS, VOICE_LINES, KIN_LINES, WEAKNESS_LINES, setTalk } from '../sim/barks.js';
import { QUESTS, GIVERS } from './quests.js';
import { PITCHES } from './posters.js';
import { SHOPS } from './buildings.js';
import { WENT, STYLE, VOICE, KIN } from './conduct.js';
import { TAVERN_TALK, HOME_AGAIN, AT_PLACE, THANKS, SAYINGS, TALES } from './talk.js';
import { VISIT_TALK, VILLAGER_TALK, VISIT_VOICE } from './visittalk.js';
import OWN from './ownscript.js';

export const BOOKS = {
  barks: BARKS, voice: VOICE_LINES, kin: KIN_LINES, weak: WEAKNESS_LINES, town: { talk: TAVERN_TALK }, home: HOME_AGAIN, place: AT_PLACE, thanks: THANKS, say: SAYINGS,
  quest: QUESTS, giver: GIVERS, shop: SHOPS, poster: PITCHES, went: WENT, style: STYLE, manner: VOICE, folk: KIN, tale: TALES,
  visit: VISIT_TALK, visitvoice: VISIT_VOICE, dungeonfolk: VILLAGER_TALK,      // on a visit to a settled dungeon
};
// single pieces of text, which can be changed but not added to
const FIELDS = /^(say\/\w+|quest\/\w+\/(ask|thanks)|giver\/\w+\/none|shop\/\w+\/(hello|sold)|poster\/\w+\/[01]\/(head|body))$/;
export const longest = (at) => (at.startsWith('tale/') ? 170 : /^poster.*head$/.test(at) ? 24 : /^poster/.test(at) ? 150 : FIELDS.test(at) ? 320 : 100);
const own = (o, k) => o !== null && typeof o === 'object' && Object.hasOwn(o, k);
let undo = [], inUse = 0;

// Where a line lives: { from, key }, so that from[key] is the list or the text. make: a personality or a
// people may be given lines for a moment they had none for, as long as it is a moment the game has.
function find(at, make = false) {
  const keys = String(at).split('/'), [book, who, kind, about] = keys;
  if (make && (book === 'voice' || book === 'kin') && own(BOOKS[book], who) && own(BARKS, kind)) {
    const set = BOOKS[book][who], flat = Array.isArray(BARKS[kind]);
    if (!own(set, kind) && (flat ? keys.length === 3 : keys.length === 4 && own(BARKS[kind], about))) { set[kind] = flat ? [] : {}; undo.push(() => { delete set[kind]; }); }
    if (keys.length === 4 && own(set, kind) && !Array.isArray(set[kind]) && own(BARKS[kind], about) && !own(set[kind], about)) { const list = set[kind]; list[about] = []; undo.push(() => { delete list[about]; }); }
  }
  const key = keys.pop(); let from = BOOKS;
  for (const k of keys) { if (!own(from, k)) return null; from = from[k]; }
  if (from === BOOKS || !own(from, key)) return null;
  const v = from[key];
  return (Array.isArray(v) && v.every((t) => typeof t === 'string')) || (typeof v === 'string' && FIELDS.test(at)) ? { from, key } : null;
}

// Use a script or, with none, the one that comes with the game. It costs nothing to ask for the same one again.
export function useScript(script) {
  const s = script || OWN, stamp = (s && s.stamp) || 0;
  if (stamp === inUse) return;
  for (const back of undo.reverse()) back();
  undo = []; inUse = stamp;
  if (!s) return;
  const kept = new Set();
  const keep = ({ from, key }) => {
    const was = from[key];
    if (!Array.isArray(was)) { undo.push(() => { from[key] = was; }); return; }
    if (!kept.has(was)) { kept.add(was); const all = [...was]; undo.push(() => { was.splice(0, was.length, ...all); }); }
  };
  for (const a of s.adds || []) {                            // first, so that a list with everything of its own taken out still has these
    const p = find(a.at, true), v = p && p.from[p.key];
    if (Array.isArray(v) && !v.includes(a.text)) { keep(p); v.push(a.text); }
  }
  for (const e of s.edits || []) {
    const p = find(e.at), v = p && p.from[p.key];
    if (!p) continue;
    if (typeof v === 'string') { if (v === e.was && e.now) { keep(p); p.from[p.key] = e.now; } continue; }
    const i = v.indexOf(e.was);
    if (i < 0) continue;                                     // the game's own line has changed since: leave it
    if (e.now) { keep(p); v[i] = e.now; } else if (v.length > 1) { keep(p); v.splice(i, 1); }
  }
}

// Take a script out of a file: a saved copy of the editor, or the bare JSON. canDraw says which letters the
// game's lettering has. Returns { script, skipped }, or null if there is no script in it.
export function readScript(text, canDraw) {
  const hit = /<script[^>]*id="mine"[^>]*>([\s\S]*?)<\/script>/.exec(text);
  let raw;
  try { raw = JSON.parse(hit ? hit[1] : text); } catch { return null; }
  if (!raw || !Array.isArray(raw.edits) || !Array.isArray(raw.adds)) return null;
  let skipped = 0;
  const str = (v) => typeof v === 'string';
  const good = (at, t) => str(t) && t.trim() && t.length <= longest(at) && [...(at.startsWith('kin/') ? t.replaceAll('{me}', '') : at.startsWith('tale/') ? t.replaceAll('{name}', '') : t)].every(canDraw);
  const sift = (list, ok) => list.slice(0, 6000).filter((x) => { const yes = x && str(x.at) && /^[\w/]{3,60}$/.test(x.at) && ok(x); if (!yes) skipped++; return yes; });
  const edits = sift(raw.edits, (e) => str(e.was) && (e.now === null || good(e.at, e.now))).map(({ at, was, now }) => ({ at, was, now }));
  const adds = sift(raw.adds, (a) => !FIELDS.test(a.at) && good(a.at, a.text)).map((a) => ({ at: a.at, text: a.text }));
  return { script: { stamp: Date.now(), edits, adds }, skipped };
}

// Everything in the settings that bears on talking: the script, and how much is said.
export function useWords(settings) { const s = settings || {}; useScript(s.script); setTalk(s.talk); }
