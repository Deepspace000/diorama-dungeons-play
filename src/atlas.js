// A reference page, not part of the game: draws every dungeon's floors and lists every creature,
// straight from the same data the game uses.
import { AREAS, DUNGEONS, getLevel } from './levels.js';
import { MOBS } from './sim/run.js';

const ASSETS = new URL('../assets/', import.meta.url).href;
const out = document.getElementById('out'), el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const CREATURES = {
  slime: ['Slime', 'Hops at you. Splits into two slimelets when killed.'],
  slimelet: ['Slimelet', 'Half a slime: small, quick, one hit.'],
  bat: ['Bat', 'Hangs from the roof, then swoops at the head.'],
  spider: ['Cave spider', 'Drops on a thread and webs the adventurer, slowing every swing.'],
  beetle: ['Beetle', 'Lowers its head and charges, then stands dazed. Its shell turns a blade.'],
  sporeling: ['Sporeling', 'Shuffles close and breathes out a cloud of spores that hurts to stand in. Puffs once more when it dies.'],
  boss: ['Old Shardback', 'Boss of Glowcap Hollow. Leaps and slams the ground; sheds two slimelets at half health.'],
  bossBeetle: ['Old Ironshell', 'Boss of Mossback Burrow. A heavier charge, and a shell that shrugs off blades.'],
  bossBat: ['The Dusk Mother', 'Boss of Dusk Depths. Swoops hard; calls two bats at half health.'],
  bossSpider: ['The Broodweaver', "Boss of Spinner's Deep. Keeps spinning fresh web; calls two spiders at half health."],
  bossSpore: ['The Bloom', 'Boss of Sporefall. Wide spore clouds; calls two sporelings at half health.'],
  wasp: ['Wasp', 'Hovers out of reach, then darts in to sting.'],
  frog: ['Frog', 'Leaps about, and pulls the adventurer in with its tongue from a distance.'],
  crab: ['Crab', 'Pinches, then shuts itself in its shell. Blows do nothing until it opens.'],
  mimic: ['Mimic', 'Looks just like a small chest until somebody comes near. Then it bites.'],
  salamander: ['Salamander', 'Spits fire from across the room.'],
  wisp: ['Wisp', 'Fades out, when nothing can hit it, then comes back bright and strikes.'],
  golem: ['Golem', 'Stands still as a statue, then walks up and pounds the floor. Slow but strong.'],
  bossWasp: ['The Rose Queen', 'Boss of Rosestone Cellars. Stings hard; calls wasps at half health.'],
  bossFrog: ['Old Gulper', 'Boss of Peachstone Steps. A long tongue and a heavy leap; calls frogs at half health.'],
  bossCrab: ['The Cistern King', 'Boss of Turquoise Cistern. Shuts its shell between pinches; calls crabs at half health.'],
  bossSalamander: ['The Kilnmother', 'Boss of Orange Kilns. Spits fire; calls salamanders at half health.'],
  bossWisp: ['The Pale Lamp', 'Boss of Lilac Vaults. Can only be hit while it is bright; calls wisps at half health.'],
  bossTile: ['The Tile Wyrm', 'Boss of The Mosaic Grottoes. A lizard of glazed tile; spits sparks and calls salamanders at half health.'],
  bossGargoyle: ['The Obsidian Gargoyle', 'Boss of The Obsidian Spire. A crowned figure of black glass; pounds the floor with both fists.'],
  bossGolem: ['The Keep Warden', 'Boss of Citrine Keep. Pounds the floor with both fists.'],
  bossMinotaur: ['The Brazen Minotaur', 'Boss of the Verdigris Labyrinth. A bull of green copper that walks the maze; pounds the floor and hurls rubble.'],
  bossGarnet: ['The Garnet King', 'Boss of the Garnet Citadel. A crowned giant in red armour; slams the floor with both fists.'],
  wolf: ['Wolf', 'Lowers its head, then runs straight at the adventurer.'],
  owl: ['Owl', 'Sleeps on a high branch until somebody walks under it. Then it swoops.'],
  toadstool: ['Toadstool', 'Walks up slowly and puffs out a cloud of spores.'],
  mossback: ['Mossback', 'A boulder covered in moss. It stands still, then walks up and pounds the ground.'],
  scorpion: ['Scorpion', 'Raises its sting, then runs straight at the adventurer.'],
  vulture: ['Vulture', 'Sleeps on a dead tree. It wakes when the adventurer comes near and flies at them.'],
  cobra: ['Cobra', 'Stays where it is and spits venom when the adventurer is close.'],
  clayman: ['Clay guardian', 'A statue of baked clay. It stands still, then walks up and pounds the ground.'],
  bossScorpion: ['The Scorpion Queen', 'Boss of the Wave Rock Desert. Charges with her claws open; calls two scorpions at half health.'],
  puffling: ['Cloud sprite', 'A small cloud on two feet. It turns dark, then runs straight at the adventurer.'],
  skyray: ['Sky ray', 'Drifts asleep in the air. It wakes when the adventurer comes near and glides at them.'],
  spark: ['Spark', 'A ball of lightning. It fades out, when nothing can hit it, then comes back bright and strikes.'],
  hailman: ['Hail giant', 'A giant of ice. It stands still, then walks up and pounds the ground.'],
  swift: ['Storm swift', 'A small fast bird. It flies at the adventurer and pecks.'],
  bossRoc: ['The Thunder Roc', 'Boss of the Cloud Fields. A huge bird that swoops hard; calls two sparks at half health.'],
  moonmite: ['Moon mite', 'A beetle of rock with crystals on its back. It raises its jaws, then runs straight at the adventurer.'],
  starjelly: ['Star jelly', 'Floats in the dark and stings with its arms.'],
  voideye: ['Void eye', 'Closes and fades out, when nothing can hit it, then opens bright and strikes.'],
  starmoth: ['Star moth', 'Hangs asleep in the air with its wings shut. It wakes when the adventurer comes near and flies at them.'],
  drone: ['Drone', 'A guard of the star ship, made of steel. It stands still, then walks up and pounds the floor.'],
  bossWarden: ['The Warden of the Ship', 'Boss of the Star Reaches. A giant of steel with a sword; slams the floor with both fists.'],
  bossStag: ['The Stag of the Old Wood', 'Boss of the Tangled Wood. Charges with its antlers down; calls two wolves at half health.'],
};
const MARK = {        // colours on the maps
  rock: '#1d1833', air: '#5d568a', step: '#8f88b8', ladder: '#c79a5a', crack: '#ff8a3a',
  start: '#ffffff', creature: '#ff5a6e', boss: '#ff3ad0', chest: '#ffcb52', treasure: '#fff2a8', gather: '#2dffc8', fountain: '#49c8ff', rest: '#ff9a40', cocoon: '#e8e2f6', exit: '#9a5cff', secret: '#ffb060', web: '#b9b1c8',
  platform: '#e0a878', water: '#3f8fd0', spikes: '#c8d0dc', flame: '#ff6a2a', blade: '#8fe0ff', rock2: '#a08870', dart: '#b0e04a', embers: '#e0452a',
};
const SHAPE = { zigzag: 'halls joined by ladders', stair: 'long stairs and drops', shaft: 'a shaft with ledges', ring: 'a loop round a middle room', rooms: 'rooms, gaps and platforms' };
const KEY = [['air', 'open cave'], ['step', 'half step (stairs)'], ['ladder', 'ladder'], ['creature', 'creature'], ['boss', 'boss'], ['gather', 'something to gather'], ['chest', 'small chest'], ['treasure', 'the treasure'],
  ['fountain', 'spring (full heal)'], ['rest', 'campfire (rest)'], ['cocoon', 'trapped moth'], ['web', 'curtain of web'], ['crack', 'cracked wall'], ['secret', 'secret chest'], ['exit', 'way down'], ['start', 'way in'],
  ['platform', 'platform'], ['spikes', 'spikes'], ['flame', 'flame jet'], ['blade', 'swinging blade'], ['rock2', 'falling rock'], ['dart', 'dart plate'], ['embers', 'pit or fall of embers'], ['water', 'water']];

