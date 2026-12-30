import * as THREE from "three";

const RAD = Math.PI / 180;
/**
 * Finished Blender pictures that keep their depth: the camera can move through them, so a flight is a real move and not a zoom.
 * win = what the picture shows, as slopes seen from its camera: left, right, bottom, top. grid = how many points its depth has.
 */
export type Shot = { at: [number, number, number]; yaw: number; pitch: number; win: [number, number, number, number]; image: string; depth: string; grid: [number, number]; /** a closer picture: sky and lake stay with the big one, and its border is soft */ inlay: boolean; /** only what is near, without its sky and lake */ alone?: boolean; /** the middle part for upright screens: they see nothing else, and get it finer */ tall?: boolean; /** lies behind all others and has no holes */ back?: boolean };

export const FLOOR_H = 3.45;
export const floorBase = (f: number) => 8.4 + (f - 1) * FLOOR_H;
const groupZ = (g: number) => 8.4 + ((g - 1) * 5 + 2) * FLOOR_H + 1.2;

type Four = [number, number, number, number];
/** a part of a picture (left, right, bottom, top, from 0 to 1) as slopes. lift = the camera shift of Blender */
const slopes = (lens: number, aspect: number, lift = 0, [l, r, b, t]: Four = [0, 1, 0, 1]): Four => {
  const w = 36 / lens;
  return [(l - 0.5) * w, (r - 0.5) * w, ((b - 0.5) / aspect + lift) * w, ((t - 0.5) / aspect + lift) * w];
};
const aim = (at: number[], to: number[]) => {
  const [dx, dy, dz] = to.map((v, i) => v - at[i]);
  return { yaw: Math.atan2(dy, dx) / RAD, pitch: Math.atan2(dz, Math.hypot(dx, dy)) / RAD };
};

/** the camera of the homepage picture. The same numbers stand in seven places, see CLAUDE.md */
const HOME = { at: [-44, -146, 27] as [number, number, number], yaw: 75.5, pitch: 9 };
const LENS = 13.859649;
const LIFT = 0.0696272;
export const HOME_SHOT: Shot = { ...HOME, win: slopes(LENS, 16 / 9, LIFT), image: "flight/home-wide", depth: "flight/home-wide-d", grid: [960, 540], inlay: false };
/** lake, mountains and lawn without the tower and the trees, from 80 m up, where nothing hides the ground: shows wherever the camera looks past an edge of the other pictures. Numbers as in 3d-models/scripts/tower_hd.py */
export const BACK_SHOT: Shot = { at: [HOME.at[0], HOME.at[1], 80], yaw: HOME.yaw, pitch: 0, win: [-1.4, 1.3, -1.2, 1.1], image: "flight/back", depth: "flight/back-d", grid: [960, 818], inlay: false, back: true };
/** the tower alone out of the same picture, as fine as an 8K screen. Numbers as in 3d-models/scripts/tower_hd.py */
export const TILE: Four = [0.4336, 0.6016, 0.039, 0.845];
export const TOWER_SHOT: Shot = { ...HOME, win: slopes(LENS, 16 / 9, LIFT, TILE), image: "flight/tower", depth: "flight/tower-d", grid: [430, 1160], inlay: true, alone: true };
/** in front of the terraces of these five floors */
export const groupShot = (g: number, tall = false): Shot => {
  const z = groupZ(g);
  const at: [number, number, number] = [-25, -41, z + 3];
  const win = slopes(40, 4 / 3);
  const shot = { at, ...aim(at, [0.5, -4, z]), inlay: true };
  return tall ? { ...shot, win: [-0.27, 0.27, win[2], win[3]], image: `flight/g${g}-p`, depth: `flight/g${g}-p-d`, grid: [486, 608], tall } : { ...shot, win, image: `flight/g${g}`, depth: `flight/g${g}-d`, grid: [960, 720] };
};

