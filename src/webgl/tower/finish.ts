import * as THREE from "three";

const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
/** soft shadows where things come close to each other, worked out from the depth of the finished picture in half size */
const NEAR = /* glsl */ `varying vec2 vUv; uniform highp sampler2D tDepth; uniform mat4 uInv, uPro; uniform vec2 px; uniform float uSize;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 at(vec2 u) { vec4 p = uInv * vec4(vec3(u, texture2D(tDepth, u).r) * 2. - 1., 1.); return p.xyz / p.w; }
void main() {
  vec2 c = (floor(gl_FragCoord.xy) * 2. + .5) * px; float d = texture2D(tDepth, c).r; vec3 p = at(c); float z = -p.z;
  if (d > .99999) { gl_FragColor = vec4(1., 9999., 0., 1.); return; }
  vec3 l = p - at(c - vec2(px.x, 0.)), r = at(c + vec2(px.x, 0.)) - p, b = p - at(c - vec2(0., px.y)), t = at(c + vec2(0., px.y)) - p;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
  float s = 0., a = hash(gl_FragCoord.xy) * 6.2832; vec2 k = vec2(uPro[0][0], uPro[1][1]) * .5 * uSize / z;
  for (int i = 0; i < 12; i++) {
    float f = (float(i) + .5) / 12.; vec3 v = at(c + vec2(cos(a), sin(a)) * k * f) - p; a += 2.39996;
    float q = dot(v, v), e = dot(v, n) - .03 * uSize; s += max(e, 0.) / (q + .02 * uSize) * pow(max(0., 1. - q / (uSize * uSize)), 2.) * uSize;
  }
  gl_FragColor = vec4(1. / (1. + s * .42), z, 0., 1.); }`;
const CALM = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float uSize;
void main() { vec2 c = texture2D(t, vUv).rg; float s = 0., w = 0.; for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 q = texture2D(t, vUv + vec2(x, y) * px).rg; float k = 1. / (1. + abs(q.y - c.y) * 5. / uSize); s += q.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0., 1.); }`;
const DOWN = /* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float uFirst;
void main() { vec3 c = vec3(0.); float w = 0.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec3 s = min(texture2D(t, vUv + vec2(x, y) * px).rgb, vec3(12.)); if (uFirst > .5) { float l = max(s.r, max(s.g, s.b)); s *= smoothstep(.7, 2.4, l) / (1. + l * .1); } float k = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); c += s * k; w += k; } gl_FragColor = vec4(c / w, 1.); }`;
const UP = /* glsl */ `varying vec2 vUv; uniform sampler2D t, tBase; uniform vec2 px;
void main() { vec3 c = vec3(0.); float w = 0.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { float k = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); c += texture2D(t, vUv + vec2(x, y) * px).rgb * k; w += k; } gl_FragColor = vec4(texture2D(tBase, vUv).rgb + c / w * .8, 1.); }`;
/** the same picture look as in Blender and in the 3D home (AgX). The page behind the tower stays visible */
const LAST = /* glsl */ `varying vec2 vUv; uniform sampler2D t, tGlow, tNear; uniform float uNear, uGlow, uExposure, uTime; uniform vec2 uPunch;
const mat3 TO2020 = mat3(.6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956), FROM2020 = mat3(1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187);
const mat3 INSET = mat3(.856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859), OUTSET = mat3(1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405);
vec3 curve(vec3 x) { vec3 a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + .4298 * a + .1191 * x - .00232; }
vec3 agx(vec3 c) { c = INSET * (TO2020 * max(c, 0.)); c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.); c = clamp((c - .606) * uPunch.x + .606, 0., 1.); c = OUTSET * curve(c); return clamp(FROM2020 * pow(max(c, 0.), vec3(2.2)), 0., 1.); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec4 p = texture2D(t, vUv); vec3 c = p.rgb / max(p.a, 1e-3), g = texture2D(tGlow, vUv).rgb * uGlow;
  float o = uNear > .5 ? texture2D(tNear, vUv).r : 1.; c *= vec3(pow(o, .9), o, pow(o, 1.08));
  c = srgb(agx((c + g) * uExposure)); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, uPunch.y);
  // light that shines past the tower lies on the page like a thin veil
  vec3 veil = srgb(1. - exp(-g * uExposure)) * .75 * (1. - p.a);
  c += (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 255.;
  gl_FragColor = vec4(clamp(c, 0., 1.) * p.a + veil, clamp(p.a + max(veil.r, max(veil.g, veil.b)) * .5, 0., 1.)); }`;