function drawFloor(f, cell = 7) {
  const g = f.grid, c = el('canvas'); c.width = g.w * cell; c.height = g.h * cell;
  const x = c.getContext('2d'), put = (cx, cy, color, size = cell, shape) => {
    const px = cx * cell + (cell - size) / 2, py = (g.h - cy) * cell - cell + (cell - size) / 2;
    x.fillStyle = color;
    if (shape === 'dot') { x.beginPath(); x.arc(px + size / 2, py + size / 2, size / 2, 0, Math.PI * 2); x.fill(); } else x.fillRect(Math.round(px), Math.round(py), size, size);
  };
  x.fillStyle = MARK.rock; x.fillRect(0, 0, c.width, c.height);
  for (let yy = 0; yy < g.h; yy++) for (let xx = 0; xx < g.w; xx++) {
    const ch = g.get(xx, yy);
    if (ch === '.') put(xx, yy, MARK.air);
    else if (ch === '=') { put(xx, yy, MARK.air); x.fillStyle = MARK.step; x.fillRect(xx * cell, (g.h - yy) * cell - cell / 2, cell, cell / 2); }
    else if (ch === 'H') { put(xx, yy, MARK.air); put(xx, yy, MARK.ladder, 3); }
    else if (ch === '-') { put(xx, yy, MARK.air); x.fillStyle = MARK.platform; x.fillRect(xx * cell, (g.h - yy) * cell - cell, cell, 3); }
    else if (ch === '%') put(xx, yy, MARK.crack);
  }
  for (const t of f.traps || []) { x.fillStyle = MARK[t.kind === 'rock' ? 'rock2' : t.kind]; x.fillRect(t.x0 * cell, (g.h - t.y) * cell - 3, (t.x1 - t.x0 + 1) * cell, 3); }
  put(f.start.x, f.start.y, MARK.start, 5, 'dot');
  for (const s of f.stops) if (s.type !== 'prowl') put(s.x - 0.5, Math.floor(s.type === 'exit' ? 0 : s.y), MARK[s.type] || '#fff', s.type === 'treasure' ? cell + 2 : 5, s.type === 'gather' ? 'dot' : undefined);
  for (const s of f.secrets || (f.secret ? [f.secret] : [])) put(s.chest.x - 0.5, s.chest.y, MARK.secret, 5);
  for (const m of f.mobs) { const boss = MOBS[m.kind].rank === 'boss'; put(m.x - 0.5, Math.floor(m.y), boss ? MARK.boss : MARK.creature, boss ? cell + 4 : 5, 'dot'); }
  return c;
}

