// Keeping monsters out of a settled dungeon. Each dungeon can be given a gate, fortifications, a lookout
// tower, traps and guards. All of it is worked out from the clock, like the creep itself (popOf in state.js):
// nothing here ticks. A dungeon's entry in game.defs is only what has been bought:
//   { gate: 1, fort: 1, tower: 1, traps: 0 to 3, guards: { since } or null, left: when the guards last quit, owe, coin }
// The creep-back rate is multiplied by a factor; guards stop it altogether while they are paid.
// Whenever something changes (a purchase, a day's wage, a trap's catch) the dungeon's population is stored afresh
// as a new { n, at } (see Game.mind), so the filling-up stays a straight line between changes.
import { DUNGEONS } from '../levels.js';

export const HOUR = 3600e3, DAY = 24 * HOUR;
export const WARN_HOURS = 3;               // the lookout tower speaks up when a dungeon will be overrun within this long
export const GATE = 0.6;                   // monsters get in at this share of the pace with a gate...
export const FORT = 0.35;                  // ...and at this share with fortifications as well (they need the gate)
export const TRAP = { max: 3, catches: 0.1 };      // each trap catches this share of those getting in
// What each costs for the first dungeon. The dearer ones cost more: price = base x scale (1 for the first dungeon, 5 for the last).
export const DEF = {
  tower: { name: 'Lookout tower', base: 500, does: 'Shows how many monsters are coming back, and warns you when the dungeon will be overrun within 3 hours.' },
  gate:  { name: 'Gate', base: 700, does: 'Monsters get back in at 60% of the pace.' },
  fort:  { name: 'Fortifications', base: 1600, does: 'Walls and stakes: monsters get back in at 35% of the pace. Needs the gate.' },
  trap:  { name: 'Trap', base: 350, does: 'Catches one in ten of the monsters getting in, and sells them for a little gold. Up to 3.' },
  guards: { name: 'Guards', base: 0, wage: 100, does: 'Two guards. While they are paid, no monsters get back in at all.' },
};
export const scaleOf = (id) => 1 + 0.4 * Math.max(0, Object.keys(DUNGEONS).indexOf(String(id)));
export const priceOf = (kind, id) => Math.round(DEF[kind].base * scaleOf(id) / 10) * 10;
export const wageOf = (id) => Math.round(DEF.guards.wage * scaleOf(id));            // gold a day for the pair
export const trapGold = (id) => Math.round(2 * scaleOf(id));                                    // gold for each monster caught

export const defOf = (game, id) => {
  const d = (game.defs || {})[id] || {};
  return { gate: !!d.gate, fort: !!d.gate && !!d.fort, tower: !!d.tower, traps: Math.min(TRAP.max, d.traps || 0), guards: d.guards || null, left: d.left || 0 };
};
export const anyDefence = (d) => d.gate || d.tower || d.traps > 0 || !!d.guards;
export const factorOf = (d) => (d.fort ? FORT : d.gate ? GATE : 1);
export const catchOf = (d) => d.traps * TRAP.catches;

// What happens in a dungeon between a stored base p = { n, at } and a later moment. Nothing is changed.
// Returns the number of monsters then, the gold the traps made and the guards cost over the stretch, and when (if) the guards had to go.
export function span(game, id, p, to, max, hours) {
  const d = defOf(game, id), dt = Math.max(0, to - p.at), rate = max / (hours * HOUR) * factorOf(d), catches = catchOf(d);
  let guarded = 0, quit = null, wage = 0;
  if (d.guards && dt > 0) {
    const perMs = wageOf(id) / DAY, afford = perMs > 0 ? Math.max(0, (game.gold || 0) + 0.999) / perMs : Infinity;      // as long as the pot stretches
    guarded = Math.min(dt, afford); wage = perMs * guarded; if (guarded < dt) quit = p.at + guarded;
  }
  let come = rate * (dt - guarded), n = p.n, caught = 0;
  const room = Math.max(0, max - n);
  if (come * (1 - catches) > room) come = catches < 1 ? room / (1 - catches) : 0;      // it fills up and no more can get in
  n = Math.min(max, n + come * (1 - catches)); caught = come * catches;
  return { n, caught, gold: caught * trapGold(id), wage, quit, guarded: !!d.guards && !quit };
}
// Hours until it is overrun (a quarter back), or Infinity if it never will be, as things stand now.
export function overrunIn(game, id, n, max, hours, overrunAt) {
  const d = defOf(game, id); if (d.guards) return Infinity;
  const perHour = max / hours * factorOf(d) * (1 - catchOf(d));
  return perHour > 0 ? Math.max(0, (overrunAt - n) / perHour) : Infinity;
}
