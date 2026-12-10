// Pixel-art characters: flat cut-outs that stand in the 3D scene and are lit by its lights.
import * as THREE from 'three';
import { ASSETS } from './assets.js';
import { takesBakedLight } from './world.js';

const loader = new THREE.TextureLoader();
const sheets = new Map();          // id → { meta, tex, glow }

async function pixelSheet(file) {
  const t = await loader.loadAsync(ASSETS + file);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Load every sprite sheet once, up front.
export async function loadSprites(ids) {
  await Promise.all(ids.map(async (id) => {
    const [meta, tex, glow] = await Promise.all([
      fetch(`${ASSETS}sprites/${id}.json`).then((r) => r.json()), pixelSheet(`sprites/${id}.png`), pixelSheet(`sprites/${id}_glow.png`),
    ]);
    sheets.set(id, { meta, tex, glow });
  }));
}

// A sheet drawn in the page rather than loaded from a file (src/folkart.js): the people, animals and flowers of the dungeon folk.
export function addSheet(id, canvas, glowCanvas, meta) {
  const make = (c) => { const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t; };
  sheets.set(id, { meta, tex: make(canvas), glow: make(glowCanvas) });
}

// Stone only lights the side that faces a lamp. A flat cut-out would go black whenever a lamp is
// beside or behind it, so sprites take light from both sides, and very close lamps are softened
// so a held lantern does not bleach its owner white.
function litSpriteMaterial(map, glow, glowStrength) {
  const m = new THREE.MeshStandardMaterial({
    map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, metalness: 0,
    emissive: new THREE.Color(1, 1, 1), emissiveMap: glow, emissiveIntensity: glowStrength,
  });
  m.userData.flash = { value: 0 };
  m.userData.patchKey = '-sprite';
  m.userData.patch = (shader) => {
    const chunk = THREE.ShaderChunk.lights_physical_pars_fragment, from = 'vec3 irradiance = dotNL * directLight.color;';
    if (!chunk.includes(from)) console.warn('sprite lighting patch did not apply');
    shader.uniforms.uFlash = m.userData.flash;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', 'uniform float uFlash;\n' + chunk.replace(from, `
        dotNL = abs( dot( geometryNormal, directLight.direction ) ) * 0.7 + 0.3;
        vec3 irradiance = dotNL * directLight.color;
        irradiance /= ( 1.0 + 0.22 * max( irradiance.r, max( irradiance.g, irradiance.b ) ) );`))
      .replace('#include <opaque_fragment>', 'outgoingLight = mix( outgoingLight, vec3( 2.2 ), uFlash );\n#include <opaque_fragment>');
  };
  return takesBakedLight(m, false);
}

export const hasSheet = (id) => sheets.has(id);

export class PixelSprite {
  // Hands the sprite's shape back to the graphics card when it leaves for good. (Its material and pictures are left alone: they are
  // shared in the card's memory with every other sprite of the kind, and freeing the last one would mean building it again.)
  dispose() { this.mesh.geometry.dispose(); }
  constructor(id, { glow = 2.5, lit = true } = {}) {
    const sheet = sheets.get(id); if (!sheet) throw new Error('sprite not loaded: ' + id);
    const meta = this.meta = sheet.meta;
    this.tex = sheet.tex.clone(); this.glowTex = sheet.glow.clone(); this.tex.needsUpdate = this.glowTex.needsUpdate = true;
    const u = 1 / meta.pxPerUnit, w = meta.frameW * u, h = meta.frameH * u;
    this.tex.repeat.set(1 / meta.count, 1); this.glowTex.repeat.set(1 / meta.count, 1);
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(w / 2 - meta.anchorX * u, meta.baseline * u - h / 2, 0);             // anchor point at the origin
    this.material = lit ? litSpriteMaterial(this.tex, this.glowTex, glow)
      : new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, color: new THREE.Color(glow, glow, glow) });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.castShadow = lit;
    this.turn = new THREE.Group(); this.turn.add(this.mesh);      // spins like a card when changing direction
    this.group = new THREE.Group(); this.group.add(this.turn);
    this.facing = 1; this.anim = null; this.clock = 0; this.ended = false;
    this.play(Object.keys(meta.anims)[0]);
  }
  // The same figure from another sheet with the same frames: an adventurer with a different weapon in hand.
  setSheet(id) {
    const sheet = sheets.get(id); if (!sheet || id === this.sheetId) return;
    this.sheetId = id;
    const tex = sheet.tex.clone(), glow = sheet.glow.clone(); tex.needsUpdate = glow.needsUpdate = true;
    tex.repeat.copy(this.tex.repeat); glow.repeat.copy(this.glowTex.repeat); tex.offset.copy(this.tex.offset); glow.offset.copy(this.glowTex.offset);
    this.material.map = tex; if (this.material.emissiveMap) this.material.emissiveMap = glow;
    this.tex.dispose(); this.glowTex.dispose(); this.tex = tex; this.glowTex = glow;
  }
  play(name, restart = false) {
    if (!this.meta.anims[name]) name = Object.keys(this.meta.anims)[0];
    if (this.anim !== name || restart) { this.anim = name; this.clock = 0; this.ended = false; }
  }
  face(dir, snap = false) { this.facing = dir >= 0 ? 1 : -1; if (snap) this.turn.rotation.y = this.facing > 0 ? 0 : Math.PI; }
  set flash(v) { if (this.material.userData.flash) this.material.userData.flash.value = v; }
  setLight(rgb) { if (this.material.userData.baked) this.material.userData.baked.value.setRGB(rgb[0], rgb[1], rgb[2]); }
  update(dt) {
    const a = this.meta.anims[this.anim];
    this.clock += dt;
    let i = Math.floor(this.clock * a.fps);
    if (a.once && i >= a.frames.length) { i = a.frames.length - 1; this.ended = true; } else i %= a.frames.length;
    this.tex.offset.x = this.glowTex.offset.x = a.frames[i] / this.meta.count;
    const want = this.facing > 0 ? 0 : Math.PI;
    this.turn.rotation.y += (want - this.turn.rotation.y) * Math.min(1, dt * 18);
  }
  // Where a pixel of the current frame is in the world, e.g. the lantern.
  pixelToWorld(pxX, pxY, out = new THREE.Vector3()) {
    const u = 1 / this.meta.pxPerUnit;
    out.set((pxX + 0.5 - this.meta.anchorX) * u, (this.meta.baseline - pxY - 0.5) * u, 0);
    return this.mesh.localToWorld(out);
  }
  lightPixel() { return this.meta.anims[this.anim].light || this.meta.light; }
}
