// Area four, the Far Wilds: four outdoor dungeons, 17 to 20. Each is a module with a default export
// { dungeon, theme, mouth }, as in area three (src/area3/index.js). To add one, import it and put it in the list.
import d17 from './d17.js';
import d18 from './d18.js';
import d19 from './d19.js';
import d20 from './d20.js';

export const MODULES = [d17, d18, d19, d20];
// what each of the four is called and meant to look like, whether or not it is built yet
export const SLOTS = {
  17: { name: 'The Tangled Wood', hint: 'paths through a forest, drops to lower levels, vast chasms with logs over them' },
  18: { name: 'The Wave Rock Desert', hint: 'natural tunnels, wave rock, the clay houses of an ancient city' },
  19: { name: 'The Cloud Fields', hint: 'long falls through the sky, clouds to stand on, thunderstorms, tornadoes' },
  20: { name: 'The Star Reaches', hint: 'small planets, asteroids, black holes, star trails, and a spaceship maze at the end' },
};
export const DUNGEONS4 = Object.fromEntries(MODULES.map((m) => [m.dungeon.id, m.dungeon]));
export const THEMES4 = Object.fromEntries(MODULES.flatMap((m) => [[m.dungeon.theme, m.theme], ...Object.entries(m.themes || {})]));      // a module may bring more themes (`themes`), for floors that look otherwise
export const MOUTHS4 = Object.fromEntries(MODULES.map((m) => [m.dungeon.id, m.mouth]));
