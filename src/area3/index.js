// Area three, the high crags: dungeons 12 to 16. Each is a module with a default export { dungeon, theme, mouth }.
// To add one, import it and put it in the list. Nothing else outside the module has to change (see README.md).
import d12 from './d12.js';
import d13 from './d13.js';
import d14 from './d14.js';
import d15 from './d15.js';
import d16 from './d16.js';

export const MODULES = [d12, d13, d14, d15, d16];
// the island's mouths, in the order of the dungeons: what each is called and meant to look like, whether or not its dungeon is built yet
export const SLOTS = {
  12: { name: 'The Glass Cathedral', hint: 'white marble and stained glass: cathedrals, atriums, fountain courts' },
  13: { name: 'The Mosaic Grottoes', hint: 'sandstone and tiles of broken colour: Gaudi caves, swamps, melted pillars' },
  14: { name: 'The Obsidian Spire', hint: 'black glass and gold: a tower on a chasm, rope bridges, battlements' },
  15: { name: 'The Verdigris Labyrinth', hint: 'green copper and wet stone: mazes, swamps, alcoves' },
  16: { name: 'The Garnet Citadel', hint: 'red granite and ruby glass: the last, with battlements and a great hall' },
};
export const DUNGEONS3 = Object.fromEntries(MODULES.map((m) => [m.dungeon.id, m.dungeon]));
export const THEMES3 = Object.fromEntries(MODULES.map((m) => [m.dungeon.theme, m.theme]));
export const MOUTHS3 = Object.fromEntries(MODULES.map((m) => [m.dungeon.id, m.mouth]));
