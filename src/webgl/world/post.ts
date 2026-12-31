import * as THREE from "three";
import type { Chores } from "./chores";

const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
/** the soft look around a point (weights 1 2 1 in both directions). The card mixes neighbours by itself: four readings between the points give the same as nine on them */
const SOFT = /* glsl */ `vec3 take(vec2 uv);
vec3 soft(vec2 uv, vec2 px) { vec2 x = uv / px - .5, i = floor(x), f = x - i, a = 3. - 2. * f, b = 1. + 2. * f, p = (i - .5 + (2. - f) / a) * px, q = (i + 1.5 + f / b) * px;
  return (take(p) * a.x * a.y + take(vec2(q.x, p.y)) * b.x * a.y + take(vec2(p.x, q.y)) * a.x * b.y + take(q) * b.x * b.y) / 16.; }`;
const DOWN = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float uFirst; ${SOFT}
vec3 take(vec2 uv) { vec3 s = min(texture2D(t, uv).rgb, vec3(24.)); if (uFirst > .5) { float l = max(s.r, max(s.g, s.b)); s *= smoothstep(.9, 3.2, l) / (1. + l * .06); } return s; }
void main() { gl_FragColor = vec4(soft(vUv, px), 1.); }`;
const UP = /* glsl */ `varying vec2 vUv; uniform sampler2D t, tBase; uniform vec2 px; uniform float uAmt; ${SOFT}
vec3 take(vec2 uv) { return texture2D(t, uv).rgb; }
void main() { gl_FragColor = vec4(texture2D(tBase, vUv).rgb + soft(vUv, px) * uAmt, 1.); }`;
/** rays of the low sun: the bright sky is smeared away from the sun, only where something stands in front of it */
const RAYS = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 uSun; uniform float uAspect;
void main() { vec2 d = (vUv - uSun) * .86 / 40.; vec2 p = vUv; vec3 c = vec3(0.); float k = 1., w = 0.; for (int i = 0; i < 40; i++) { p -= d; vec3 s = min(texture2D(t, clamp(p, .001, .999)).rgb, vec3(14.)); float l = dot(s, vec3(.33)); vec2 q = (p - uSun) * vec2(uAspect, 1.); c += s * smoothstep(1.1, 3.4, l) * exp(-dot(q, q) * 5.) * k; w += k; k *= .962; } gl_FragColor = vec4(c / w, 1.); }`;
/** contact shadows: a point with something close around it gets a little less light, in close joints and wide and soft under a sofa. From the depth of the finished picture, in half size. The pattern turns with every picture (uTurn), added together it is smooth */
const NEAR = /* glsl */ `varying vec2 vUv; uniform highp sampler2D tDepth; uniform mat4 uInv, uPro; uniform vec2 px; uniform float uSize, uTurn;
vec3 at(vec2 u) { u = (floor(u / px) + .5) * px; vec4 p = uInv * vec4(u * 2. - 1., texture2D(tDepth, u).r * 2. - 1., 1.); return p.xyz / p.w; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 c = (floor(gl_FragCoord.xy) * 2. + .5) * px; float d = texture2D(tDepth, c).r; vec3 p = at(c); float z = -p.z;   // always the middle of a pixel, never the line between two
  if (d > .99999 || z > 45.) { gl_FragColor = vec4(1., min(z, 60.) / 60., 0., 1.); return; }
  vec3 l = p - at(c - vec2(px.x, 0.)), r = at(c + vec2(px.x, 0.)) - p, b = p - at(c - vec2(0., px.y)), t = at(c + vec2(0., px.y)) - p;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
  float s = 0., a = (hash(gl_FragCoord.xy) + uTurn) * 6.2832, R = uSize * clamp(z / 3., .6, 3.); vec2 k = vec2(uPro[0][0], uPro[1][1]) * .5 * R / z; k *= min(1., .16 / max(k.x, k.y));
  for (int i = 0; i < 16; i++) {
    float f = pow((float(i) + fract(uTurn * 7.3 + hash(gl_FragCoord.yx + 9.))) / 16., 1.5); vec2 u = c + vec2(cos(a), sin(a)) * k * f; a += 2.39996;
    vec3 v = at(u) - p; float q = dot(v, v), e = dot(v, n) - .004 - z * .0016;
    s += max(e, 0.) / (q + .0025) * pow(max(0., 1. - q / (R * R)), 2.) * mix(.34, R, .45) * (1. + .8 * f);
  }
  gl_FragColor = vec4(1. / (1. + s * .38), min(z, 60.) / 60., 0., 1.); }`;