/** Everything after the 3D picture of the tower: contact shadows, glow around lamps, the look of a photo. The ground stays clear. */
export class Finish {
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly scene = new THREE.Scene();
  readonly main: THREE.WebGLRenderTarget;
  private readonly close: THREE.WebGLRenderTarget[] = [];
  private readonly chain: THREE.WebGLRenderTarget[] = [];
  private readonly ups: THREE.WebGLRenderTarget[] = [];
  private readonly mats: Record<"near" | "calm" | "down" | "up" | "last", THREE.ShaderMaterial>;

  /** @param samples smoother edges, fine screens need fewer. @param size metres of the contact shadows. @param glow around lamps. @param punch contrast and strength of the colours */
  constructor(private readonly gl: THREE.WebGLRenderer, rich: boolean, samples: number, size = 1.5, glow = 0.2, punch: [number, number] = [1.14, 1.08]) {
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples });
    if (rich) {
      this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
      this.close.push(new THREE.WebGLRenderTarget(4, 4, o), new THREE.WebGLRenderTarget(4, 4, o));
    }
    for (let i = 0; i < 4; i++) {
      this.chain.push(new THREE.WebGLRenderTarget(4, 4, o));
      this.ups.push(new THREE.WebGLRenderTarget(4, 4, o));
    }
    const m = (frag: string, u: Record<string, unknown>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, blending: THREE.NoBlending, transparent: true });
    const px = () => new THREE.Vector2();
    this.mats = {
      near: m(NEAR, { tDepth: null, uInv: new THREE.Matrix4(), uPro: new THREE.Matrix4(), px: px(), uSize: size }),
      calm: m(CALM, { t: null, px: px(), uSize: size }),
      down: m(DOWN, { t: null, px: px(), uFirst: 1 }),
      up: m(UP, { t: null, tBase: null, px: px() }),
      last: m(LAST, { t: null, tGlow: null, tNear: null, uNear: rich ? 1 : 0, uGlow: glow, uPunch: new THREE.Vector2(...punch), uExposure: 1, uTime: 0 }),
    };
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }
  resize(w: number, h: number) {
    this.main.setSize(w, h);
    this.close.forEach((c) => c.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)));
    this.chain.forEach((c, i) => {
      const [a, b] = [Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))];
      c.setSize(a, b);
      this.ups[i].setSize(a, b);
    });
  }
  private pass(mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.gl.setRenderTarget(to);
    this.gl.render(this.scene, this.cam);
  }
  draw(cam: THREE.PerspectiveCamera, exposure: number, time: number) {
    const { near, calm, down, up, last } = this.mats;
    const { main } = this;
    if (this.close.length) {
      const [a, b] = this.close;
      near.uniforms.tDepth.value = main.depthTexture;
      near.uniforms.uInv.value.copy(cam.projectionMatrixInverse);
      near.uniforms.uPro.value.copy(cam.projectionMatrix);
      near.uniforms.px.value.set(1 / main.width, 1 / main.height);
      this.pass(near, a);
      calm.uniforms.t.value = a.texture;
      calm.uniforms.px.value.set(1 / a.width, 1 / a.height);
      this.pass(calm, b);
      last.uniforms.tNear.value = b.texture;
    }
    this.chain.forEach((c, i) => {
      const src = i ? this.chain[i - 1] : main;
      down.uniforms.t.value = src.texture;
      down.uniforms.px.value.set(1 / src.width, 1 / src.height);
      down.uniforms.uFirst.value = i ? 0 : 1;
      this.pass(down, c);
    });
    let from = this.chain[3];
    for (let i = 2; i >= 0; i--) {
      up.uniforms.t.value = from.texture;
      up.uniforms.tBase.value = this.chain[i].texture;
      up.uniforms.px.value.set(1 / from.width, 1 / from.height);
      this.pass(up, this.ups[i]);
      from = this.ups[i];
    }
    last.uniforms.t.value = main.texture;
    last.uniforms.tGlow.value = from.texture;
    last.uniforms.uExposure.value = exposure;
    last.uniforms.uTime.value = time;
    this.pass(last, null);
  }
  dispose() {
    [this.main, ...this.close, ...this.chain, ...this.ups].forEach((t) => t.dispose());
    this.main.depthTexture?.dispose();
    Object.values(this.mats).forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}
