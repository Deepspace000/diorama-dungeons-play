// Glowcap Hollow, the first dungeon: one floor, laid out by hand. Returns its list of floors.
// The way through: down the ladder, along the mushroom gallery, through a hole into the bat
// cavern, down two flights of zigzag stairs, along the lower hall, into the boss chamber.
import { Grid } from './sim/grid.js';

export function level1() {
  const g = new Grid(41, 25);

  g.fill(6, 20, 7, 24);                 // entrance shaft
  g.fill(5, 19, 13, 19);                // gallery, high part of the roof
  g.fill(3, 16, 27, 18);                // mushroom gallery
  g.fill(26, 15, 27, 15);               // the hole in its floor

  g.fill(24, 12, 38, 14);               // bat cavern
  g.fill(30, 11, 38, 11); g.fill(32, 10, 38, 10); g.fill(34, 9, 38, 9);
  for (const [x, y] of [[29, 11], [31, 10], [33, 9]]) g.set(x, y, '=');     // first flight, down to the right

  g.fill(37, 6, 37, 8);                 // drop at the end of the landing
  g.fill(35, 7, 36, 7); g.fill(33, 6, 36, 6); g.fill(32, 5, 35, 5); g.fill(32, 4, 33, 4);
  for (const [x, y] of [[36, 5], [34, 4], [32, 3]]) g.set(x, y, '=');      // second flight, back down to the left

  g.fill(17, 3, 31, 5);                 // lower hall
  g.fill(16, 3, 16, 4);                 // doorway
  g.fill(3, 3, 15, 7); g.fill(4, 8, 14, 8);                                 // boss chamber

  g.fill(19, 12, 22, 14);               // secret room
  g.set(23, 12, '%'); g.set(23, 13, '%');                                   // the cracked wall that hides it

  for (let y = 16; y <= 24; y++) g.set(6, y, 'H');                          // rope ladder

  // one floor, with everything in it listed by hand
  return [{
    grid: g,
    start: { x: 6, y: 24 },
    mobs: [
      { kind: 'slime', x: 13.5, y: 16 }, { kind: 'slime', x: 20.5, y: 16 },
      { kind: 'bat', x: 31.5, y: 14.75 }, { kind: 'bat', x: 34.5, y: 14.75 },
      { kind: 'spider', x: 27.5, y: 5.8 },
      { kind: 'boss', x: 8.5, y: 3, name: 'Old Shardback' },
    ],
    secret: { wall: [[23, 12], [23, 13]], standAt: [24, 12], noticeAt: [26, 12], chest: { x: 20.5, y: 12 }, chestStandAt: [21, 12], gold: 25, gems: 1 },
    // what the adventurer stops for, in the order they come to it
    stops: [
      { type: 'chest', x: 17.5, y: 16, standAt: [16, 16], gold: 16 },
      { type: 'cocoon', x: 25.5, y: 5.2, standAt: [25, 3] },
      { type: 'fountain', x: 21.5, y: 3, standAt: [22, 3] },
      { type: 'treasure', x: 4.5, y: 3, standAt: [5, 3], gold: 60, materials: { glowcap: 3, 'crystal shard': 2 } },
    ],

    // Glowing plants and crystals. Each cluster is also a light. z: -1 against the back wall, 1 at the front.
    decor: [
      { kind: 'mushrooms', color: 'violet', x: 4.2, y: 16, z: -0.9, count: 5, size: 1.4, light: 5 },
      { kind: 'mushrooms', color: 'teal', x: 9.6, y: 16, z: -1.0, count: 4, size: 1.1, light: 3.6 },
      { kind: 'mushrooms', color: 'pink', x: 16.8, y: 16, z: -0.9, count: 5, size: 1.3, light: 4.4 },
      { kind: 'mushrooms', color: 'violet', x: 23.4, y: 16, z: -1.0, count: 4, size: 1.1, light: 3.6 },
      { kind: 'mushrooms', color: 'teal', x: 11.5, y: 16, z: 1.15, count: 3, size: 0.8, light: 1.4 },
      { kind: 'mushrooms', color: 'pink', x: 22.2, y: 16, z: 1.15, count: 3, size: 0.8, light: 1.2 },
      { kind: 'crystals', color: 'magenta', x: 18.5, y: 19, z: -0.3, count: 5, size: 0.9, light: 3.6, hanging: true },
      { kind: 'mushrooms', color: 'teal', x: 25.0, y: 12, z: -1.0, count: 4, size: 1.2, light: 3.8 },
      { kind: 'crystals', color: 'cyan', x: 38.3, y: 9, z: -0.9, count: 6, size: 1.2, light: 5 },
      { kind: 'crystals', color: 'magenta', x: 36.5, y: 15, z: -0.4, count: 5, size: 1.0, light: 4, hanging: true },
      { kind: 'crystals', color: 'cyan', x: 31.5, y: 15, z: -1.0, count: 4, size: 0.8, light: 2.6, hanging: true },
      { kind: 'crystals', color: 'cyan', x: 19.6, y: 12, z: -1.0, count: 5, size: 1.0, light: 4.2 },
      { kind: 'mushrooms', color: 'pink', x: 22.2, y: 12, z: -1.1, count: 3, size: 0.9, light: 2.4 },
      { kind: 'crystals', color: 'cyan', x: 34.4, y: 7, z: -0.6, count: 4, size: 0.8, light: 3, hanging: true },
      { kind: 'mushrooms', color: 'teal', x: 29.4, y: 3, z: -1.0, count: 4, size: 1.1, light: 3.6 },
      { kind: 'mushrooms', color: 'pink', x: 24.2, y: 3, z: 1.15, count: 3, size: 0.8, light: 1.6 },
      { kind: 'mushrooms', color: 'violet', x: 18.3, y: 3, z: -1.0, count: 5, size: 1.3, light: 4.2 },
      { kind: 'crystals', color: 'magenta', x: 6.5, y: 9, z: -0.5, count: 6, size: 1.2, light: 4.6, hanging: true },
      { kind: 'crystals', color: 'cyan', x: 12.5, y: 9, z: -0.8, count: 5, size: 1.0, light: 3.6, hanging: true },
      { kind: 'mushrooms', color: 'violet', x: 14.3, y: 3, z: -1.1, count: 4, size: 1.1, light: 3.2 },
      { kind: 'crystals', color: 'cyan', x: 3.4, y: 3, z: -1.0, count: 5, size: 1.1, light: 4.0 },
      { kind: 'mushrooms', color: 'teal', x: 10.8, y: 3, z: 1.15, count: 3, size: 0.8, light: 1.4 },
    ],
  }];
}