const CALM = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
void main() { vec2 c = texture2D(t, vUv).rg; float s = 0., w = 0.; for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 q = texture2D(t, vUv + vec2(x, y) * px).rg; float k = 1. / (1. + abs(q.y - c.y) * 60. / (.02 + c.y * 1.2)); s += q.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0., 1.); }`;
const LAST = /* glsl */ `varying vec2 vUv; varying float vEye; uniform sampler2D t, tBloom, tRays, tNear; uniform float uSharp, uNear, uExposure, uBloom, uRays, uGrain, uTime, uVignette, uFadeIn; uniform vec2 uRes;
const mat3 TO2020 = mat3(.6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956), FROM2020 = mat3(1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187);
const mat3 INSET = mat3(.856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859), OUTSET = mat3(1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405);
vec3 curve(vec3 x) { vec3 a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + .4298 * a + .1191 * x - .00232; }
/* the same picture look as in Blender: AgX with medium high contrast */
vec3 agx(vec3 c) { c = INSET * (TO2020 * max(c, 0.)); c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.); c = clamp((c - .606) * 1.17 + .606, 0., 1.); c = OUTSET * curve(c); return clamp(FROM2020 * pow(max(c, 0.), vec3(2.2)), 0., 1.); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() { vec3 c = texture2D(t, vUv).rgb;
  // a picture with fewer points than the screen, while the visitor moves: its edges get their sharpness back, but never lighter or darker than what is next to them
  if (uSharp > .01) { vec2 px = 1. / uRes; vec3 n = texture2D(t, vUv + vec2(0., px.y)).rgb, s = texture2D(t, vUv - vec2(0., px.y)).rgb, e = texture2D(t, vUv + vec2(px.x, 0.)).rgb, w = texture2D(t, vUv - vec2(px.x, 0.)).rgb; c = clamp(c + (c * 4. - n - s - e - w) * uSharp, min(c, min(min(n, s), min(e, w))), max(c, max(max(n, s), max(e, w)))); }
  if (uNear > .004) { float o = mix(1., texture2D(tNear, vUv).r, uNear * clamp(texture2D(t, vUv).a, 0., 1.)); c *= vec3(pow(o, .9), o, pow(o, 1.1)); } c += texture2D(tBloom, vUv).rgb * uBloom + texture2D(tRays, vUv).rgb * uRays; vec2 q = vUv - .5; c *= 1. - uVignette * smoothstep(.25, .95, dot(q, q) * 2.); c = agx(c * uExposure * uFadeIn * vEye);
  vec3 s = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); s += (hash(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * uGrain; gl_FragColor = vec4(s, 1.); }`;

/** the eye gets used to a room: a dark kitchen is seen brighter, a white room by the window calmer. Read from the reflection picture of the room, so nothing has to come back from the graphics chip */
const LAST_VERT = /* glsl */ `varying vec2 vUv; varying float vEye; uniform samplerCube tRoomA, tRoomB; uniform float uRoomMix, uEye;
float mean(samplerCube t) { vec3 s = vec3(0.); for (int i = 0; i < 3; i++) for (int k = -1; k <= 1; k += 2) { vec3 d = vec3(0.); d[i] = float(k); s += min(textureLod(t, d, 9.).rgb, vec3(4.)) * (i == 1 ? .6 : 1.2); } return dot(s / 6., vec3(.3, .55, .15)); }
void main() { vUv = uv; float a = mix(mean(tRoomA), mean(tRoomB), uRoomMix); vEye = a < 1e-4 ? 1. : mix(1., clamp(pow(.34 / a, .42), .86, 1.75), uEye); gl_Position = vec4(position.xy, 0., 1.); }`;
/**
 * Adds a picture to the sum. Every picture is taken from a slightly different place, and each point of it counts most for the point of the screen it hit exactly.
 * So the sum can be finer than the pictures it is made of: a 4K screen gets a 4K picture out of smaller ones. The lake far away keeps its glitter: there the sum is short
 */
const GATHER = /* glsl */ `varying vec2 vUv; uniform sampler2D t, tNear; uniform vec2 px, uSize, uJit; uniform float uCount, uFar, uSharp, uMean;
void main() {
  vec2 p = vUv * uSize, c = floor(p - uJit) + .5, d = p - uJit - c; float z = 1.;
  if (uFar > 0.) for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2) z = min(z, texture2D(tNear, vUv + vec2(x, y) * px * 3.).g);
  float far = step(.98, z), a = uCount < 1.5 ? 1. : min(1., exp(-dot(d, d) * uSharp) / (uMean * uCount));
  gl_FragColor = uCount < 1.5 || far * uFar > .01 ? vec4(texture2D(t, vUv).rgb, max(a, uFar * far)) : vec4(texture2D(t, c / uSize).rgb, a);
}`;
/**
 * The same while the visitor moves (parking and gym). The sum so far is carried along with the camera: the distance of every point says where it was in the picture before.
 * Without this the picture was fine at rest and coarse as soon as the mouse moved, and the eye saw every car jump between the two (Jay, 31 December 2026: "blur on mouse move").
 * What the sum says must be possible next to the new points, else something has moved or came out from behind a column, and the new picture wins
 */
const CARRY = /* glsl */ `varying vec2 vUv; uniform sampler2D t, tOld; uniform highp sampler2D tDepth; uniform mat4 uBack; uniform vec2 uSize, uOut, uJit; uniform float uSharp, uMean, uLong, uFree, uNew;
/* reads between the points without getting softer every time (Catmull-Rom) */
vec3 before(vec2 uv) {
  vec2 p = uv * uOut, c = floor(p - .5) + .5, f = p - c, a = f * (-.5 + f * (1. - .5 * f)), m = 1. + f * f * (-2.5 + 1.5 * f), n = f * (.5 + f * (2. - 1.5 * f)), e = f * f * (-.5 + .5 * f), b = m + n;
  vec2 u = (c - 1.) / uOut, v = (c + n / b) / uOut, w = (c + 2.) / uOut; float k = b.x * b.y + (a.x + e.x) * b.y + b.x * (a.y + e.y);
  return max(vec3(0.), (texture2D(tOld, v).rgb * b.x * b.y + texture2D(tOld, vec2(u.x, v.y)).rgb * a.x * b.y + texture2D(tOld, vec2(w.x, v.y)).rgb * e.x * b.y + texture2D(tOld, vec2(v.x, u.y)).rgb * b.x * a.y + texture2D(tOld, vec2(v.x, w.y)).rgb * b.x * e.y) / k);
}
void main() {
  vec2 p = vUv * uSize, c = floor(p - uJit) + .5, d = p - uJit - c; float z = 1., k = 0.; vec3 s = vec3(0.), m = vec3(0.), q = vec3(0.), now = vec3(0.);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 o = vec2(x, y), u = (c + o) / uSize; vec3 i = texture2D(t, u).rgb; if (x == 0 && y == 0) now = i;
    z = min(z, texture2D(tDepth, u).r); m += i; q += i * i; vec2 g = d - o; float w = exp(-dot(g, g) * 2.2); s += i * w; k += w;
  }
  s /= k; m /= 9.; q = sqrt(max(vec3(0.), q / 9. - m * m)) * 1.25;
  vec4 r = uBack * vec4(vec3(vUv, z) * 2. - 1., 1.); vec2 u = r.xy / r.w * .5 + .5;
  if (uNew > .5 || r.w <= 0. || u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) { gl_FragColor = vec4(s, 1.); return; }
  vec3 h = before(u); if (uFree < .5) h = clamp(h, m - q, m + q);
  gl_FragColor = vec4(mix(h, now, min(1., exp(-dot(d, d) * uSharp) / (uMean * uLong))), 1.);
}`;

/** Everything after the 3D picture: glow around lamps, rays of the sun, exposure and film look. */
export class Post {
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly scene = new THREE.Scene();
  readonly main: THREE.WebGLRenderTarget;
  /** the same size without smoothed edges: for the pictures of the sum */
  readonly plain: THREE.WebGLRenderTarget;
  /** which of the two holds the picture now */
  private from: THREE.WebGLRenderTarget;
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
  private readonly add: THREE.ShaderMaterial;
  /** while the visitor stands still, many slightly shifted pictures are added together: thin lines get clean, shadows soft */
  private sum: THREE.WebGLRenderTarget | null = null;
  private fresh: THREE.WebGLRenderTarget | null = null;
  /** the sum one picture ago, only for `carry` */
  private past: THREE.WebGLRenderTarget | null = null;
  private readonly back = new THREE.Matrix4();
  private readonly was = new THREE.Matrix4();
  private readonly bring: THREE.ShaderMaterial;
  private count = 0;
  /** the last finished picture, for a soft change to the next one */
  private held: THREE.WebGLRenderTarget | null = null;
  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly high: boolean) {
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples: high ? 4 : 2 });
    this.plain = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true });
    this.from = this.main;
    for (let i = 0; i < (high ? 5 : 4); i++) {
      this.chain.push(new THREE.WebGLRenderTarget(4, 4, o));
      this.ups.push(new THREE.WebGLRenderTarget(4, 4, o));
    }
    this.rays = new THREE.WebGLRenderTarget(4, 4, o);
    // two numbers for each point (light, distance) are enough: half of the way to the memory and back
    const pair = { ...o, format: THREE.RGFormat };
    this.close = high ? [new THREE.WebGLRenderTarget(4, 4, pair), new THREE.WebGLRenderTarget(4, 4, pair)] : null;
    if (high) [this.main, this.plain].forEach((t) => (t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)));
    const m = (frag: string, u: Record<string, unknown>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, toneMapped: false });
    this.down = m(DOWN, { t: null, px: new THREE.Vector2(), uFirst: 1 });
    this.up = m(UP, { t: null, tBase: null, px: new THREE.Vector2(), uAmt: 1 });
    this.rayMat = m(RAYS, { t: null, uSun: new THREE.Vector2(), uAspect: 1.6 });
    this.near = m(NEAR, { tDepth: null, uInv: new THREE.Matrix4(), uPro: new THREE.Matrix4(), px: new THREE.Vector2(), uSize: 0.75, uTurn: 0 });
    this.calm = m(CALM, { t: null, px: new THREE.Vector2() });
    this.last = m(LAST, { uSharp: 0, tNear: null, uNear: 0, t: null, tBloom: null, tRays: null, uExposure: 1, uBloom: 0.5, uRays: 0, uGrain: 0.014, uTime: 0, uVignette: 0.32, uFadeIn: 1, uRes: new THREE.Vector2(), tRoomA: null, tRoomB: null, uRoomMix: 0, uEye: 0 });
    this.last.vertexShader = LAST_VERT;
    this.add = m(GATHER, { t: null, tNear: null, px: new THREE.Vector2(), uSize: new THREE.Vector2(), uJit: new THREE.Vector2(), uCount: 1, uFar: 0, uSharp: 2, uMean: 0.73 });
    this.add.transparent = true;
    this.bring = m(CARRY, { t: null, tOld: null, tDepth: null, uBack: this.back, uSize: new THREE.Vector2(), uOut: new THREE.Vector2(), uJit: new THREE.Vector2(), uSharp: 2, uMean: 0.73, uLong: 8, uFree: 0, uNew: 1 });
    // a breath of noise: the sum has none any more, and soft dark grounds would show steps
    this.over = m("varying vec2 vUv; uniform sampler2D t; uniform float uMix; void main() { vec3 q = fract(vec3(gl_FragCoord.xyx) * .1031); q += dot(q, q.yzx + 33.33); gl_FragColor = vec4(texture2D(t, vUv).rgb + (fract((q.x + q.y) * q.z) - .5) / 255., uMix); }", { t: null, uMix: 0 });
    this.over.transparent = true;
    this.scene.add(this.quad);
  }
  /**
   * The programs of all steps are made beside the page, then every step is drawn once into a few points. Some steps come late: the rays with the low sun, the sum when the visitor
   * stands still. Made at that moment, each of them stops the page.
   */
  async prepare(chores: Chores) {
    const to = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const steps = [this.down, this.up, this.last, this.add, this.over, ...(this.high ? [this.near, this.calm, this.rayMat, this.bring] : [])];
    // the screen needs a program of its own
    const all: [THREE.ShaderMaterial, THREE.WebGLRenderTarget | null][] = [...steps.map((m): [THREE.ShaderMaterial, THREE.WebGLRenderTarget] => [m, to]), [this.last, null], [this.over, null]];
    const made = all.map(([m, where]) => {
      this.quad.material = m;
      this.renderer.setRenderTarget(where);
      return this.renderer.compileAsync(this.scene, this.cam).catch(() => undefined);
    });
    this.renderer.setRenderTarget(null);
    await Promise.all(made);
    await Promise.all(steps.map((m) => chores.add(() => this.pass(m, to), 1.5)));
    await chores.add(() => to.dispose(), 0, true);
  }
  /** the large pictures it works with: together up to 300 MB, and the card gives this memory only when they are used */
  get sheets() {
    return [this.main, this.plain, this.rays, ...this.chain, ...this.ups, ...(this.close ?? [])];
  }
  /** w, h = size of the 3D picture. W, H = size of the screen it is shown on, it can be larger */
  resize(w: number, h: number, W = w, H = h) {
    this.main.setSize(w, h);
    this.plain.setSize(w, h);
    let [a, b] = [w, h];
    this.chain.forEach((c, i) => {
      a = Math.max(2, a >> 1);
      b = Math.max(2, b >> 1);
      c.setSize(a, b);
      this.ups[i].setSize(a, b);
    });
    this.rays.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
    this.close?.forEach((c) => c.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)));
    this.out = [W, H];
    this.held?.setSize(W, H);
    this.sum?.setSize(W, H);
    this.past?.setSize(W, H);
    this.fresh?.setSize(w, h);
    this.count = 0;
    (this.last.uniforms.uRes.value as THREE.Vector2).set(w, h);
    // how much a point counts when it lies next to the middle of a screen point, and what that is on average
    const u = this.add.uniforms;
    const s = 0.5 / Math.max(1, W / w);
    u.uSharp.value = 0.5 / (s * s);
    let mean = 0;
    for (let i = 0; i < 20; i++) mean += Math.exp(-(((i + 0.5) / 40) ** 2) * u.uSharp.value) / 20;
    u.uMean.value = mean * mean;
  }
  private out: [number, number] = [4, 4];
  /** what is drawn now goes here */
  take(plain: boolean) {
    return (this.from = plain ? this.plain : this.main);
  }
  /** keeps the picture that is on screen now */
  keep() {
    if (!this.held) this.held = new THREE.WebGLRenderTarget(...this.out, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    if (this.past && this.sum && this.count) this.lay(this.sum.texture, 1, this.held);
    else this.pass(this.last, this.held);
  }
  /** another place: nothing of the sum can be used there */
  restart() {
    this.count = 0;
  }
  /** where this picture was in the one before. Asked before the camera is shifted for the sum */
  track(cam: THREE.PerspectiveCamera) {
    const now = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.back.copy(now).invert().premultiply(this.was);
    this.was.copy(now);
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
  private lay(t: THREE.Texture, mix: number, to: THREE.WebGLRenderTarget | null) {
    this.over.uniforms.t.value = t;
    this.over.uniforms.uMix.value = mix;
    const auto = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.pass(this.over, to);
    this.renderer.autoClear = auto;
  }
  /** where the next picture of the sum is shifted to, in parts of a point (-0.5 to 0.5). null while the visitor moves: no sum */
  shift(still: boolean): [number, number] | null {
    if (!still || !this.high) {
      this.count = 0;
      return null;
    }
    // the first picture of the sum stands still, with smoothed edges
    if (!this.count) this.turn = 0;
    const i = (this.turn = (this.turn % 64) + 1);
    this.near.uniforms.uTurn.value = (i * 0.618034) % 1;
    const halton = (n: number, base: number) => {
      let [f, r] = [1, 0];
      for (; n > 0; n = Math.floor(n / base)) r += (f /= base) * (n % base);
      return r;
    };
    return this.count ? [halton(i, 2) - 0.5, halton(i, 3) - 0.5] : [0, 0];
  }
  private turn = 0;
  /** the sum can go on with single points instead of smoothed edges: it has begun with a smooth picture */
  get gathering() {
    return this.count > 0;
  }
  /** has the sum become fine enough */
  get full() {
    return !this.high || this.count >= 40;
  }
  /** adds this picture to the ones before it and shows the sum */
  private gather(longest: number, jitter: [number, number]) {
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const { width: w, height: h } = this.main;
    if (!this.sum || !this.fresh) {
      this.sum = new THREE.WebGLRenderTarget(...this.out, o);
      this.fresh = new THREE.WebGLRenderTarget(w, h, o);
    }
    this.count++;
    this.pass(this.last, this.fresh);
    const u = this.add.uniforms;
    u.t.value = this.fresh.texture;
    u.tNear.value = this.last.uniforms.tNear.value;
    u.uFar.value = this.last.uniforms.uNear.value > 0.004 ? 0.6 : 0;
    u.px.value.set(1 / w, 1 / h);
    u.uSize.value.set(w, h);
    u.uJit.value.set(...jitter);
    // the first picture is smooth, but coarse: it counts like three
    u.uCount.value = this.count < 2 ? 1 : Math.min(longest, this.count + 2);
    this.renderer.autoClear = false;
    this.pass(this.add, this.sum);
    this.renderer.autoClear = true;
    this.lay(this.sum.texture, 1, null);
  }
  /** @param rest pictures since the visitor stands still, 0 = he moves */
  private carry(rest: number, jitter: [number, number]) {
    const { width: w, height: h } = this.main;
    if (!this.sum || !this.past || !this.fresh) {
      const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      this.sum = new THREE.WebGLRenderTarget(...this.out, o);
      this.past = new THREE.WebGLRenderTarget(...this.out, o);
      this.fresh = new THREE.WebGLRenderTarget(w, h, o);
    }
    this.pass(this.last, this.fresh);
    [this.sum, this.past] = [this.past, this.sum];
    const u = this.bring.uniforms;
    u.t.value = this.fresh.texture;
    u.tOld.value = this.past.texture;
    u.tDepth.value = this.from.depthTexture;
    u.uSize.value.set(w, h);
    u.uOut.value.set(...this.out);
    u.uJit.value.set(...jitter);
    u.uSharp.value = this.add.uniforms.uSharp.value;
    u.uMean.value = this.add.uniforms.uMean.value;
    u.uNew.value = this.count ? 0 : 1;
    this.count++;
    // a few pictures after the last step nothing old hangs in a reflection any more: from then on every picture counts the same
    const calm = Math.max(0, rest - 5);
    u.uFree.value = calm ? 1 : 0;
    u.uLong.value = Math.min(this.count, 8 + calm);
    this.pass(this.bring, this.sum);
    this.lay(this.sum.texture, 1, null);
  }
  /** contact shadows for this picture, 0 = none */
  contact(cam: THREE.PerspectiveCamera, amount: number) {
    const l = this.last.uniforms;
    l.uNear.value = this.close ? amount : 0;
    if (!this.close || amount < 0.004) return;
    const [a, b] = this.close;
    const u = this.near.uniforms;
    u.tDepth.value = this.from.depthTexture;
    (u.uInv.value as THREE.Matrix4).copy(cam.projectionMatrixInverse);
    (u.uPro.value as THREE.Matrix4).copy(cam.projectionMatrix);
    (u.px.value as THREE.Vector2).set(1 / this.main.width, 1 / this.main.height);
    this.pass(this.near, a);
    this.calm.uniforms.t.value = a.texture;
    (this.calm.uniforms.px.value as THREE.Vector2).set(1 / a.width, 1 / a.height);
    this.pass(this.calm, b);
    l.tNear.value = b.texture;
  }
  /** @param longest how many pictures are added together, 0 = none. @param rest the sum goes on while the visitor moves (`carry`): pictures since he stands still */
  finish(sun: { x: number; y: number; on: number }, time: number, longest = 0, jitter: [number, number] = [0, 0], rest = -1) {
    const d = this.down.uniforms;
    this.chain.forEach((c, i) => {
      const src = i ? this.chain[i - 1] : this.from;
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
    l.t.value = this.from.texture;
    l.tBloom.value = last.texture;
    l.tRays.value = this.rays.texture;
    l.uRays.value = rays ? sun.on : 0;
    l.uTime.value = time;
    // the sum gets sharp by itself
    l.uSharp.value = longest > 1 || !this.high ? 0 : 0.1 + 0.3 * Math.min(1, Math.max(0, this.out[0] / this.main.width - 1));
    if (longest > 1 && rest >= 0) this.carry(rest, jitter);
    else if (longest > 1) this.gather(longest, jitter);
    else this.pass(this.last, null);
  }
  dispose() {
    [this.main, this.plain, this.rays, ...this.chain, ...this.ups].forEach((t) => t.dispose());
    this.held?.dispose();
    this.sum?.dispose();
    this.past?.dispose();
    this.fresh?.dispose();
    this.main.depthTexture?.dispose();
    this.plain.depthTexture?.dispose();
    this.close?.forEach((c) => c.dispose());
    [this.near, this.calm, this.down, this.up, this.rayMat, this.last, this.over, this.add, this.bring].forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}