const soft = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** the way of the camera from the homepage picture to the terraces of a group, in metres above the ground. t = part of the flight, there at 0.56 */
export function wayTo(g: number, t: number) {
  const n = groupShot(g);
  const [a, e] = [soft(0, 0.56, t), soft(0.06, 0.56, t)];
  return { at: [mix(HOME.at[0], n.at[0], a), mix(HOME.at[1], n.at[1], a), mix(HOME.at[2], n.at[2], soft(0, 0.5, t))] as [number, number, number], yaw: mix(HOME.yaw, n.yaw, e), pitch: mix(HOME.pitch, n.pitch, e) };
}
/** Five pictures taken on this way, so that each one is only seen from close to its own place: when, its edges left, right, below, above, and left and right of the part for upright screens. Numbers as in both tower_hd.py */
export const WAY: [t: number, win: Four, tall: [number, number]][] = [
  [0.13, [-1.46, 1.38, -0.65, 0.95], [-0.62, 0.56]],
  [0.22, [-1.42, 1.17, -0.6, 0.94], [-0.62, 0.56]],
  [0.31, [-1.24, 0.96, -0.53, 0.81], [-0.58, 0.54]],
  [0.39, [-0.95, 0.84, -0.5, 0.63], [-0.5, 0.53]],
  [0.455, [-0.7, 0.67, -0.43, 0.5], [-0.4, 0.44]],
];
export const wayShot = (g: number, i: number, tall = false): Shot => {
  const [t, all, middle] = WAY[i - 1];
  const win: Four = tall ? [middle[0], middle[1], all[2], all[3]] : all;
  const fine = tall ? 300 : 420;
  const name = `flight/w${g}-${i}${tall ? "-p" : ""}`;
  return { ...wayTo(g, t), win, image: name, depth: `${name}-d`, grid: [Math.round(fine * (win[1] - win[0])), Math.round(fine * (win[3] - win[2]))], inlay: true, tall };
};

/** One picture in the flight: how strongly its near things are seen, how strongly the same picture continued behind them, and which place both have in the pile (0 = at the back) */
export type Sheet = { name: string; ink: number; at: number; under?: number; underAt?: number; near?: number };
/** the lake lies here, in metres (a little above it: the lower pieces have only land) */
const LAKE = "-45.5";
/** so many layers fit on top of each other. 0 is the view behind all, 1 is for what fills the last small gaps */
const PILE = 8;

/*
 * The points of the grid are counted, not stored: one row of cells, drawn again for every row of the picture. The depth file holds the finished distance,
 * so one point costs one look into the file. Seen from another place than its own, the cloth would stretch behind the edges of things: there it is torn, and the
 * picture behind it shows, at last the one without the tower. Which cells are torn stands in the depth file too, in blue. The cloth of a tree
 * reaches a little over its leaves: what is not tree there is transparent in the picture, so every leaf keeps its exact edge (torn() and ink() in website-tools/tower_hd.py).
 *
 * Each picture is drawn twice (30 December 2026: trees looked stretched). The lower piece (uUnder) is the same picture with everything far continued two points behind the near things,
 * so beside a tree that moves on, the lawn and the trees behind it go on and nothing has to be stretched. Lake and mountains are left to the picture behind all: the sun lies differently on them there.
 */
