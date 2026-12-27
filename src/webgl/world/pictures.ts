import * as THREE from "three";
import { SKY_PARS } from "./shaders";

const RAD = Math.PI / 180;
/** Finished Blender pictures that keep their depth: the camera can move through them, so a flight is a real move and not a zoom. */
export type Shot =
  | { kind: "flat"; at: [number, number, number]; yaw: number; pitch: number; lens: number; aspect: number; lift: number; image: string; depth: string }
  | { kind: "round"; at: [number, number, number]; yaw: number; half: number; low: number; high: number; image: string; depth: string };

export const FLOOR_H = 3.45;
export const floorBase = (f: number) => 8.4 + (f - 1) * FLOOR_H;
const groupZ = (g: number) => 8.4 + ((g - 1) * 5 + 2) * FLOOR_H + 1.2;

export const HOME_SHOT: Shot = { kind: "flat", at: [-44, -146, 27], yaw: 75.5, pitch: 9, lens: 13.859649, aspect: 16 / 9, lift: 0.0696272, image: "flight/home-wide", depth: "flight/home-wide-d" };
export const groupShot = (g: number): Shot => {
  const z = groupZ(g);
  const [dx, dy, dz] = [25.5, 37, -3];
  return { kind: "flat", at: [-25, -41, z + 3], yaw: Math.atan2(dy, dx) / RAD, pitch: Math.atan2(dz, Math.hypot(dx, dy)) / RAD, lens: 40, aspect: 4 / 3, lift: 0, image: `flight/g${g}`, depth: `flight/g${g}-d` };
};

