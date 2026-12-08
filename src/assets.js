// Loading helpers for the PNG files in assets/.
import * as THREE from 'three';

export const ASSETS = new URL('../assets/', import.meta.url).href;
export const PX = 16; // pixels of art per block, for stone and sprites alike

const loader = new THREE.TextureLoader();
const kept = new Map();      // textures are shared: each file is loaded once however many floors use it

// Chunky pixel texture: hard texels up close, repeats across blocks.
export function pixelTex(file, { srgb = true, repeat = true, mips = true } = {}) {
  const key = `${file}|${srgb}|${repeat}|${mips}`;
  if (kept.has(key)) return kept.get(key);
  const t = loader.load(ASSETS + file);
  kept.set(key, t);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
  t.generateMipmaps = mips;
  t.anisotropy = mips ? 4 : 1;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Soft texture for glows and light shafts.
export function softTex(file) {
  if (kept.has(file)) return kept.get(file);
  const t = loader.load(ASSETS + file);
  kept.set(file, t);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export { rng } from './sim/rng.js';
