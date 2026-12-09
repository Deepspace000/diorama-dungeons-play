// How the dungeons are lit, as the player likes it: light, colour and glow, each from 0 to 10. 5 is how they were
// made to look. Set on the title page under Settings, or with the Light button in a dungeon's own window.
export const LOOK = [['light', 'Light'], ['colour', 'Colour'], ['glow', 'Glow']];
export const lookOf = (settings) => ({ light: 5, colour: 5, glow: 5, ...((settings || {}).look || {}) });
const bend = (n, none, made, most) => (n <= 5 ? none + (made - none) * n / 5 : made + (most - made) * (n - 5) / 5);
// exposure: what the page uses when nothing has been changed
export function applyLook(renderer, lens, exposure, look) {
  renderer.toneMappingExposure = exposure * 2 ** ((look.light - 5) / 5 * 1.3);      // from under half as bright to two and a half times
  lens.grade.uniforms.uSaturation.value = bend(look.colour, 0, 1.2, 2);              // from grey to garish
  lens.bloom.strength = bend(look.glow, 0, 0.55, 1.5);
}