const VERT = /* glsl */ `
uniform sampler2D tDepth; uniform vec3 uAt, uF, uR, uU; uniform vec4 uP; uniform float uNear, uFar, uRound, uBase, uDeep, uFill; uniform vec2 uPx;
out vec2 vUv; out float vCut; out vec3 vAt; out vec3 vRay;
float dist(vec2 u) { vec3 c = texture(tDepth, u).rgb; float v = (c.r * 65280. + c.g * 255.) / 65535.; return uNear * exp(v * log(uFar / uNear)); }
void main() {
  vUv = uv; float d = dist(uv), a = d, b = d;
  for (int i = 0; i < 9; i++) { if (i == 4) continue; vec2 o = vec2(i % 3 - 1, i / 3 - 1); float e = dist(clamp(uv + o * uPx, .001, .999)); a = min(a, e); b = max(b, e); }
  vCut = b / a;
  // small steps, like a slab in front of its glass, become a soft ramp: a hard step would show the points of the grid as teeth
  if (uRound < .5 && vCut < 1.16) { float s = d * 2., n = 2.; for (int y = -2; y <= 2; y++) for (int x = -1; x <= 1; x++) { float e = dist(clamp(uv + vec2(x, y) * uPx * .5, .001, .999)), w = abs(log(e / d)) > .15 ? 0. : (x == 0 ? 1. : .6) * (1. - abs(float(y)) * .28); s += e * w; n += w; } d = s / n; }
  vec3 r;
  if (uDeep < 0. || uFill > .5) vCut = 1.;
  if (uRound > .5) { float lo = (uv.x - .5) * 2. * uP.x, la = mix(uP.y, uP.z, uv.y); r = uF * cos(lo) * cos(la) + uR * sin(lo) * cos(la) + vec3(0, 1, 0) * sin(la); }
  else r = uF + uR * (uv.x - .5) * 2. * uP.x + uU * ((uv.y - .5) * 2. * uP.y + uP.z);
  d = min(d, uRound > .5 ? 900. : 2400.); if (uRound > .5) d = uDeep < 0. ? 880. : exp(mix(log(60.), log(d), uDeep)); if (uFill > .5) d *= 1.015; vec3 w = uAt + r * d; vAt = w; w.y -= uBase; vRay = w - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
const FRAG = /* glsl */ `
precision highp float; in vec2 vUv; in float vCut; in vec3 vRay, vAt; uniform sampler2D tPic, tPicB, tDepth; uniform float uTime, uRound, uFill;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
/* what moves here: 1 to 100 = leaves and flowers in the breeze, 150 = still water, 220 = falling water */
float gain_ = 1.;
vec2 alive(vec2 u) {
  vec2 sz = vec2(textureSize(tDepth, 0)), q = u * sz - .5, f = fract(q); ivec2 i = ivec2(floor(q)), m = ivec2(sz) - 1; float a = 0., still = 0., fall = 0.;
  for (int k = 0; k < 4; k++) { ivec2 o = ivec2(k & 1, k >> 1); float b = texelFetch(tDepth, clamp(i + o, ivec2(0), m), 0).b * 255., w = (o.x == 1 ? f.x : 1. - f.x) * (o.y == 1 ? f.y : 1. - f.y); a += b < 101. ? b * w : 0.; still += b > 120. && b < 180. ? w : 0.; fall += b > 180. ? w : 0.; }
  vec2 d = vec2(0.); float t = uTime;
  if (a > .5) { float gust = .45 + .55 * vn(vec2(u.x * 9. - t * .22, t * .11)); float s = sin(u.x * 210. + u.y * 130. + t * 1.3) * .6 + sin(u.x * 520. - u.y * 410. + t * 2.7) * .4; d += vec2(1., .22) * (s * gust + gust * .5) * a * .0000105; }
  if (still > .01) { float w = vn(vec2(u.x * 260. + t * .5, u.y * 1500. - t * 1.1)) + vn(vec2(u.x * 410. - t * .7, u.y * 2300. + t * 1.6)) - 1.; d += vec2(.25, 1.) * w * .0021 * still; gain_ += w * .10 * still; }
  if (fall > .01) { float w = vn(vec2(u.x * 1900., u.y * 70. + t * 7.5)) * .6 + vn(vec2(u.x * 3400., u.y * 150. + t * 12.)) * .4; gain_ += (w - .5) * .62 * fall; d += vec2((w - .5) * .0009, 0.) * fall; }
  return d;
}
/* the ground layer: only the garden, which lies 48 m above the lake. Where the picture shows the lake it takes the colour of lawn and trees */
uniform vec3 uAt; uniform float uNear, uFar, uInlay;
bool garden() { return vAt.y < 15. && vAt.y > -4. && -vAt.z < 74.; }
bool lawn() { vec3 k = texture(tDepth, vUv).rgb; return uNear * exp((k.r * 65280. + k.g * 255.) / 65535. * log(uFar / uNear)) > 1.3 * distance(vAt, uAt); }
uniform float uGain, uKeep, uMix, uAlpha, uSoft, uK, uKB, uEve, uEveB, uRain, uSnow, uLampOn; out vec4 outColor;
${SKY_PARS}
float far_(vec2 k) { return uNear * exp((k.x * 65280. + k.y * 255.) / 65535. * log(uFar / uNear)); }
/* a picture taken in the soft light after sunset, used as a cloudy day: grey instead of violet, and as bright as the clouds allow. Lamps keep their strength */
vec3 grey(vec3 c, float eve) {
  float o = dot(uOver, vec3(.3, .58, .12)), l = dot(c, vec3(.3, .58, .12)), lamp = smoothstep(1.6, 2.6, c.r / (c.b + .004)) * smoothstep(.10, .5, l);
  vec3 g = c * vec3(1.02, 1.03, .88) * uOver / max(o, .001); float day = max(1., o / .30), deep = smoothstep(0., .16, l);
  // by day the dark parts stay dark, so the picture keeps its depth
  return mix(c, g * mix(day * mix(.62, 1., deep), 1., lamp), uClouds * eve);
}
vec3 weather(vec3 c, vec2 uv, vec3 raw) {
  vec2 sz = vec2(textureSize(tDepth, 0)), q = uv * sz - .5, f = fract(q); ivec2 i = ivec2(floor(q)), m = ivec2(sz) - 1;
  // the depth is coarser than the picture: ask the points around, those with the same brightness count most
  float l = dot(raw, vec3(.33)), sky = 0., dep = 0., n = 0., nd = 0., open = 0.;
  for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) {
    ivec2 t = clamp(i + ivec2(x, y), ivec2(0), m); float d = far_(texelFetch(tDepth, t, 0).rg); vec3 p = textureLod(tPic, (vec2(t) + .5) / sz, 0.).rgb;
    vec2 g = vec2(x, y) - f; float w = exp(-dot(g, g) * .75) * (exp(-pow((dot(p, vec3(.33)) - l) * 13., 2.)) + .002), s = step(3300., d);
    sky += w * s; open += s / 16.; n += w; dep += w * (1. - s) * log(d); nd += w * (1. - s);
  }
  // small gaps between leaves are sky too: bright and not green
  sky = max(smoothstep(.25, .75, sky / n), smoothstep(.0, .3, open) * smoothstep(.30, .46, l) * smoothstep(1.06, .96, raw.g * 2. / (raw.r + raw.b + .001))); float d = nd > 0. ? exp(dep / nd) : 900.;
  vec3 dir = normalize(vAt - uAt), at = uAt + dir * d;
  // flat ground gets wet, or white
  float flat_ = smoothstep(.5, .12, abs(at.y)) * smoothstep(-.015, -.05, dir.y), spots = fbm(at.xz * .55), fine = fbm(at.xz * 3.1);
  float pool = smoothstep(1.35, 1.8, c.b / (c.r + .003));
  vec3 land = c;
  float wet = flat_ * uRain * (1. - pool); land *= 1. - .42 * wet;
  land += uOver * wet * (.035 + .62 * pow(1. - abs(dir.y), 6.)) * smoothstep(.26, .62, spots) * (.75 + .5 * fine);
  land = mix(land, uOver * (.62 + .3 * fine), flat_ * uSnow * (1. - pool) * smoothstep(.14, .42, spots * .7 + fine * .4) * .84);
  float haze = 1. - exp(-d / mix(6500., 84., clamp(uMist * .9 + uRain * .12 + uSnow * .16, 0., 1.)));
  vec3 mist = uOver * (.92 + .3 * uFlash);
  land = mix(land * (1. + uFlash * 1.4), mist, haze);
  vec3 over = mix(cover(dir, uTime), mist, clamp(uMist * 1.1, 0., 1.) * smoothstep(.7, .05, dir.y));
  return mix(c, mix(land, over, sky), uClouds);
}
void main() { if (vCut > uKeep || (uFill > .5 && !garden()) || (uInlay > .5 && distance(vAt, uAt) > 500.)) discard; vec2 e = min(vUv, 1. - vUv); float al = uAlpha * mix(1., smoothstep(0., .06, e.x) * smoothstep(0., .08, e.y), uSoft); vec2 uv = vUv; if (uRound > .5) uv += alive(vUv); vec3 c = texture(tPic, uv).rgb; vec3 raw = c; c = c * c * c * 8. * uK; if (uRound > .5 && uClouds > .002) c = grey(c, uEve); if (uFill > .5 && lawn()) c = vec3(.046, .044, .0225); if (uMix > .001) { vec3 b = texture(tPicB, uv).rgb; raw = mix(raw, b, uMix); b = b * b * b * 8. * uKB; if (uRound > .5 && uClouds > .002) b = grey(b, uEveB); c = mix(c, b, uMix); } if (uRound > .5 && uClouds > .002) c = weather(c, uv, raw); outColor = vec4(c * uGain * gain_, al); }`;

/** all pictures of one shape share their grid of points */
const grids = new Map<string, THREE.PlaneGeometry>();
const grid = (x: number, y: number) => {
  const key = `${x}/${y}`;
  let g = grids.get(key);
  if (!g) grids.set(key, (g = new THREE.PlaneGeometry(1, 1, x, y)));
  return g;
};
export const dropGrids = () => {
  grids.forEach((g) => g.dispose());
  grids.clear();
};

/** night pictures are stored four times brighter, so that dark tones stay smooth */
export const strength = (image: string) => (image.endsWith("night") ? 0.25 : 1);

/** the pictures after sunset have no hard shadows, so under clouds they also serve for the day */
const soft = (image: string) => (image.endsWith("evening") ? 1 : 0);

export class Picture {
  /** a move of the whole picture, so that a long way between two places needs only a few steps in each of them */
  readonly offset = new THREE.Vector3();
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** the same picture far away behind the first one, it fills the gaps while the camera moves */
  readonly behind: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
  /** a coarse cloth of the same picture under the garden: where trees leave gaps one sees green, not the bright lake far behind */
  readonly ground: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
  ready = false;
  private key = "";
  constructor(readonly shot: Shot, private readonly get: (url: string, data?: boolean) => Promise<THREE.Texture>, small: boolean, shared: Record<string, THREE.IUniform>) {
    const s = shot;
    const [cy, sy] = [Math.cos(s.yaw * RAD), Math.sin(s.yaw * RAD)];
    const p = s.kind === "flat" ? s.pitch * RAD : 0;
    const f = new THREE.Vector3(cy * Math.cos(p), Math.sin(p), -sy * Math.cos(p));
    const r = new THREE.Vector3(sy, 0, cy);
    const u = new THREE.Vector3().crossVectors(r, f);
    const v = <T,>(value: T) => ({ value });
    const [gx, gy] = s.kind === "flat" ? [960, Math.round(960 / s.aspect)] : [1024, 400];
    const k = small ? 3 : 1;
    const q = s.kind === "flat" ? new THREE.Vector4(18 / s.lens, 18 / s.lens / s.aspect, (s.lift * 36) / s.lens, 0) : new THREE.Vector4(s.half * RAD, s.low * RAD, s.high * RAD, 0);
    this.mesh = new THREE.Mesh(
      grid(Math.round(gx / k) - 1, Math.round(gy / k) - 1),
      new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, toneMapped: false, uniforms: { ...Object.fromEntries(["uTime", "uClouds", "uMist", "uFlash", "uOver", "uRain", "uSnow", "uLampOn"].map((k) => [k, shared[k]])), uEve: v(0), uEveB: v(0), tDepth: v(null), tPic: v(null), tPicB: v(null), uMix: v(0), uK: v(1), uKB: v(1), uAt: v(new THREE.Vector3(s.at[0], s.at[2], -s.at[1])), uF: v(f), uR: v(r), uU: v(u), uP: v(q), uNear: v(s.kind === "flat" ? 3 : 1), uFar: v(4000), uRound: v(s.kind === "round" ? 1 : 0), uBase: v(0), uPx: v(new THREE.Vector2(k / gx, k / gy)), uGain: v(1), uKeep: v(1e9), uAlpha: v(1), uSoft: v(0), uDeep: v(1), uFill: v(0), uInlay: v(0) } }),
    );
    this.mesh.frustumCulled = false;
    if (s.image.startsWith("flight/home")) {
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, toneMapped: false, uniforms: { ...this.mesh.material.uniforms, uFill: v(1) } });
      this.ground = new THREE.Mesh(grid(200, 112), m);
      this.ground.frustumCulled = false;
      this.ground.renderOrder = 3;
    }
    if (s.kind === "round") {
      const one = this.mesh.material;
      // same pictures, own depth
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, toneMapped: false, depthWrite: false, uniforms: { ...one.uniforms, uDeep: v(-1) } });
      this.behind = new THREE.Mesh(grid(96, 40), m);
      this.behind.frustumCulled = false;
      this.behind.renderOrder = 4;
    }
  }
  /**
   * The picture is stretched over its own depth. From its own camera it is perfect; the further away one looks from, the more the edges of things
   * would pull threads. So parts that jump in depth are left out, and what lies behind shows through.
   */
  seenFrom(eye: THREE.Vector3, base: number, alpha: number, inlay: boolean) {
    const m = this.mesh.material;
    const [x, y, z] = this.shot.at;
    const at = (m.uniforms.uAt.value as THREE.Vector3).set(x, z, -y).add(this.offset);
    const d = Math.hypot(eye.x - at.x, eye.y + base - at.y, eye.z - at.z);
    m.uniforms.uKeep.value = d < 0.25 ? 1e9 : 1.045 + 5 / d;
    // standing still the picture is a plain globe, so nothing can bend
    const t = Math.min(1, d / 1.2);
    m.uniforms.uDeep.value = t * t * (3 - 2 * t);
    m.uniforms.uAlpha.value = alpha;
    // close pictures leave sky and lake to the big one. Their soft border goes away when the camera stands in their place
    m.uniforms.uInlay.value = inlay ? 1 : 0;
    m.uniforms.uSoft.value = inlay ? Math.min(1, d / 6) : 0;
    m.uniforms.uBase.value = base;
    if (m.transparent !== inlay) {
      m.transparent = inlay;
      m.needsUpdate = true;
    }
  }
  async load() {
    const u = this.mesh.material.uniforms;
    const [d, p] = await Promise.all([this.get(this.shot.depth, true), this.get(this.shot.image)]);
    u.tDepth.value = d;
    u.tPic.value = u.tPicB.value = p;
    u.uK.value = u.uKB.value = strength(this.shot.image);
    u.uEve.value = u.uEveB.value = soft(this.shot.image);
    this.key = this.shot.image;
    this.ready = true;
  }
  /** the same place in another light: soft change */
  async light(image: string, tween: (from: (k: number) => void) => void) {
    if (image === this.key) return;
    this.key = image;
    const t = await this.get(image);
    if (this.key !== image) return;
    const u = this.mesh.material.uniforms;
    if (u.uMix.value > 0.5) {
      u.tPic.value = u.tPicB.value;
      u.uK.value = u.uKB.value;
      u.uEve.value = u.uEveB.value;
    }
    u.tPicB.value = t;
    u.uKB.value = strength(image);
    u.uEveB.value = soft(image);
    u.uMix.value = 0;
    tween((k) => {
      if (u.tPicB.value !== t) return;
      u.uMix.value = k;
      if (k < 1) return;
      u.tPic.value = t;
      u.uK.value = u.uKB.value;
      u.uEve.value = u.uEveB.value;
      u.uMix.value = 0;
    });
  }
  dispose() {
    this.behind?.material.dispose();
    this.ground?.material.dispose();
    this.mesh.material.dispose();
  }
}
