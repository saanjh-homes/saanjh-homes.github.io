import * as THREE from "three";

const VERT = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0., 1.); }`;
/** taps on a bell curve along one direction. The steps lie closer than two points of the picture, so no single tap can be seen */
const FRAG = /* glsl */ `
precision highp float; out vec4 outColor; uniform sampler2D tMap; uniform vec2 uSize, uStep; uniform float uLod;
void main() { vec2 uv = gl_FragCoord.xy / uSize; vec4 c = vec4(0.); float all = 0.; for (int i = -N; i <= N; i++) { float t = float(i) / float(N), k = exp(-t * t * 3.4); c += textureLod(tMap, uv + uStep * float(i), uLod) * k; all += k; } outColor = c / all; }`;

/** Makes the mirror picture of a polished floor soft: a little to the sides, much more up and down. That is why lamps stand as long streaks in stone. */
export class Streaks {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly rts = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }));
  private readonly mats = [6, 12].map((n) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, defines: { N: n }, depthTest: false, depthWrite: false, uniforms: { tMap: { value: null }, uSize: { value: new THREE.Vector2() }, uStep: { value: new THREE.Vector2() }, uLod: { value: 0 } } }));

  constructor() {
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }
  get texture() {
    return this.rts[1].texture;
  }
  /** size of the mirror picture */
  size(w: number, h: number) {
    const [a, b] = [Math.max(2, w >> 1), Math.max(2, h >> 1)];
    this.rts.forEach((r) => r.setSize(a, b));
    this.mats.forEach((m) => (m.uniforms.uSize.value as THREE.Vector2).set(a, b));
    // parts of the picture, so it looks the same on every screen
    this.mats[0].uniforms.uStep.value.set((0.0085 * h) / w / 6, 0);
    this.mats[1].uniforms.uStep.value.set(0, 0.05 / 12);
    this.mats[0].uniforms.uLod.value = 1;
  }
  run(r: THREE.WebGLRenderer, from: THREE.Texture) {
    [from, this.rts[0].texture].forEach((t, i) => {
      this.mats[i].uniforms.tMap.value = t;
      this.quad.material = this.mats[i];
      r.setRenderTarget(this.rts[i]);
      r.render(this.scene, this.camera);
    });
  }
  dispose() {
    this.rts.forEach((r) => r.dispose());
    this.mats.forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}
