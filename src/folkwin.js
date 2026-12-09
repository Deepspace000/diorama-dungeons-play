// The windows of the dungeon folk, drawn on the town's hud (src/townwin.js hands each its place):
//   hall      the Dungeon Hiring Hall: who is for hire today, and the people already hired (send them to a dungeon, let them go)
//   critters  the Creature Shop: animals to let loose in a settled dungeon, and to let go again
//   garden    one settled dungeon: the numbers, the people working there, the paint (a tab each)
// plus gardenLines, the few plain lines on the dungeon's own card. The rules are in src/game/folk.js.
// The window is small (the hud is only about 300 pixels high on a big screen), so long lists go over pages.
// Clicks come back as: fhire:<offer>  fgo:<person>  fpick:<person>  fsend:<person>:<dungeon or 0>  fshow:<tab>  fpage:<n>  fopen:<hall|critters>
// critter:<kind>:<dungeon>  release:<kind>:<dungeon>  cdungeon:<dungeon>  gardenof:<dungeon>  paint:<dungeon>:<part>:<hex or none>  ppick:<part>  phue:<n>  closeshop
import { drawText, textWidth, wrapText } from './hud.js';
import { DUNGEONS } from './levels.js';
import { popOf } from './game/state.js';
import { KINDS, HALL_SEATS, hirePrice, SPECIES, SHELF, MOST_EACH, MOST_ALL, PARTS, PART_ORDER, PALETTE, paintNow, nameOfColour, firstName, viewOf, boughtOf, boughtCount, canHire, painting, mixHex } from './game/folk.js';
import { personCanvas, animalCanvas } from './folkart.js';