const VERT = /* glsl */ `
uniform highp sampler2D tDepth; uniform vec3 uAt, uF, uR, uU; uniform vec4 uWin; uniform float uNear, uFar, uBase, uTear; uniform vec2 uGrid;
out vec2 vUv; out vec3 vAt; out float vFar; flat out float vOpen;
void main() {
  int n = int(uGrid.x); vUv = vec2(gl_VertexID % n, gl_InstanceID + gl_VertexID / n) / (uGrid - 1.);
  vec2 c = texelFetch(tDepth, ivec2(vUv * vec2(textureSize(tDepth, 0) - 1) + .5), 0).rg;
  float d = uNear * exp((c.r * 65280. + c.g * 255.) / 65535. * log(uFar / uNear)); vFar = d;
  vec3 w = uAt + (uF + uR * mix(uWin.x, uWin.y, vUv.x) + uU * mix(uWin.z, uWin.w, vUv.y)) * (d > uFar * .97 ? 6e4 : d);
  // at its own place a picture is whole. Its edges open softly when the camera leaves it
  vOpen = uTear * smoothstep(.5, 5., distance(cameraPosition + vec3(0., uBase, 0.), uAt));
  vAt = w; w.y -= uBase; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); gl_Position.z = min(gl_Position.z, gl_Position.w * .99999); // mountains and sky stand still, however far the camera flies
}`;
const FRAG = /* glsl */ `
precision highp float; in vec2 vUv; in vec3 vAt; in float vFar; flat in float vOpen; uniform bool uUnder; uniform sampler2D tPic; uniform highp sampler2D tDepth; uniform vec3 uAt; uniform float uAlpha, uSoft, uAlone, uBack, uClose; out vec4 outColor;
const float LAKE = ${LAKE};
void main() {
  if (uAlone > .5 && distance(vAt, uAt) > 500.) discard;
  vec2 e = min(vUv, 1. - vUv); float al = uAlpha * mix(1., smoothstep(0., .04, e.x) * smoothstep(0., .04, e.y), uSoft);
  // blue in the depth file: here the cloth goes from a near thing to a far one
  float how = texelFetch(tDepth, ivec2(vUv * vec2(textureSize(tDepth, 0) - 1)), 0).b, gap = step(.9, how); bool thin = how > .7 && how < .9; gl_FragDepth = gl_FragCoord.z;
  vec4 c = texture(tPic, vUv, -.35);
  al *= max(uClose, smoothstep(110., 140., vFar));
  if (uUnder) { if (vFar > 900. || vAt.y < LAKE) discard; if (thin) gl_FragDepth += uBack; al *= (1. - gap) * (how > .25 && !thin ? c.a : 1.); }
  else al *= 1. - vOpen * max(1. - c.a, gap);
  if (al < .02) discard; outColor = vec4(c.rgb * c.rgb * c.rgb * 8., al);
}`;
/** the depth of the lower piece, made once when the picture arrives: behind the edge of a near thing the next one behind it goes on for two points (not the lake). Blue: 1 = here it goes steeply from near to the lake or the sky, 0.8 = steeply from a tree to the wood behind it: this fills the last small gaps, below everything else. A half = nothing was moved here, so only what belongs to the near thing counts */
const BEHIND = /* glsl */ `
precision highp float; uniform highp sampler2D tDepth; uniform vec3 uAt, uF, uR, uU; uniform vec4 uWin; out vec4 outColor; const float ALL = log(4000. / 3.);
const ivec2 ROUND[12] = ivec2[12](ivec2(2, 0), ivec2(-2, 0), ivec2(0, 2), ivec2(0, -2), ivec2(1, 1), ivec2(-1, -1), ivec2(1, -1), ivec2(-1, 1), ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
float at(ivec2 p) { vec2 c = texelFetch(tDepth, clamp(p, ivec2(0), textureSize(tDepth, 0) - 1), 0).rg; return c.r * 65280. + c.g * 255.; }
float metres(float s) { return 3. * exp(s / 65535. * ALL); }
bool lake(ivec2 p, float s) { vec2 v = vec2(p) / vec2(textureSize(tDepth, 0) - 1); float d = metres(s); return d > 900. || uAt.y + (uF.y + uR.y * mix(uWin.x, uWin.y, v.x) + uU.y * mix(uWin.z, uWin.w, v.y)) * d < ${LAKE}; }
float next(ivec2 p) {
  float s = at(p), from = s + .03 / ALL * 65535., m = 1e6;
  for (int i = 0; i < 12; i++) { ivec2 q = p + ROUND[i]; float v = at(q); if (v > from && v < m && !lake(q, v)) m = v; }
  return m < 1e5 ? m : s;
}
bool moved(ivec2 p) { return next(p) > at(p) + 1.; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); float a = next(p), b = next(p + ivec2(1, 0)), c = next(p + ivec2(0, 1)), d = next(p + 1), low = min(min(a, b), min(c, d)), high = max(max(a, b), max(c, d));
  float steep = (high - low) / 65535. * ALL, near = metres(low); bool wood = near > 165. && steep < .6 && !lake(p, a) && !lake(p + ivec2(1, 0), b) && !lake(p + ivec2(0, 1), c) && !lake(p + 1, d); a = floor(a + .5);
  outColor = vec4(floor(a / 256.) / 255., mod(a, 256.) / 255., steep > .05 + near * 6e-5 ? (wood ? .8 : 1.) : moved(p) || moved(p + ivec2(1, 0)) || moved(p + ivec2(0, 1)) || moved(p + 1) ? 0. : .5, 1.);
}`;

type PlaceName = "uAt" | "uF" | "uR" | "uU" | "uWin";
export type Place = Record<PlaceName, THREE.IUniform>;
export const behindMaterial = (uniforms: Record<string, THREE.IUniform>) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: "void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }", fragmentShader: BEHIND, uniforms, depthTest: false, depthWrite: false });

/** pictures of one shape share their row of cells */
const grids = new Map<string, THREE.InstancedBufferGeometry>();
const grid = (x: number, y: number) => {
  const key = `${x}/${y}`;
  let g = grids.get(key);
  if (g) return g;
  const at = new Uint16Array((x - 1) * 6);
  for (let i = 0; i < x - 1; i++) at.set([i, i + 1, i + x, i + 1, i + x + 1, i + x], i * 6);
  g = new THREE.InstancedBufferGeometry();
  g.setIndex(new THREE.BufferAttribute(at, 1));
  g.instanceCount = y - 1;
  grids.set(key, g);
  return g;
};
export const dropGrids = () => {
  grids.forEach((g) => g.dispose());
  grids.clear();
};

