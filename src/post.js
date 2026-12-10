// The lens: tilt-shift blur that makes the scene read as a miniature, then glow and grading.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { TexturePass } from 'three/addons/postprocessing/TexturePass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// Step 1: decide how blurred each pixel should be (0 sharp … 1 fully blurred).
// Two things add up: how far the surface is in front of or behind the plane the hero walks on,
// and how far up or down the picture it is from the sharp band (the tilt-shift part).
const COC_FRAG = `
  uniform sampler2D tColor; uniform sampler2D tDepth; uniform mat4 uProjInv; uniform mat4 uCamWorld;
  uniform float uFocusZ, uNearFrom, uNearK, uFarFrom, uFarK, uFocusY, uBand, uFade, uTilt;
  varying vec2 vUv;
  void main() {
    vec3 col = texture2D(tColor, vUv).rgb;
    float d = texture2D(tDepth, vUv).x;
    vec4 view = uProjInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); view /= view.w;
    float dz = (uCamWorld * view).z - uFocusZ;
    float byDepth = clamp(dz > 0.0 ? (dz - uNearFrom) * uNearK : (-dz - uFarFrom) * uFarK, 0.0, 1.0);
    if (d >= 0.99999 && uNearK > 0.0) byDepth = 1.0;
    float byTilt = smoothstep(uBand, uBand + uFade, abs(vUv.y - uFocusY)) * uTilt;
    gl_FragColor = vec4(col, clamp(byDepth + byTilt, 0.0, 1.0));
  }`;

// Step 2: gather a disc of neighbours for each pixel, sized by the blur decided above.
const DOF_FRAG = `
  uniform sampler2D tCoc; uniform sampler2D tDepth; uniform vec2 uTexel; uniform float uMaxBlur;
  varying vec2 vUv;
  const float GOLDEN = 2.39996323; const float SPREAD = 1.7;
  void main() {
    vec4 c0 = texture2D(tCoc, vUv);
    float centreDepth = texture2D(tDepth, vUv).x, centreSize = c0.a * uMaxBlur;
    vec3 color = c0.rgb; float total = 1.0, radius = SPREAD;
    for (float ang = 0.0; radius < uMaxBlur; ang += GOLDEN) {
      vec2 tc = vUv + vec2(cos(ang), sin(ang)) * uTexel * radius;
      vec4 s = texture2D(tCoc, tc);
      float size = s.a * uMaxBlur;
      if (texture2D(tDepth, tc).x > centreDepth) size = clamp(size, 0.0, centreSize * 2.0);
      color += mix(color / total, s.rgb, smoothstep(radius - 0.5, radius + 0.5, size));
      total += 1.0; radius += SPREAD / radius;
    }
    gl_FragColor = vec4(color / total, 1.0);
  }`;

// Step 4: a touch of lens character before the final tone curve.
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uAspect: { value: 1.6 }, uSaturation: { value: 1.2 }, uVignette: { value: 0.6 } },
  vertexShader: VERT,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uAspect, uSaturation, uVignette; varying vec2 vUv;
    void main() {
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0); float r2 = dot(p, p);
      vec2 fringe = (vUv - 0.5) * r2 * 0.005;
      vec3 c = vec3(texture2D(tDiffuse, vUv + fringe).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - fringe).b);
      c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uSaturation);
      c *= mix(1.0, smoothstep(1.0, 0.2, sqrt(r2)), uVignette);
      gl_FragColor = vec4(max(c, 0.0), 1.0);
    }`,
};

export class Lens {
  // flat: blur by height in the picture only, not by distance from the walking plane (for the town)
  constructor(renderer, { flat = false } = {}) {
    this.renderer = renderer; this.flat = flat;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const opts = { type: THREE.HalfFloatType, depthBuffer: false };
    this.scene = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(size.x, size.y) });
    this.coc = new THREE.WebGLRenderTarget(size.x, size.y, opts);
    this.dof = new THREE.WebGLRenderTarget(size.x, size.y, opts);
    this.coc.texture.minFilter = this.coc.texture.magFilter = THREE.LinearFilter;

    this.cocMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: COC_FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tColor: { value: this.scene.texture }, tDepth: { value: this.scene.depthTexture },
        uProjInv: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
        uFocusZ: { value: 0 }, uNearFrom: { value: 1.0 }, uNearK: { value: 0.5 }, uFarFrom: { value: 2.3 }, uFarK: { value: 0.3 },
        uFocusY: { value: 0.45 }, uBand: { value: 0.17 }, uFade: { value: 0.34 }, uTilt: { value: 1.0 },
      },
    });
    this.dofMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: DOF_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tCoc: { value: this.coc.texture }, tDepth: { value: this.scene.depthTexture }, uTexel: { value: new THREE.Vector2() }, uMaxBlur: { value: 16 } },
    });
    if (flat) { this.cocMat.uniforms.uNearK.value = 0; this.cocMat.uniforms.uFarK.value = 0; this.cocMat.uniforms.uFade.value = 0.26; }
    this.quad = new FullScreenQuad(this.cocMat);

    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new TexturePass(this.dof.texture));
    this.bloom = new UnrealBloomPass(size.clone(), 0.55, 0.6, 1.0);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GRADE);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    this.setSize();
  }
  setSize() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    for (const rt of [this.scene, this.coc, this.dof]) rt.setSize(size.x, size.y);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    const css = this.renderer.getSize(new THREE.Vector2());
    this.composer.setSize(css.x, css.y);
    this.dofMat.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
    this.dofMat.uniforms.uMaxBlur.value = size.y * (this.flat ? 0.03 : 0.024);      // strongest blur, as a share of the picture height
    this.grade.uniforms.uAspect.value = size.x / size.y;
  }
  // focusY: where the sharp band sits, from 0 (bottom of the picture) to 1 (top). band: half its height.
  // warm(): the next frame draws everything in the scene, in view or not. Shaders are built, and shapes and pictures handed to the
  // graphics card, the first time a thing is drawn; left to happen as the camera reaches each thing, every one is a stutter in the
  // middle of play. Called when a scene is new (the first frame, a new floor), while the loading screen or the fade still covers it.
  warm() { this.cold = true; }
  render(scene, camera, focusY, band = 0.17) {
    const r = this.renderer, u = this.cocMat.uniforms;
    u.uBand.value = band;
    let culled = null;
    if (this.cold !== false) { this.cold = false; culled = []; scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } }); }
    r.setRenderTarget(this.scene); r.render(scene, camera);
    if (culled) for (const o of culled) o.frustumCulled = true;
    u.uProjInv.value.copy(camera.projectionMatrixInverse); u.uCamWorld.value.copy(camera.matrixWorld); u.uFocusY.value = focusY;
    this.quad.material = this.cocMat; r.setRenderTarget(this.coc); this.quad.render(r);
    this.quad.material = this.dofMat; r.setRenderTarget(this.dof); this.quad.render(r);
    r.setRenderTarget(null);
    this.composer.render();
  }
}
