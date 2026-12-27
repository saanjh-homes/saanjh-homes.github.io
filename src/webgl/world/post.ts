import * as THREE from "three";

const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const DOWN = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float uFirst;
void main() { vec3 c = vec3(0.); float w = 0.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec3 s = min(texture2D(t, vUv + vec2(x, y) * px).rgb, vec3(24.)); if (uFirst > .5) { float l = max(s.r, max(s.g, s.b)); s *= smoothstep(.9, 3.2, l) / (1. + l * .06); } float k = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); c += s * k; w += k; } gl_FragColor = vec4(c / w, 1.); }`;
const UP = /* glsl */ `varying vec2 vUv; uniform sampler2D t, tBase; uniform vec2 px; uniform float uAmt;
void main() { vec3 c = vec3(0.); float w = 0.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { float k = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); c += texture2D(t, vUv + vec2(x, y) * px).rgb * k; w += k; } gl_FragColor = vec4(texture2D(tBase, vUv).rgb + c / w * uAmt, 1.); }`;
/** rays of the low sun: the bright sky is smeared away from the sun, only where something stands in front of it */
const RAYS = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 uSun; uniform float uAspect;
void main() { vec2 d = (vUv - uSun) * .86 / 40.; vec2 p = vUv; vec3 c = vec3(0.); float k = 1., w = 0.; for (int i = 0; i < 40; i++) { p -= d; vec3 s = min(texture2D(t, clamp(p, .001, .999)).rgb, vec3(14.)); float l = dot(s, vec3(.33)); vec2 q = (p - uSun) * vec2(uAspect, 1.); c += s * smoothstep(1.1, 3.4, l) * exp(-dot(q, q) * 5.) * k; w += k; k *= .962; } gl_FragColor = vec4(c / w, 1.); }`;
/** contact shadows: a point with something close around it gets a little less light. From the depth of the finished picture, in half size */
const NEAR = /* glsl */ `varying vec2 vUv; uniform highp sampler2D tDepth; uniform mat4 uInv, uPro; uniform vec2 px; uniform float uSize;
vec3 at(vec2 u) { u = (floor(u / px) + .5) * px; vec4 p = uInv * vec4(u * 2. - 1., texture2D(tDepth, u).r * 2. - 1., 1.); return p.xyz / p.w; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 c = (floor(gl_FragCoord.xy) * 2. + .5) * px; float d = texture2D(tDepth, c).r; vec3 p = at(c); float z = -p.z;   // always the middle of a pixel, never the line between two
  if (d > .99999 || z > 45.) { gl_FragColor = vec4(1., min(z, 60.) / 60., 0., 1.); return; }
  vec3 l = p - at(c - vec2(px.x, 0.)), r = at(c + vec2(px.x, 0.)) - p, b = p - at(c - vec2(0., px.y)), t = at(c + vec2(0., px.y)) - p;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
  float s = 0., a = hash(gl_FragCoord.xy) * 6.2832, R = uSize * clamp(z / 3., .6, 3.); vec2 k = vec2(uPro[0][0], uPro[1][1]) * .5 * R / z; k *= min(1., .16 / max(k.x, k.y));
  for (int i = 0; i < 11; i++) {
    float f = (float(i) + .5) / 11.; vec2 u = c + vec2(cos(a), sin(a)) * k * f; a += 2.39996;
    vec3 v = at(u) - p; float q = dot(v, v), e = dot(v, n) - .004 - z * .0016;
    s += max(e, 0.) / (q + .0025) * pow(max(0., 1. - q / (R * R)), 2.) * R;
  }
  gl_FragColor = vec4(1. / (1. + s * .38), min(z, 60.) / 60., 0., 1.); }`;