/** night pictures are stored four times brighter, so that dark tones stay smooth */
export const strength = (image: string) => (image.endsWith("night") ? 0.25 : 1);

export type Cloth = THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
export class Picture {
  /** near things, and the same picture continued behind them */
  readonly body = new THREE.Group();
  private readonly mesh: Cloth;
  private readonly under: Cloth;
  ready = false;
  constructor(readonly shot: Shot, private readonly get: (url: string, data?: boolean) => Promise<THREE.Texture>, private readonly behind: (depth: THREE.Texture, place: Place) => Promise<THREE.Texture>, small: boolean) {
    const s = shot;
    const [cy, sy] = [Math.cos(s.yaw * RAD), Math.sin(s.yaw * RAD)];
    const p = s.pitch * RAD;
    const f = new THREE.Vector3(cy * Math.cos(p), Math.sin(p), -sy * Math.cos(p));
    const r = new THREE.Vector3(sy, 0, cy);
    const u = new THREE.Vector3().crossVectors(r, f);
    const v = <T,>(value: T) => ({ value });
    const [gx, gy] = s.grid.map((n) => Math.round(n / (small && !s.tall ? 2 : 1)));
    this.mesh = new THREE.Mesh(
      grid(gx, gy),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, toneMapped: false, transparent: !s.back,
        uniforms: { tDepth: v(null), tPic: v(null), uAt: v(new THREE.Vector3(s.at[0], s.at[2], -s.at[1])), uF: v(f), uR: v(r), uU: v(u), uWin: v(new THREE.Vector4(...s.win)), uGrid: v(new THREE.Vector2(gx, gy)), uNear: v(3), uFar: v(4000), uBase: v(0), uAlpha: v(1), uSoft: v(s.inlay ? 1 : 0), uTear: v(0), uUnder: v(false), uBack: v(0), uClose: v(1), uAlone: v(s.alone ? 1 : 0) },
      }),
    );
    this.under = new THREE.Mesh(this.mesh.geometry, this.mesh.material.clone());
    this.under.material.uniforms.uUnder.value = true;
    for (const m of [this.mesh, this.under]) m.frustumCulled = false;
    // the tower alone has nothing behind it, and the view behind all is whole
    this.body.add(this.mesh, ...(s.alone || s.back ? [] : [this.under]));
  }
  /** its place in the pile: a higher one always covers the lower ones, whatever their depth says */
  private place(m: Cloth, at: number) {
    m.renderOrder = 20 + at;
    m.onBeforeRender = (r) => r.getContext().depthRange(1 - (at + 1) / PILE, 1 - at / PILE);
    m.onAfterRender = (r) => r.getContext().depthRange(0, 1);
  }
  /** base = height of the chosen floor above the ground, torn = there is a picture behind it that may show through */
  set(sheet: Sheet | undefined, base = 0, torn = false) {
    const say = (m: Cloth, ink: number, at: number) => {
      m.visible = this.ready && ink > 0.002;
      if (!m.visible) return;
      this.place(m, at);
      const u = m.material.uniforms;
      u.uAlpha.value = ink;
      u.uBase.value = base;
      u.uTear.value = torn && !this.shot.back ? 1 : 0;
    };
    say(this.mesh, sheet?.ink ?? 0, sheet?.at ?? 0);
    for (const m of [this.mesh, this.under]) m.material.uniforms.uClose.value = sheet?.near ?? 1;
    this.under.material.uniforms.uBack.value = ((sheet?.underAt ?? 1) - 1) / PILE;
    say(this.under, sheet?.under ?? 0, sheet?.underAt ?? 0);
  }
  async load() {
    const [depth, image] = await Promise.all([this.get(this.shot.depth, true), this.get(this.shot.image)]);
    for (const m of [this.mesh, this.under]) [m.material.uniforms.tDepth.value, m.material.uniforms.tPic.value] = [depth, image];
    if (this.under.parent) this.under.material.uniforms.tDepth.value = await this.behind(depth, this.under.material.uniforms as unknown as Place);
    this.ready = true;
  }
  dispose() {
    this.mesh.material.dispose();
    this.under.material.dispose();
  }
}
