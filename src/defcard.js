// The "Defences" block on a dungeon's card: what has been put up to keep monsters out, what each does in plain
// words, and a button to buy the next. The rules are in game/defences.js. Clicks arrive as "defend:<what>:<dungeon>".
import { drawText, textWidth, wrapText } from './hud.js';
import { GATE, FORT, TRAP, WARN_HOURS, defOf, priceOf, wageOf, trapGold } from './game/defences.js';

const pct = (x) => `${Math.round(x * 100)}%`;
const INK = '#3d2c22', SOFT = '#7a5a3a', GOOD = '#3d7a3a';
const BUTTON = { fill: '#3d2c22', edge: '#8a744e', color: '#f6f0df' }, QUIET = { fill: '#cbbd98', edge: '#8a744e', color: '#3d2c22', flat: true }, DIM = { fill: '#cfc3a4', edge: '#b9ab88', color: '#978a6c', flat: true };

// What the block shows for dungeon id: a row for each, with its words, the label of its button (none once it is built),
// what pressing it does, and whether it can be pressed.
export function defenceRows(s, id, w) {
  const d = defOf(s, id), gold = s.gold || 0, rows = [];
  const row = (title, says, label, act, ok, quiet = false) => rows.push({ title, lines: wrapText(`${title}: ${says}`, w - 20 - textWidth(label || 'built') - 16), label, act, ok, quiet });
  row('Lookout tower', `shows how many are back, and warns ${WARN_HOURS} hours ahead.`, d.tower ? '' : `${priceOf('tower', id)} ●`, `defend:tower:${id}`, gold >= priceOf('tower', id));
  row('Gate', `monsters come back ${pct(1 - GATE)} slower.`, d.gate ? '' : `${priceOf('gate', id)} ●`, `defend:gate:${id}`, gold >= priceOf('gate', id));
  row('Fortifications', d.fort ? `${pct(1 - FORT)} slower in all.` : `${pct(1 - FORT)} slower in all. Needs the gate.`, d.fort ? '' : `${priceOf('fort', id)} ●`, `defend:fort:${id}`, d.gate && gold >= priceOf('fort', id));
  row(`Traps ${d.traps} of ${TRAP.max}`, `each catches 1 in ${Math.round(1 / TRAP.catches)} and pays ${trapGold(id)} gold.`, d.traps >= TRAP.max ? '' : `${priceOf('trap', id)} ●`, `defend:trap:${id}`, gold >= priceOf('trap', id));
  const wage = wageOf(id);
  row('Guards', d.guards ? `no monsters get in. ${wage} gold a day from the pot; they leave if it runs dry.` : d.left ? `left when the pot ran dry. Stop all monsters for ${wage} gold a day.` : `stop all monsters while paid ${wage} gold a day from the pot.`, d.guards ? 'Send away' : 'Hire 2 guards', `defend:${d.guards ? 'dismiss' : 'guards'}:${id}`, d.guards || gold >= wage, !!d.guards);
  return rows;
}
export const defenceHeight = (rows) => 14 + rows.reduce((n, r) => n + r.lines.length * 10 + 5, 0);

// Draw them from y downwards. hud is the TownHud (for its buttons).
export function drawDefences(hud, c, s, id, x, y, w, rows) {
  drawText(c, 'Defences', x + 10, y + 2, INK, 1, false); c.fillStyle = '#b9a67e'; c.fillRect(x + 10 + textWidth('Defences') + 5, y + 5, w - 30 - textWidth('Defences'), 1);
  let yy = y + 14;
  for (const r of rows) {
    const built = !r.label, first = r.lines[0], cut = r.title.length;
    drawText(c, first.slice(0, cut), x + 10, yy, built ? GOOD : INK, 1, false);
    drawText(c, first.slice(cut), x + 10 + textWidth(first.slice(0, cut)), yy, built ? GOOD : SOFT, 1, false);
    r.lines.slice(1).forEach((l, i) => drawText(c, l, x + 10, yy + 10 + i * 10, built ? GOOD : SOFT, 1, false));
    if (r.label) hud.button(r.act, r.label, x + w - 10 - textWidth(r.label) - 8, yy - 2, r.quiet ? QUIET : r.ok ? BUTTON : DIM);
    else hud.button('nothing', 'built', x + w - 10 - textWidth('built') - 8, yy - 2, { fill: '#3d7a3a', edge: '#b6f08a', color: '#f6fff0' });
    yy += r.lines.length * 10 + 5;
  }
}