const CALM = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
void main() { vec2 c = texture2D(t, vUv).rg; float s = 0., w = 0.; for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 q = texture2D(t, vUv + vec2(x, y) * px).rg; float k = 1. / (1. + abs(q.y - c.y) * 60. / (.02 + c.y * 1.2)); s += q.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0., 1.); }`;
const LAST = /* glsl */ `varying vec2 vUv; uniform sampler2D t, tBloom, tRays, tNear; uniform float uNear, uExposure, uBloom, uRays, uGrain, uTime, uVignette, uFadeIn, uDash; uniform vec2 uRes;
const mat3 TO2020 = mat3(.6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956), FROM2020 = mat3(1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187);
const mat3 INSET = mat3(.856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859), OUTSET = mat3(1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405);
vec3 curve(vec3 x) { vec3 a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + .4298 * a + .1191 * x - .00232; }
/* the same picture look as in Blender: AgX with medium high contrast */
vec3 agx(vec3 c) { c = INSET * (TO2020 * max(c, 0.)); c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.); c = clamp((c - .606) * 1.17 + .606, 0., 1.); c = OUTSET * curve(c); return clamp(FROM2020 * pow(max(c, 0.), vec3(2.2)), 0., 1.); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() { vec3 c = texture2D(t, vUv).rgb; if (uDash > .004) { vec2 v = (vUv - .5) * uDash * .085; float j = hash(gl_FragCoord.xy + fract(uTime) * 31.); for (int i = 1; i < 10; i++) c += texture2D(t, vUv - v * (float(i) + j) / 10.).rgb; c /= 10.; } if (uNear > .004) { float o = mix(1., texture2D(tNear, vUv).r, uNear * clamp(texture2D(t, vUv).a, 0., 1.)); c *= vec3(pow(o, .9), o, pow(o, 1.1)); } c += texture2D(tBloom, vUv).rgb * uBloom + texture2D(tRays, vUv).rgb * uRays; vec2 q = vUv - .5; c *= 1. - uVignette * smoothstep(.25, .95, dot(q, q) * 2.); c = agx(c * uExposure * uFadeIn);
  vec3 s = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); s += (hash(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * uGrain; gl_FragColor = vec4(s, 1.); }`;

/** Everything after the 3D picture: glow around lamps, rays of the sun, exposure and film look. */
export class Post {
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly scene = new THREE.Scene();
  readonly main: THREE.WebGLRenderTarget;
  private readonly chain: THREE.WebGLRenderTarget[] = [];
  private readonly ups: THREE.WebGLRenderTarget[] = [];
  private readonly rays: THREE.WebGLRenderTarget;
  /** contact shadows, only on strong devices */
  private readonly close: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] | null;
  private readonly near: THREE.ShaderMaterial;
  private readonly calm: THREE.ShaderMaterial;
  private readonly down: THREE.ShaderMaterial;
  private readonly up: THREE.ShaderMaterial;
  private readonly rayMat: THREE.ShaderMaterial;
  readonly last: THREE.ShaderMaterial;
  private readonly over: THREE.ShaderMaterial;
  /** the last finished picture, for a soft change to the next one */
  private held: THREE.WebGLRenderTarget | null = null;
  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly high: boolean) {
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples: high ? 4 : 2 });
    for (let i = 0; i < (high ? 5 : 4); i++) {
      this.chain.push(new THREE.WebGLRenderTarget(4, 4, o));
      this.ups.push(new THREE.WebGLRenderTarget(4, 4, o));
    }
    this.rays = new THREE.WebGLRenderTarget(4, 4, o);
    this.close = high ? [new THREE.WebGLRenderTarget(4, 4, o), new THREE.WebGLRenderTarget(4, 4, o)] : null;
    if (high) this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    const m = (frag: string, u: Record<string, unknown>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, toneMapped: false });
    this.down = m(DOWN, { t: null, px: new THREE.Vector2(), uFirst: 1 });
    this.up = m(UP, { t: null, tBase: null, px: new THREE.Vector2(), uAmt: 1 });
    this.rayMat = m(RAYS, { t: null, uSun: new THREE.Vector2(), uAspect: 1.6 });
    this.near = m(NEAR, { tDepth: null, uInv: new THREE.Matrix4(), uPro: new THREE.Matrix4(), px: new THREE.Vector2(), uSize: 0.34 });
    this.calm = m(CALM, { t: null, px: new THREE.Vector2() });
    this.last = m(LAST, { tNear: null, uNear: 0, t: null, tBloom: null, tRays: null, uExposure: 1, uBloom: 0.5, uRays: 0, uGrain: 0.014, uTime: 0, uVignette: 0.32, uFadeIn: 1, uDash: 0, uRes: new THREE.Vector2() });
    this.over = m("varying vec2 vUv; uniform sampler2D t; uniform float uMix; void main() { gl_FragColor = vec4(texture2D(t, vUv).rgb, uMix); }", { t: null, uMix: 0 });
    this.over.transparent = true;
    this.scene.add(this.quad);
  }
  resize(w: number, h: number) {
    this.main.setSize(w, h);
    let [a, b] = [w, h];
    this.chain.forEach((c, i) => {
      a = Math.max(2, a >> 1);
      b = Math.max(2, b >> 1);
      c.setSize(a, b);
      this.ups[i].setSize(a, b);
    });
    this.rays.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
    this.close?.forEach((c) => c.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)));
    this.held?.setSize(w, h);
    (this.last.uniforms.uRes.value as THREE.Vector2).set(w, h);
  }
  /** keeps the picture that is on screen now */
  keep() {
    if (!this.held) this.held = new THREE.WebGLRenderTarget(this.main.width, this.main.height, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.pass(this.last, this.held);
  }
  /** lays the kept picture over the new one */
  veil(mix: number) {
    if (!this.held) return;
    this.lay(this.held.texture, mix, null);
  }
  private pass(mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.cam);
  }
  /** lays a second picture over the first one */
  blend(t: THREE.Texture, mix: number) {
    this.lay(t, mix, this.main);
  }
  private lay(t: THREE.Texture, mix: number, to: THREE.WebGLRenderTarget | null) {
    this.over.uniforms.t.value = t;
    this.over.uniforms.uMix.value = mix;
    const auto = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.pass(this.over, to);
    this.renderer.autoClear = auto;
  }
  /** contact shadows for this picture, 0 = none */
  contact(cam: THREE.PerspectiveCamera, amount: number) {
    const l = this.last.uniforms;
    l.uNear.value = this.close ? amount : 0;
    if (!this.close || amount < 0.004) return;
    const [a, b] = this.close;
    const u = this.near.uniforms;
    u.tDepth.value = this.main.depthTexture;
    (u.uInv.value as THREE.Matrix4).copy(cam.projectionMatrixInverse);
    (u.uPro.value as THREE.Matrix4).copy(cam.projectionMatrix);
    (u.px.value as THREE.Vector2).set(1 / this.main.width, 1 / this.main.height);
    this.pass(this.near, a);
    this.calm.uniforms.t.value = a.texture;
    (this.calm.uniforms.px.value as THREE.Vector2).set(1 / a.width, 1 / a.height);
    this.pass(this.calm, b);
    l.tNear.value = b.texture;
  }
  finish(sun: { x: number; y: number; on: number }, time: number, out: THREE.WebGLRenderTarget | null = null) {
    const d = this.down.uniforms;
    this.chain.forEach((c, i) => {
      const src = i ? this.chain[i - 1] : this.main;
      d.t.value = src.texture;
      (d.px.value as THREE.Vector2).set(1 / src.width, 1 / src.height);
      d.uFirst.value = i ? 0 : 1;
      this.pass(this.down, c);
    });
    let last = this.chain[this.chain.length - 1];
    for (let i = this.chain.length - 2; i >= 0; i--) {
      const u = this.up.uniforms;
      u.t.value = last.texture;
      u.tBase.value = this.chain[i].texture;
      (u.px.value as THREE.Vector2).set(1 / last.width, 1 / last.height);
      this.pass(this.up, this.ups[i]);
      last = this.ups[i];
    }
    const l = this.last.uniforms;
    const rays = this.high && sun.on > 0.01;
    if (rays) {
      const r = this.rayMat.uniforms;
      r.t.value = this.chain[0].texture;
      r.uSun.value.set(sun.x, sun.y);
      r.uAspect.value = this.main.width / this.main.height;
      this.pass(this.rayMat, this.rays);
    }
    l.t.value = this.main.texture;
    l.tBloom.value = last.texture;
    l.tRays.value = this.rays.texture;
    l.uRays.value = rays ? sun.on : 0;
    l.uTime.value = time;
    this.pass(this.last, out);
  }
  dispose() {
    [this.main, this.rays, ...this.chain, ...this.ups].forEach((t) => t.dispose());
    this.held?.dispose();
    this.main.depthTexture?.dispose();
    this.close?.forEach((c) => c.dispose());
    [this.near, this.calm, this.down, this.up, this.rayMat, this.last, this.over].forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}