const INK = '#3d2c22', SOFT = '#7a5a3a', FAINT = '#8a744e', GOOD = '#3d7a3a', BAD = '#a8322a';
const DARK = { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' }, QUIET = { fill: '#cbbd98', edge: '#8a744e', color: '#3d2c22', flat: true }, DIM = { fill: '#cfc3a4', edge: '#b9ab88', color: '#978a6c', flat: true }, LIT = { fill: '#3d7a3a', edge: '#b6f08a', color: '#f6fff0' };
const gp = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const settledIds = (s, now) => Object.keys(DUNGEONS).filter((id) => popOf(s, id, now).settled).map(Number);
const KIND_TINT = { dweller: '#3d7a3a', painter: '#a8325a', designer: '#2a6aa8' };
const short = (t, n) => { if (t.length <= n) return t; const cut = t.slice(0, Math.max(1, n - 3)), sp = cut.lastIndexOf(' '); return (sp > 8 ? cut.slice(0, sp) : cut) + '...'; };

// The panel, with its title, the purse, a row of tabs and a Done button along the foot. h is how tall the contents want it, at most the window.
function frame(hud, W, H, w, want, title, pot, tabs, tab) {
  const c = hud.ctx, h = Math.min(H - 30, want + 62), x = Math.round((W - w) / 2), y = Math.max(24, Math.round((H - h) / 2));
  hud.buttons = []; c.fillStyle = 'rgba(8,4,16,0.5)'; c.fillRect(0, 0, W, H); hud.panel(x, y, w, h, 'closeshop');
  drawText(c, title, x + 12, y + 8, INK, 2, false);
  const purse = `● ${gp(pot)}`; drawText(c, purse, x + w - 14 - textWidth(purse), y + 11, '#a8741a', 1, false);
  let bx = x + 12; for (const [id, label] of tabs) bx += hud.button(`fshow:${id}`, label, bx, y + 26, tab === id ? LIT : QUIET) + 4;
  hud.button('closeshop', 'Done', x + w - 14 - textWidth('Done') - 8, y + h - 19, DARK);
  return { c, x, y, h, top: y + 44, bottom: y + h - 24 };
}
// Pages of a list: how many fit between top and bottom, the page showing, and buttons to turn it.
function pager(hud, c, site, count, room, per, x, y) {
  const fit = Math.max(1, Math.floor(room / per)), pages = Math.max(1, Math.ceil(count / fit)), page = Math.min(site.page || 0, pages - 1);
  if (pages > 1) { let bx = x; bx += hud.button(`fpage:${Math.max(0, page - 1)}`, 'Back', bx, y, page ? QUIET : DIM) + 3; drawText(c, `${page + 1} of ${pages}`, bx + 3, y + 3, SOFT, 1, false); bx += textWidth(`${page + 1} of ${pages}`) + 9; hud.button(`fpage:${Math.min(pages - 1, page + 1)}`, 'More', bx, y, page < pages - 1 ? QUIET : DIM); }
  return { from: page * fit, to: page * fit + fit, fit };
}
function portrait(c, canvas, x, y, scale = 1) { if (!canvas) return; c.fillStyle = '#d6c8a6'; c.fillRect(x, y, 32 * scale, 32 * scale); c.imageSmoothingEnabled = false; c.drawImage(canvas, 0, 0, 32, 32, x, y, 32 * scale, 32 * scale); }
function swatch(hud, id, x, y, w, h, hex, edge) { const c = hud.ctx; c.fillStyle = edge || INK; c.fillRect(x, y, w, h); c.fillStyle = hex; c.fillRect(x + 1, y + 1, w - 2, h - 2); if (id) hud.buttons.push({ id, x, y, w, h }); }

// ── the Dungeon Hiring Hall ──
export function drawHall(hud, s, site, W, H, now, pot) {
  const f = s.folk, tab = site.tab === 'own' ? 'own' : 'hire', w = Math.min(540, W - 8), rowH = 33;
  const { c, x, y, h, top, bottom } = frame(hud, W, H, w, 6 * rowH + 14, 'Dungeon Hiring Hall', pot, [['hire', 'For hire'], ['own', `Your people (${f.hired.length})`]], tab);
  const pick = tab === 'own' && site.send ? f.hired.find((p) => p.id === site.send) : null;
  const note = tab === 'hire' ? `${f.hired.length} of ${HALL_SEATS} places taken. Each hire makes the next cost 12% more. New people tomorrow.` : 'Wages come out of the pot each day, only while they work in a settled dungeon.';
  drawText(c, short(note, Math.floor((w - 24) / 6)), x + 12, top - 2, SOFT, 1, false);
  let yy = top + 12;
  if (tab === 'hire') {
    const pg = pager(hud, c, site, f.offers.length, bottom - yy, rowH, x + 12, y + h - 19);
    for (const o of f.offers.slice(pg.from, pg.to)) {
      const cost = hirePrice(o.kind, f.hired.length), can = canHire({ ...s, folk: f }, o.id), K = KINDS[o.kind];
      portrait(c, personCanvas(o), x + 12, yy);
      drawText(c, o.name, x + 52, yy + 2, INK, 1, false); drawText(c, K.name, x + 52 + textWidth(o.name) + 8, yy + 2, KIND_TINT[o.kind], 1, false);
      drawText(c, `${gp(cost)} gold to hire, ${K.wage} gold a day.`, x + 52, yy + 13, SOFT, 1, false); drawText(c, short(K.job, Math.floor((w - 150) / 6)), x + 52, yy + 23, FAINT, 1, false);
      const label = `Hire ${gp(cost)} ●`; hud.button(`fhire:${o.id}`, label, x + w - 12 - textWidth(label) - 8, yy + 9, can.ok ? DARK : DIM); yy += rowH;
    }
    if (!f.offers.length) drawText(c, 'Everyone is hired for today. New people come tomorrow.', x + 12, yy + 8, SOFT, 1, false);
  } else if (pick) {
    const open = settledIds(s, now), K = KINDS[pick.kind];
    portrait(c, personCanvas(pick), x + 12, yy); drawText(c, pick.name, x + 52, yy + 2, INK, 1, false); drawText(c, K.name, x + 52 + textWidth(pick.name) + 8, yy + 2, KIND_TINT[pick.kind], 1, false);
    drawText(c, `Send ${firstName(pick)} to a settled dungeon. A dungeon takes ${K.cap} ${K.plural.toLowerCase()} at most.`, x + 52, yy + 14, SOFT, 1, false); hud.button(`fpick:${pick.id}`, 'Back', x + w - 12 - textWidth('Back') - 8, yy + 9, QUIET); yy += rowH + 4;
    const items = open.map((id) => [id, DUNGEONS[id].name, f.hired.filter((q) => q.at === id && q.kind === pick.kind).length >= K.cap ? ' (full)' : String(pick.at) === String(id) ? ' (here)' : '']); if (pick.at) items.push([0, 'Back to town', '']);
    const cw = Math.floor((w - 24) / 3), rows = Math.max(1, Math.floor((bottom - yy) / 15)), per = rows * 3, pg = pager(hud, c, site, items.length, per, 1, x + 12, y + h - 19);
    items.slice(pg.from, pg.from + per).forEach(([id, name, why], i) => hud.button(why ? 'nothing' : `fsend:${pick.id}:${id}`, short(name, 16) + why, x + 12 + (i % 3) * cw, yy + Math.floor(i / 3) * 15, why ? DIM : QUIET));
    if (!open.length) drawText(c, 'No dungeon is settled yet. Beat all its monsters first.', x + 12, yy + 2, BAD, 1, false);
  } else {
    if (!f.hired.length) drawText(c, 'Nobody yet. Hire people on the first tab.', x + 12, yy + 8, SOFT, 1, false);
    const pg = pager(hud, c, site, f.hired.length, bottom - yy, rowH, x + 12, y + h - 19);
    for (const p of f.hired.slice(pg.from, pg.to)) {
      const K = KINDS[p.kind], at = p.at && popOf(s, p.at, now).settled, where = p.at ? (at ? `Working in ${DUNGEONS[p.at].name}` : `Waiting in town: ${DUNGEONS[p.at].name} has monsters again`) : 'In town, not working';
      portrait(c, personCanvas(p), x + 12, yy);
      drawText(c, p.name, x + 52, yy + 2, INK, 1, false); drawText(c, K.name, x + 52 + textWidth(p.name) + 8, yy + 2, KIND_TINT[p.kind], 1, false);
      drawText(c, short(where, Math.floor((w - 200) / 6)), x + 52, yy + 13, at ? GOOD : SOFT, 1, false); drawText(c, `Wage ${K.wage} gold a day while working.`, x + 52, yy + 23, FAINT, 1, false);
      let rx = x + w - 12; const put = (id, label, style) => { rx -= textWidth(label) + 8; hud.button(id, label, rx, yy + 9, style); rx -= 3; };
      put(`fgo:${p.id}`, 'Let go', QUIET); put(`fpick:${p.id}`, p.at ? 'Move...' : 'Send...', DARK);
      yy += rowH;
    }
  }
  hud.buttons.push({ id: 'nothing', x, y, w, h });
}

// ── the Creature Shop ──
export function drawCritters(hud, s, site, W, H, now, pot) {
  const f = s.folk, open = settledIds(s, now), id = open.includes(site.dungeon) ? site.dungeon : open[0], w = Math.min(540, W - 8), cellH = 36;
  const { c, x, y, h, top, bottom } = frame(hud, W, H, w, 4 * cellH + 50, 'Creature Shop', pot, [], '');
  const mine = id ? boughtOf(f, id) : {}, total = id ? boughtCount(f, id) : 0, i0 = open.indexOf(id);
  if (!id) { for (const [i, l] of wrapText('No dungeon is settled yet. Animals can only be let loose in a dungeon that has no monsters left.', w - 24).entries()) drawText(c, l, x + 12, top + i * 10, BAD, 1, false); hud.buttons.push({ id: 'nothing', x, y, w, h }); return; }
  let yy = top - 14; drawText(c, 'Let loose in:', x + 12, yy + 3, INK, 1, false);
  let bx = x + 12 + textWidth('Let loose in:') + 8; bx += hud.button(`cdungeon:${open[(i0 + open.length - 1) % open.length]}`, '<', bx, yy, QUIET) + 3; bx += hud.button('nothing', short(DUNGEONS[id].name, 22), bx, yy, LIT) + 3; hud.button(`cdungeon:${open[(i0 + 1) % open.length]}`, '>', bx, yy, QUIET);
  drawText(c, `${total} of ${MOST_ALL} animals there`, x + w - 12 - textWidth(`${total} of ${MOST_ALL} animals there`), yy + 3, SOFT, 1, false);
  yy += 15; const note = wrapText('They eat some flowers, and their droppings feed the beds: a few help the garden, a crowd eats it bare. Bees and butterflies help flowers grow.', w - 24);
  note.forEach((l, i) => drawText(c, l, x + 12, yy + i * 10, SOFT, 1, false)); yy += note.length * 10 + 4;
  const cols = 2, colW = Math.floor((w - 24) / cols), perPage = Math.max(1, Math.floor((bottom - yy) / cellH)) * cols, pages = Math.ceil(SHELF.length / perPage), page = Math.min(site.page || 0, pages - 1);
  if (pages > 1) { let px = x + 12; px += hud.button(`fpage:${Math.max(0, page - 1)}`, 'Back', px, y + h - 19, page ? QUIET : DIM) + 3; const t = `${page + 1} of ${pages}`; drawText(c, t, px + 3, y + h - 16, SOFT, 1, false); px += textWidth(t) + 9; hud.button(`fpage:${Math.min(pages - 1, page + 1)}`, 'More', px, y + h - 19, page < pages - 1 ? QUIET : DIM); }
  SHELF.slice(page * perPage, page * perPage + perPage).forEach((k, i) => {
    const sp = SPECIES[k], cx = x + 12 + (i % cols) * colW, cy = yy + Math.floor(i / cols) * cellH, have = mine[k] || 0, can = s.gold >= sp.price && have < MOST_EACH && total < MOST_ALL;
    portrait(c, animalCanvas(k, 0), cx, cy); drawText(c, sp.name, cx + 38, cy + 1, INK, 1, false); drawText(c, have ? `${have} here` : '', cx + 38 + textWidth(sp.name) + 6, cy + 1, GOOD, 1, false);
    drawText(c, sp.pet ? 'Has a name' : sp.help >= 0.4 ? 'Helps flowers grow' : sp.eat >= 3 ? 'Eats a lot' : 'Eats a little', cx + 38, cy + 11, FAINT, 1, false);
    const label = `Buy ${gp(sp.price)} ●`; hud.button(`critter:${k}:${id}`, label, cx + 38, cy + 21, can ? DARK : DIM);
    if (have) hud.button(`release:${k}:${id}`, 'Let go', cx + 38 + textWidth(label) + 12, cy + 21, QUIET);
  });
  hud.buttons.push({ id: 'nothing', x, y, w, h });
}

// ── one settled dungeon: the numbers, the people, the paint ──
const HUES = Array.from({ length: 24 }, (_, i) => hsl(i * 15, 0.72, 0.5)), LIGHTS = [0.14, 0.24, 0.34, 0.44, 0.54, 0.64, 0.74, 0.86];
function hsl(h, s, l) { const a = s * Math.min(l, 1 - l), k = (n) => (n + h / 30) % 12, f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); }
export function drawGarden(hud, s, site, W, H, now, pot) {
  const id = site.dungeon, f = s.folk, v = viewOf(s, id, now), w = Math.min(560, W - 8), tab = ['numbers', 'people', 'paint'].includes(site.tab) ? site.tab : 'numbers';
  const { c, x, y, h, top, bottom } = frame(hud, W, H, w, tab === 'paint' ? 190 : 170, DUNGEONS[id].name, pot, [['numbers', 'The garden'], ['people', `People (${v.people.length})`], ['paint', 'Paint']], tab);
  let yy = top;
  if (!v.settled) { drawText(c, 'The monsters are back. Everyone waits in town until it is settled again.', x + 12, yy, BAD, 1, false); yy += 14; }
  if (tab === 'numbers') {
    const animals = Object.entries(v.creatures).map(([k, q]) => `${Math.round(q.wild + q.bought)} ${Math.round(q.wild + q.bought) === 1 ? SPECIES[k].name.toLowerCase() : SPECIES[k].plural}`);
    const text = [
      [`Working here: ${v.D} dwellers, ${v.S} designers, ${v.P} painters.`, INK],
      [`Beauty: ${Math.round(v.B)} of 100. ${v.S ? `Designers can take it up to ${Math.round(v.beautyCap)}.` : 'Designers raise it.'}`, INK],
      [`Open flowers and herbs: ${v.kinds.map((k) => k.name.toLowerCase()).join(', ')}.`, INK],
      [`Flowers now: ${Math.round(v.flowers)}, room for ${Math.round(v.K)}. Animals: ${animals.length ? animals.join(', ') : 'none yet'}.`, INK],
      [`Cut and sold each day: ${Math.round(v.harvest)} flowers, ${gp(v.gold)} gold. Wages: ${gp(v.wages)} gold a day. ${v.net >= 0 ? `Left over: ${gp(v.net)} a day.` : `Short by ${gp(-v.net)} a day.`}`, v.net >= 0 ? GOOD : BAD],
      ['How it works: animals eat flowers, but their droppings feed the beds. A few animals help the harvest, a crowd lowers it. Dwellers cut about 15% of the flowers each day.', SOFT],
    ];
    for (const [t, col] of text) for (const l of wrapText(t, w - 24)) { if (yy < bottom) drawText(c, l, x + 12, yy, col, 1, false); yy += 10; yy += 0; }
  } else if (tab === 'people') {
    if (!v.people.length) drawText(c, 'Nobody works here. Hire people at the Dungeon Hiring Hall and send them here.', x + 12, yy, SOFT, 1, false);
    const pg = pager(hud, c, site, v.people.length, bottom - yy, 35, x + 12, y + h - 19);
    for (const p of v.people.slice(pg.from, pg.to)) { portrait(c, personCanvas(p), x + 12, yy); drawText(c, p.name, x + 52, yy + 2, INK, 1, false); drawText(c, KINDS[p.kind].name, x + 52 + textWidth(p.name) + 8, yy + 2, KIND_TINT[p.kind], 1, false); drawText(c, `${KINDS[p.kind].wage} gold a day.`, x + 52, yy + 13, SOFT, 1, false); drawText(c, short(KINDS[p.kind].job, Math.floor((w - 150) / 6)), x + 52, yy + 23, FAINT, 1, false); hud.button(`fsend:${p.id}:0`, 'To town', x + w - 12 - textWidth('To town') - 8, yy + 9, QUIET); yy += 35; }
  } else {
    const picking = site.pick, busy = painting(f, id);
    drawText(c, !v.P ? 'Painters are needed. Hire one at the hall and send them here.' : busy ? 'The painters are at work. A part is finished before the next one starts.' : 'Pick a colour for each part. The painters spread it over a few days.', x + 12, yy, !v.P ? BAD : busy ? GOOD : SOFT, 1, false); yy += 16;
    for (const part of PART_ORDER) {
      const now2 = paintNow(f, id, part), e = (f.paint[id] || {})[part], cur = now2 ? mixHex('#807a70', now2.hex, now2.k) : '#807a70', to = e && e.to, ok = v.P > 0;
      drawText(c, PARTS[part], x + 12, yy + 3, INK, 1, false); swatch(hud, null, x + 12 + 46, yy - 1, 14, 12, cur); drawText(c, e && e.p < 1 ? `${Math.round(e.p * 100)}%` : now2 ? short(nameOfColour(cur), 7) : 'stone', x + 12 + 64, yy + 3, SOFT, 1, false);
      let px = x + 12 + 112; PALETTE.forEach(([, hex]) => { swatch(hud, ok ? `paint:${id}:${part}:${hex}` : 'nothing', px, yy - 1, 14, 12, hex, to && to === hex ? '#fff2a8' : INK); px += 16; });
      px += 4; px += hud.button(ok ? `ppick:${part}` : 'nothing', 'More', px, yy - 2, ok ? (picking === part ? LIT : QUIET) : DIM) + 3; hud.button(ok ? `paint:${id}:${part}:none` : 'nothing', 'Stone', px, yy - 2, ok ? QUIET : DIM);
      yy += 17;
      if (picking === part && ok) { const cw = Math.floor((w - 24) / 24); HUES.forEach((hex, i) => swatch(hud, `phue:${i}`, x + 12 + i * cw, yy, cw - 1, 11, hex, site.hue === i ? '#fff2a8' : INK)); yy += 14; LIGHTS.forEach((l, i) => { const hex = hsl((site.hue || 0) * 15, i === 0 ? 0.3 : 0.72, l); swatch(hud, `paint:${id}:${part}:${hex}`, x + 12 + i * 26, yy, 24, 11, hex, INK); }); drawText(c, 'Pick a colour, then a shade.', x + 12 + 8 * 26 + 6, yy + 2, SOFT, 1, false); yy += 15; }
    }
  }
  hud.buttons.push({ id: 'nothing', x, y, w, h });
}

// The few lines for a settled dungeon's card: the numbers, plainly.
export function gardenLines(s, id, now) {
  const v = viewOf(s, id, now); if (!v.settled) return [];
  const animals = Math.round(v.animals);
  if (!v.people.length && !animals && !v.started) return ['Nobody works in the garden yet. Hire people at the Dungeon Hiring Hall.'];
  return [`Garden: ${Math.round(v.flowers)} flowers, ${animals} animals, ${v.net >= 0 ? 'plus' : 'minus'} ${gp(Math.abs(v.net))} gold a day. Open the Garden for more.`];
}
