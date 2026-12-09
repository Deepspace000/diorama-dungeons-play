// Villagers: once a dungeon is settled (no monsters left), families move in and build little houses there.
// The first family arrives VILLAGE.first minutes after it was settled, and another one every VILLAGE.each
// minutes it stays settled, up to as many houses as its floors suit (houseCap). Each house holds a family of
// two to four. When the monsters creep back until it is overrun, every family leaves at once; a dungeon that is
// settled again starts from the first family again.
// Stored as game.villagers[id] = { since }, the moment they began to arrive; the rest is worked out from the clock.
import { DUNGEONS, getLevel } from '../levels.js';
import { popOf } from './state.js';

export const VILLAGE = { first: 10, each: 25, most: 8, family: [2, 4] };      // minutes, minutes, houses at most, people to a house
export const houseCap = (id) => Math.min(VILLAGE.most, 2 + (getLevel(id).floors.length));
// how many people live in house number n (counting from 0) of a dungeon: always the same
export const familyOf = (id, n) => VILLAGE.family[0] + ((id * 7 + n * 5 + 1) % (VILLAGE.family[1] - VILLAGE.family[0] + 1));
export function villagersOf(game, id, now) {
  const e = (game.villagers || {})[id], cap = houseCap(id);
  if (!e || !popOf(game, id, now).settled) return { houses: 0, people: 0, cap, next: null };       // overrun but not yet noticed also counts as gone
  const m = Math.max(0, (now - e.since) / 60000), houses = m < VILLAGE.first ? 0 : Math.min(cap, 1 + Math.floor((m - VILLAGE.first) / VILLAGE.each));
  let people = 0; for (let n = 0; n < houses; n++) people += familyOf(id, n);
  return { houses, people, cap, next: houses >= cap ? null : (houses ? VILLAGE.first + houses * VILLAGE.each : VILLAGE.first) - m };      // next: minutes until the next family comes
}
// Called as time passes: a settled dungeon starts being moved into, an overrun one is emptied.
export function tickVillagers(game, now) {
  game.villagers ||= {};
  for (const id of Object.keys(DUNGEONS)) {
    const p = popOf(game, id, now), e = game.villagers[id];
    if (!p.settled) { if (e) delete game.villagers[id]; }
    else if (!e) game.villagers[id] = { since: Math.min(now, (game.pop[id] || {}).at || now) };       // settled when the last monster fell, even if the game was closed then
  }
}
// What the dungeon's card says about them
export function villageLine(game, id, now) {
  const v = villagersOf(game, id, now);
  if (v.houses) return `${v.people} villagers have moved in, in ${v.houses} ${v.houses === 1 ? 'house' : 'houses'}${v.next != null ? `. Another family is due in about ${Math.max(1, Math.ceil(v.next))} minutes` : ', as many as it has room for'}. If the monsters come back they will leave.`;
  return `Nobody lives here yet. The first family is due in about ${Math.max(1, Math.ceil(v.next == null ? VILLAGE.first : v.next))} minutes.`;
}