// ── dungeons ──
out.append(el('h2', '', 'Dungeons'));
const key = el('div', 'key'); for (const [k, label] of KEY) key.append(el('span', '', `<i style="background:${MARK[k]}"></i>${label}`)); out.append(key);
let shown = 0;
for (const d of Object.values(DUNGEONS)) {
  const L = getLevel(d.id), counts = {};
  let stops = 0, secrets = 0;
  for (const f of L.floors) { for (const m of f.mobs) counts[m.kind] = (counts[m.kind] || 0) + 1; stops += f.stops.filter((s) => s.type === 'gather' || s.type === 'chest').length; secrets += f.secrets ? f.secrets.length : f.secret ? 1 : 0; }
  if ((d.area || 1) !== shown) { shown = d.area || 1; out.append(el('h2', '', AREAS[shown])); }
  out.append(el('h2', '', `${d.id}. ${d.name}`));
  const who = Object.entries(counts).map(([k, n]) => (MOBS[k].rank === 'boss' ? `the boss, ${CREATURES[k][0]}` : `${n} ${CREATURES[k][0].toLowerCase()}${n > 1 ? 's' : ''}`)).join(', ');
  const shapes = [...new Set(L.floors.map((f) => SHAPE[f.shape] || 'laid out by hand'))].join(', ');
  out.append(el('p', '', `Level ${d.level} &middot; <b>rated power ${d.power[0]} to ${d.power[1]}</b> &middot; ${L.floors.length} floor${L.floors.length > 1 ? 's' : ''} &middot; about ${clock(d.par)} &middot; ${stops} things to gather or open &middot; ${secrets} secret room${secrets === 1 ? '' : 's'}<br>Shape: ${shapes}. Creatures here have ${d.tough} times their usual health and attack.<br>${who}.<br><em>${d.blurb}</em>`));
  const row = el('div', 'floors');
  L.floors.forEach((f, i) => { const box = el('div', 'floor'); box.append(el('h3', '', L.floors.length > 1 ? `Floor ${i + 1}` + (i === L.floors.length - 1 ? ' (boss)' : '') : 'Single floor')); box.append(drawFloor(f)); row.append(box); });
  out.append(row);
}

// ── creatures ──
out.append(el('h2', '', 'Creatures'));
out.append(el('p', '', 'Health and attack are the plain figures; each dungeon multiplies them (see above). A weakness means half again as much damage from that kind of blow; a resistance means half. A sword slashes, a club bashes, a spear stabs. An adventurer only uses this once they know the creature: three beaten, or one meeting with a boss.'));
const table = el('table');
table.append(el('tr', '', '<th></th><th>Name</th><th>Health</th><th>Attack</th><th>Blows</th><th>Gives</th><th>What it does</th><th>Found in</th>'));
for (const [kind, d] of Object.entries(MOBS)) {
  const meta = await (await fetch(`${ASSETS}sprites/${kind}.json`)).json(), fine = 16 / (meta.pxPerUnit || 16), scale = (meta.frameW * fine > 40 ? 2 : 3) * fine;      // the creatures are drawn twice as fine as the rest
  const pic = el('div', 'pic'), cv = el('canvas'); cv.width = meta.frameW; cv.height = meta.frameH; cv.style.width = meta.frameW * scale + 'px'; cv.style.height = meta.frameH * scale + 'px';
  const img = new Image(); img.src = `${ASSETS}sprites/${kind}.png`; await img.decode(); cv.getContext('2d').drawImage(img, -(kind === 'bat' ? meta.frameW : 0), 0); pic.append(cv);       // bats are shown flying, not folded up
  const where = Object.values(DUNGEONS).filter((dd) => getLevel(dd.id).floors.some((f) => f.mobs.some((m) => m.kind === kind) || (kind === 'slimelet' && f.mobs.some((m) => m.kind === 'slime' || m.kind === 'boss')))).map((dd) => dd.name).join(', ');
  const tr = el('tr');
  const cell = el('td'); cell.append(pic); tr.append(cell);
  tr.append(el('td', '', `<b>${CREATURES[kind][0]}</b>` + (d.rank === 'boss' ? '<br><span class="tag boss">boss</span>' : '')));
  tr.append(el('td', 'n', d.hp)); tr.append(el('td', 'n', d.atk));
  tr.append(el('td', '', `<span class="tag weak">weak to ${d.weak}</span>` + (d.resist ? `<span class="tag resist">resists ${d.resist}</span>` : '')));
  tr.append(el('td', 'meta', `${d.xp} xp, ${d.gold} gold`)); tr.append(el('td', '', CREATURES[kind][1])); tr.append(el('td', 'meta', where));
  table.append(tr);
}
out.append(table);
window.__frames = 99;
