import * as THREE from "three";
import { file } from "@/lib/file";
import { bitmap } from "@/webgl/world/bitmap";
import { along, type Key } from "./line";
import type { Stage } from "./stage";
import type { Spot } from "./way";

const RAD = Math.PI / 180;
const v = <T,>(value: T) => ({ value });
/**
 * Between two rendered pictures lie three calculated ones (website-tools/places/between.py), one for every 12 centimetres of the way: 000, 000-1, 000-2, 000-3, 001 ...
 * With a rendered one every half metre alone, the leaves beside the path fell to pieces and came together again at each of them (Jay, 31 December 2026).
 */
const PARTS = 4;
export type PictureSpec = {
  /** folder with 000.avif and 000-d.webp, 000-1.avif ... */
  dir: string;
  /** where the cameras of the rendered pictures stood */
  keys: readonly Key[];
  /** degrees the picture shows from left to right */
  hfov: number;
  /** width divided by height */
  aspect: number;
  /** points of the depth picture */
  grid: [number, number];
  /** nearest distance in the depth pictures, metres */
  near: number;
  /** degrees from top to bottom on a wide screen, and the most on an upright one */
  view: [number, number];
};
type Shot = { pic: THREE.Texture; depth: THREE.Texture };

const POINTS = `
uniform sampler2D tDepth; uniform vec3 uAt, uF, uR, uU; uniform vec2 uWide; uniform float uNear;
out vec4 vFlat;
void main() {
  ivec2 n = textureSize(tDepth, 0), i = ivec2(position.xy * vec2(n - 1) + .5);
  float a = texelFetch(tDepth, i, 0).r * 255., s = 0., k = 0.;
  // the depth has only 256 steps: neighbours that belong together smooth them out
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { float b = texelFetch(tDepth, clamp(i + ivec2(x, y), ivec2(0), n - 1), 0).r * 255.; if (abs(b - a) < 2.1) { s += b; k += 1.; } }
  float q = max(s / k, .5) / 255., z = min(uNear / (q * q), 5000.);
  gl_Position = projectionMatrix * viewMatrix * vec4(uAt + (uF + uR * (position.x * 2. - 1.) * uWide.x + uU * (position.y * 2. - 1.) * uWide.y) * z, 1.);
  // spread evenly over the screen, not in perspective: seen from its own place the picture is then exactly the picture, also between near and far
  vFlat = vec4(position.xy, a, 1.) * gl_Position.w;
}`;
/**
 * alpha says how much the point can be trusted: 1 = seen by the picture, almost 0 = pulled over a gap behind something near.
 * Close to its own place an edge is hardly pulled wider and still right. Without this the other picture filled it, and edges got dark dashes.
 * 1 down to 0.85 = lent: a piece of sky or wall between leaves, which goes along with the crown (blue in the depth picture, places/step.py). It is only right near its own place.
 */
const PIC = `
precision highp float; in vec4 vFlat; uniform sampler2D tPic, tDepth; uniform float uOne; out vec4 o;
float lent(vec2 uv) {
  ivec2 n = textureSize(tDepth, 0); vec2 p = uv * vec2(n) - .5, f = fract(p); ivec2 i = ivec2(floor(p));
  #define B(x, y) texelFetch(tDepth, clamp(i + ivec2(x, y), ivec2(0), n - 1), 0).b
  return mix(mix(B(0, 0), B(1, 0), f.x), mix(B(0, 1), B(1, 1), f.x), f.y);
}
void main() {
  vec2 uv = vFlat.xy / vFlat.w; float d = texture(tDepth, uv).r * 255., same = determinant(mat2(dFdx(uv), dFdy(uv))) / uOne; bool gap = abs(vFlat.z / vFlat.w - d) > 1.8 + .02 * d;
  gl_FragDepth = gap ? .999999 : gl_FragCoord.z;
  o = vec4(texture(tPic, uv).rgb, gap ? max(smoothstep(.3, .75, same) * .8, 1. / 255.) : 1. - .15 * smoothstep(.15, .85, lent(uv)));
}`;
const FULL = `out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
/** the picture behind the visitor and the one in front of them become one */
const BOTH = `
precision highp float; in vec2 vUv; uniform sampler2D tA, tB; uniform float uMix; out vec4 o;
void main() {
  vec4 a = texture(tA, vUv), b = texture(tB, vUv); float k = smoothstep(.22, .78, uMix);
  // what is lent to a crown leaves early and comes late: in between the other picture knows better what stands behind the leaves
  float la = a.a > .83 ? min((1. - a.a) / .15, 1.) : 0., lb = b.a > .83 ? min((1. - b.a) / .15, 1.) : 0., p = (1. - k) * mix(1., 1. - smoothstep(.08, .4, uMix), la), q = k * mix(1., smoothstep(.6, .92, uMix), lb);
  float x = min(a.a / .8, 1.) * max(p, .03 * smoothstep(0., .08, 1. - uMix)), y = min(b.a / .8, 1.) * max(q, .03 * smoothstep(0., .08, uMix));
  o = vec4((a.rgb * x + b.rgb * y) / max(x + y, 1e-5), 1.);
}`;
const LAST = `
precision highp float; in vec2 vUv; uniform sampler2D tNow, tOld; uniform vec2 uPx; uniform float uVeil, uSharp, uTime; out vec4 o;
float grain(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 c = texture(tNow, vUv).rgb, n = texture(tNow, vUv + vec2(0., uPx.y)).rgb, s = texture(tNow, vUv - vec2(0., uPx.y)).rgb, e = texture(tNow, vUv + vec2(uPx.x, 0.)).rgb, w = texture(tNow, vUv - vec2(uPx.x, 0.)).rgb;
  // finished pictures shown a little larger than they are: edges get their sharpness back, but never lighter or darker than what is next to them
  vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w)));
  c = clamp(c + (c * 4. - n - s - e - w) * uSharp, lo, hi);
  vec2 q = vUv - .5; c *= 1. - .34 * smoothstep(.32, 1.05, length(q * vec2(1.05, 1.)) * 1.25);
  c += (grain(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .012;
  o = vec4(mix(c, texture(tOld, vUv).rgb, uVeil), 1.);
}`;

/** petals of the cherry trees in a box of air that goes with the visitor. The box repeats itself, so they never end */
const AIR = `
in vec4 aSeed; uniform float uTime; uniform vec3 uEye; out vec2 vP; out float vA, vD, vL;
const vec3 BOX = vec3(7.6, 4.2, 7.6);
mat3 turn(vec3 a, float r) { float c = cos(r), s = sin(r), k = 1. - c; return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k); }
void main() {
  float t = uTime * (.8 + .4 * aSeed.w), w = aSeed.w * 6.283;
  vec3 q = aSeed.xyz * BOX + vec3(.34, -.17, .12) * t + vec3(sin(t * .9 + w), .35 * sin(t * 1.7 + w * 2.), cos(t * .7 + w * 3.)) * .22;
  vec3 c = mod(q - uEye + BOX * .5, BOX) - BOX * .5, k = abs(c) / (BOX * .5);
  mat3 m = turn(normalize(aSeed.zxy - .5), t * (1.1 + aSeed.x) + w);
  vP = position.xy * 2.; vL = .72 + .28 * abs((m * vec3(0., 0., 1.)).y);
  vec4 v = viewMatrix * vec4(uEye + c + m * vec3(position.xy * vec2(.026, .034), .007 * position.x * position.x * 4.), 1.);
  vD = -v.z; vA = smoothstep(.7, 1.3, vD) * (1. - smoothstep(.72, 1., max(k.x, max(k.y, k.z))));
  gl_Position = projectionMatrix * v;
}`;
const PETAL = `
precision highp float; in vec2 vP; in float vA, vD, vL; uniform sampler2D tDeep; uniform vec2 uPx, uEnds; out vec4 o;
void main() {
  // a petal: round, narrow at one end, with a small notch at the other
  float r = length(vP * vec2(1. + .35 * smoothstep(0., -1., vP.y), 1.)) + .22 * smoothstep(.55, 1., vP.y) * (1. - smoothstep(0., .4, abs(vP.x)));
  float e = max(fwidth(r), .02), a = (1. - smoothstep(.96 - e, .96, r)) * vA, d = texture(tDeep, gl_FragCoord.xy * uPx).r, z = uEnds.x * uEnds.y / (uEnds.y - d * (uEnds.y - uEnds.x));
  if (a < .01 || z < vD) discard;
  o = vec4(mix(vec3(.86, .56, .65), vec3(.96, .82, .84), smoothstep(-.9, .7, vP.y)) * vL, a * .94);
}`;

/**
 * A walk through finished Blender pictures. Each picture keeps its depth, so it can be stretched over the real distances and looked at from a little beside its own place.
 * The visitor is always between two of them: both are drawn from where the visitor stands and mixed, and each one fills the gaps of the other. That makes 345 pictures one soft walk.
 * Inside this class pictures are counted finely: four numbers for one step from a rendered picture to the next.
 */
export class PictureWorld implements Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly pose: Spot = { x: 0, y: 0, z: 2, yaw: 0, pitch: 0, fov: 50, shift: 0 };
  ready = false;
  /** place on the way, counted in rendered pictures: 3.5 = half way between the fourth and the fifth */
  at = 0;
  /** where the camera of every picture stood, the calculated ones too */
  private keys: Key[] = [];
  /** the two pictures on the screen */
  private pair: [number, number] = [0, 0];
  /** every picture, every second, or only the rendered ones: what this computer can unpack while the visitor walks */
  private stride = 1;
  private late = 0;
  private ahead = 1;
  private was = 0;
  /** 0 to 1: the visitor looks down at what lies in front of them. Only wide screens need it, upright ones show the ground anyway */
  low = 0;
  private w = 1;
  private h = 1;
  private scale = 1;
  private slow = 12;
  private veil = 0;
  private dirty = 2;
  private time = 0;
  private drawn = false;
  private disposed = false;
  private spec: PictureSpec;
  /** the packed files of the set in use: asked for, and arrived */
  private store: { files: (Promise<Blob[]> | undefined)[]; here: boolean[] } = { files: [], here: [] };
  private busy = 0;
  private readonly shots = new Map<number, Shot | "coming">();
  private readonly stop = new AbortController();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 9000);
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly scene = new THREE.Scene();
  private readonly sheet = new THREE.Scene();
  private readonly wind = new THREE.Scene();
  private readonly quad: THREE.Mesh;
  private readonly ground: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly pic: THREE.ShaderMaterial;
  private readonly both: THREE.ShaderMaterial;
  private readonly last: THREE.ShaderMaterial;
  private readonly rt: THREE.WebGLRenderTarget[];
  private readonly air: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null = null;

  constructor(private readonly sets: { wide: PictureSpec; tall: PictureSpec }, private readonly o: { canvas: HTMLCanvasElement; small: boolean; /** nothing may move by itself */ calm?: boolean; onLost?: () => void }) {
    this.spec = sets.wide;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, powerPreference: "high-performance", stencil: false, depth: false }));
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.autoClear = false;
    o.canvas.addEventListener("webglcontextlost", this.lost);
    const mat = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, p: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, toneMapped: false, ...p });
    this.pic = mat(POINTS, PIC, { tPic: v(null), tDepth: v(null), uAt: v(new THREE.Vector3()), uF: v(new THREE.Vector3()), uR: v(new THREE.Vector3()), uU: v(new THREE.Vector3()), uWide: v(new THREE.Vector2()), uNear: v(1), uOne: v(1) }, { side: THREE.DoubleSide });
    const plain = { depthTest: false, depthWrite: false };
    this.rt = [0, 1, 2, 3].map((i) => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: i < 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    this.rt.slice(0, 2).forEach((t) => (t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)));
    this.both = mat(FULL, BOTH, { tA: v(this.rt[0].texture), tB: v(this.rt[1].texture), uMix: v(0) }, plain);
    this.last = mat(FULL, LAST, { tNow: v(this.rt[2].texture), tOld: v(this.rt[3].texture), uPx: v(new THREE.Vector2()), uVeil: v(0), uSharp: v(0.1), uTime: v(0) }, plain);
    this.ground = new THREE.Mesh(new THREE.BufferGeometry(), this.pic);
    this.ground.frustumCulled = false;
    this.scene.add(this.ground);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.both);
    this.quad.frustumCulled = false;
    this.sheet.add(this.quad);
    if (o.calm) return;
    const g = new THREE.InstancedBufferGeometry();
    g.copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry);
    const seed = Float32Array.from({ length: (o.small ? 60 : 96) * 4 }, (_, i) => Math.abs(Math.sin(i * 78.233 + 1.7) * 43758.5453) % 1);
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
    g.instanceCount = seed.length / 4;
    this.air = new THREE.Mesh(g, mat(AIR, PETAL, { uTime: this.last.uniforms.uTime, uEye: v(new THREE.Vector3()), tDeep: v(null), uPx: this.last.uniforms.uPx, uEnds: v(new THREE.Vector2(this.camera.near, this.camera.far)) }, { transparent: true, side: THREE.DoubleSide, ...plain }));
    this.air.frustumCulled = false;
    this.wind.add(this.air);
  }
  private lost = (e: Event) => {
    e.preventDefault();
    if (!this.disposed) this.o.onLost?.();
  };

  /** upright screens have their own pictures. Turning the phone changes the set */
  private choose() {
    const spec = this.aspect < 0.8 ? this.sets.tall : this.sets.wide;
    if (spec === this.spec && this.ground.geometry.index) return;
    this.spec = spec;
    this.store = { files: [], here: [] };
    this.keys = Array.from({ length: (spec.keys.length - 1) * PARTS + 1 }, (_, i) => (i % PARTS ? along(spec.keys, i / PARTS) : spec.keys[i / PARTS]));
    this.pair = [-1, -1];
    [...this.shots.keys()].forEach((i) => this.drop(i));
    const side = Math.tan((spec.hfov * RAD) / 2);
    (this.pic.uniforms.uWide.value as THREE.Vector2).set(side, side / spec.aspect);
    this.pic.uniforms.uNear.value = spec.near;
    // every point of the depth picture is one corner of the ground
    const [a, b] = spec.grid;
    const at = new Float32Array(a * b * 3);
    for (let y = 0, i = 0; y < b; y++) for (let x = 0; x < a; x++, i += 3) at.set([x / (a - 1), y / (b - 1), 0], i);
    const index = new Uint32Array((a - 1) * (b - 1) * 6);
    for (let y = 0, i = 0; y < b - 1; y++)
      for (let x = 0; x < a - 1; x++, i += 6) {
        const c = y * a + x;
        index.set([c, c + 1, c + a, c + 1, c + a + 1, c + a], i);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(at, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    this.ground.geometry.dispose();
    this.ground.geometry = g;
  }

  // ------------------------------------------------------------------ loading
  async start(onStep?: (part: number) => void) {
    const first = [0, 4, 1, 2, 3, 8, 5, 6, 7].map((i) => this.bring(i));
    let done = 0;
    first.forEach((p) => void p.then(() => !this.disposed && onStep?.(++done / first.length)));
    await Promise.all(first);
    if (this.disposed) return;
    this.ready = true;
    this.dirty = 2;
  }
  private name(i: number) {
    return `/world/places/${this.spec.dir}/${String(Math.floor(i / PARTS)).padStart(3, "0")}${i % PARTS ? `-${i % PARTS}` : ""}`;
  }
  /** the files of one picture, still packed */
  private file(i: number) {
    const [box, name] = [this.store, this.name(i)];
    return (box.files[i] ??= (async () => {
      this.busy++;
      try {
        const load = async (url: string) => {
          const r = await fetch(file(url), { signal: this.stop.signal });
          if (!r.ok) throw new Error(`${url}: ${r.status}`);
          return r.blob();
        };
        const both = await Promise.all([load(`${name}.avif`), load(`${name}-d.webp`)]);
        box.here[i] = true;
        return both;
      } catch (e) {
        // one more try, but not at once: without a connection it would ask in every frame
        box.files[i] = undefined;
        this.pause = performance.now() + 1500;
        throw e;
      } finally {
        this.busy--;
      }
    })());
  }
  /** Unpacked pictures wait here for the graphics card: one for each frame, the nearest first. After a jump ten of them arrive at once, and together they stopped a slow computer for 0.15 seconds. */
  private readonly line: { i: number; go: () => void }[] = [];
  private turn(i: number) {
    return new Promise<void>((go) => {
      if (this.line.push({ i, go }) === 1) requestAnimationFrame(this.next);
    });
  }
  private next = () => {
    const at = this.at * PARTS + 0.5 * this.ahead;
    this.line.sort((a, b) => Math.abs(a.i - at) - Math.abs(b.i - at));
    this.line.shift()?.go();
    if (this.line.length) requestAnimationFrame(this.next);
  };
  /** unpacked and on the graphics card */
  private async bring(i: number) {
    if (this.shots.has(i)) return;
    this.shots.set(i, "coming");
    const box = this.store;
    try {
      const blobs = await this.file(i);
      const [a, b] = await Promise.all(blobs.map((q) => bitmap(q)));
      await this.turn(i);
      if (this.disposed || box !== this.store || this.shots.get(i) !== "coming") return [a, b].forEach((q) => q.close());
      const make = (image: ImageBitmap, soft: boolean) => {
        const t = new THREE.Texture(image as unknown as HTMLImageElement);
        t.flipY = false;
        t.colorSpace = THREE.NoColorSpace;
        t.generateMipmaps = false;
        t.minFilter = t.magFilter = soft ? THREE.LinearFilter : THREE.NearestFilter;
        t.needsUpdate = true;
        this.renderer.initTexture(t);
        image.close();
        return t;
      };
      this.shots.set(i, { pic: make(a, true), depth: make(b, false) });
      this.dirty = Math.max(this.dirty, 1);
    } catch (e) {
      if (box === this.store) this.shots.delete(i);
      if (!this.disposed && !(e instanceof DOMException && e.name === "AbortError")) throw e;
    }
  }
  private drop(i: number) {
    const s = this.shots.get(i);
    this.shots.delete(i);
    if (!s || s === "coming") return;
    s.pic.dispose();
    s.depth.dispose();
  }
  /** pictures around the visitor lie ready on the graphics card, the files of the whole way arrive one after the other */
  private supply() {
    const n = this.keys.length;
    const at = this.at * PARTS;
    const near = Math.min(n - 1, Math.floor(at));
    if (Math.abs(this.at - this.was) > 1e-4) this.ahead = this.at > this.was ? 1 : -1;
    this.was = this.at;
    const [back, on] = this.o.small ? [3, 9] : [4, 14];
    const far = on + PARTS * 2;
    // the side the visitor walks to needs more than the side behind
    const [lo, hi] = this.ahead > 0 ? [near - back - PARTS, near + far] : [near - far, near + back + PARTS];
    for (const i of [...this.shots.keys()]) if ((i < lo - 1 || i > hi + 1) && !this.pair.includes(i)) this.drop(i);
    if (performance.now() < this.pause) return;
    let coming = 0;
    this.shots.forEach((q) => (coming += q === "coming" ? 1 : 0));
    const ask = (i: number) => {
      if (i < 0 || i >= n || coming >= 6 || this.shots.has(i)) return;
      coming++;
      void this.bring(i).catch(() => undefined);
    };
    // the rendered ones on both sides first: with them there is always a picture
    const step = Math.floor(near / PARTS) * PARTS;
    for (const i of [step, step + PARTS, step + PARTS + this.ahead * PARTS]) ask(i);
    for (let k = 0; k <= far; k++) for (const i of k <= back ? [near + k * this.ahead, near - k * this.ahead] : [near + k * this.ahead]) if (i % (k > on ? PARTS : this.stride) === 0) ask(i);
    // files: six steps of the way after each other, in each of them the rendered pictures, then the one half way, then the others
    const part = PARTS * 6;
    for (let k = 0; k < n && this.busy < 6; k += part) {
      for (const [every, from] of [[4, 0], [4, 2], [2, 1]])
        for (let i = step + k + from; i < step + k + part && this.busy < 6; i += every) {
          const q = i % (n - 1 + PARTS);
          if (q < n && !this.store.files[q]) void this.file(q).catch(() => undefined);
        }
    }
  }
  private pause = 0;
  private shot(i: number) {
    const s = this.shots.get(i);
    return s && s !== "coming" ? s : null;
  }
  /** The two pictures to the left and right of a place. They stay until the visitor has left the space between them: a change of picture on the way would be a small jump. */
  private around(at: number): [number, number] | null {
    const n = this.keys.length;
    const [l, r] = this.pair;
    if (l < at + 1e-6 && r > at - 1e-6 && r > l && this.shot(l) && this.shot(r)) return this.pair;
    let a = Math.min(n - 2, Math.max(0, Math.floor(at + 1e-6)));
    let b = a + 1;
    // one that is not here yet is left out, but never further than the rendered pictures on both sides
    const low = Math.floor(a / PARTS) * PARTS;
    while (a > low && !this.shot(a)) a--;
    while (b < low + PARTS && !this.shot(b)) b++;
    if (!this.shot(a) || !this.shot(b)) return null;
    if (l >= 0 && this.stride < PARTS) {
      // too slow to have all of them in time: every second one is then better than some that are missing
      this.late = b - a > this.stride ? this.late + 1 : Math.max(0, this.late - 0.1);
      if (this.late > 7) {
        this.stride *= 2;
        this.late = 0;
      }
    }
    return (this.pair = [a, b]);
  }
  /** how far one can walk without a gap */
  get until() {
    const n = this.keys.length;
    let i = Math.floor(this.at) * PARTS;
    while (i < n && this.store.here[i]) i += PARTS;
    return i >= n ? 1 : this.share(Math.max(0, i / PARTS - 1));
  }
  /** the nearest place where the visitor stands exactly in one of the pictures: there every leaf is sharp */
  calmAt(p: number) {
    const i = Math.round(this.at);
    return Math.abs(i - this.at) < 0.02 ? p : this.share(i);
  }
  /** place on the way (in pictures) to its share of the time. Set by the one who knows the way */
  share = (i: number) => i / (this.spec.keys.length - 1);

  // ------------------------------------------------------------------ picture
  resize(w: number, h: number) {
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.choose();
    const pixel = Math.min(window.devicePixelRatio || 1, this.o.small ? 2 : 1.75) * this.scale;
    this.renderer.setPixelRatio(pixel);
    this.renderer.setSize(w, h, false);
    const [a, b] = [Math.round(w * pixel), Math.round(h * pixel)];
    this.rt.forEach((t) => t.setSize(a, b));
    (this.last.uniforms.uPx.value as THREE.Vector2).set(1 / a, 1 / b);
    this.drawn = false;
    this.veil = 0;
    this.dirty = 2;
  }
  get aspect() {
    return this.w / this.h;
  }
  /** what the screen shows, half and as a slope: to the side, up */
  private get half(): [number, number] {
    const [wide, tall] = this.spec.view;
    const a = this.aspect;
    const most = Math.tan((this.spec.hfov * RAD) / 2) * 0.94;
    // wide screens get the same width of view, upright ones as much height as the picture has
    const side = Math.min(most, Math.tan((wide * RAD) / 2) * (16 / 9));
    const up = Math.min(most / this.spec.aspect, Math.tan((tall * RAD) / 2), side / a);
    return [up * a, up];
  }
  /** degrees between the edge of the screen and the edge of the picture */
  private get room(): [number, number] {
    const s = Math.tan((this.spec.hfov * RAD) / 2);
    const [x, y] = this.half;
    return [Math.max(0, (Math.atan(s) - Math.atan(x)) / RAD - 0.6), Math.max(0, (Math.atan(s / this.spec.aspect) - Math.atan(y)) / RAD - 0.6)];
  }
  /** degrees the eyes go down */
  private get tilt() {
    return this.spec === this.sets.wide ? this.low * Math.min(6.5, this.room[1] * 0.7) : 0;
  }
  /** the picture ends somewhere: the head turns only so far that its edge is never seen */
  get reach(): [number, number] {
    const [a, b] = this.room;
    return [a, b - this.tilt];
  }
  dissolve() {
    if (!this.drawn || !this.ready) return;
    // the picture on screen now becomes the old one
    [this.rt[2], this.rt[3]] = [this.rt[3], this.rt[2]];
    this.last.uniforms.tNow.value = this.rt[2].texture;
    this.last.uniforms.tOld.value = this.rt[3].texture;
    this.veil = 1;
    this.dirty = 2;
  }
  private draw(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.sheet, this.flat);
  }
  private stretch(i: number, s: Shot, to: THREE.WebGLRenderTarget) {
    const [x, y, z, yaw, pitch] = this.keys[i];
    const u = this.pic.uniforms;
    const [a, b] = [yaw * RAD, pitch * RAD];
    u.tPic.value = s.pic;
    u.tDepth.value = s.depth;
    (u.uAt.value as THREE.Vector3).set(x, z, -y);
    (u.uF.value as THREE.Vector3).set(Math.cos(a) * Math.cos(b), Math.sin(b), -Math.sin(a) * Math.cos(b));
    (u.uR.value as THREE.Vector3).set(Math.sin(a), 0, Math.cos(a));
    (u.uU.value as THREE.Vector3).set(-Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b));
    this.pic.uniformsNeedUpdate = true;
    this.renderer.setRenderTarget(to);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
  }
  frame(dt: number, moving: boolean) {
    if (!this.ready || this.disposed) return false;
    this.time += dt;
    this.supply();
    if (!moving && !this.dirty && !this.veil) {
      // standing still: only the petals move on, over the picture that is there already
      if (this.drawn && this.air) this.finish();
      return false;
    }
    const at = this.at * PARTS;
    const pair = this.around(at);
    // after a jump the old picture stays until the new ones are here
    if (!pair) {
      this.dirty = 2;
      return false;
    }
    const [a, b] = pair;
    const mix = Math.min(1, Math.max(0, (at - a) / (b - a)));
    this.dirty = Math.max(0, this.dirty - 1);
    const p = this.pose;
    const c = this.camera;
    c.fov = (2 * Math.atan(this.half[1])) / RAD;
    c.aspect = this.aspect;
    c.position.set(p.x, p.z, -p.y);
    const pitch = (p.pitch - this.tilt) * RAD;
    const cp = Math.cos(pitch);
    c.lookAt(p.x + Math.cos(p.yaw * RAD) * cp, p.z + Math.sin(pitch), -(p.y + Math.sin(p.yaw * RAD) * cp));
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
    // how much of a picture one point of the screen covers, seen from the picture's own place
    const [half, wide, px] = [this.half, this.pic.uniforms.uWide.value as THREE.Vector2, this.last.uniforms.uPx.value as THREE.Vector2];
    this.pic.uniforms.uOne.value = ((half[0] * px.x) / wide.x) * ((half[1] * px.y) / wide.y);
    this.stretch(a, this.shot(a)!, this.rt[0]);
    this.stretch(b, this.shot(b)!, this.rt[1]);
    this.both.uniforms.uMix.value = mix;
    this.draw(this.both, this.rt[2]);
    this.veil = Math.max(0, this.veil - dt / 1.1);
    this.last.uniforms.uVeil.value = this.veil * this.veil * (3 - 2 * this.veil);
    if (this.air) {
      this.air.material.uniforms.tDeep.value = this.rt[mix > 0.5 ? 1 : 0].depthTexture;
      (this.air.material.uniforms.uEye.value as THREE.Vector3).copy(c.position);
    }
    this.finish();
    this.drawn = true;
    return true;
  }
  /** on the screen: sharpness, soft edges, and the petals in front */
  private finish() {
    this.last.uniforms.uTime.value = this.time;
    this.draw(this.last, null);
    if (this.air) this.renderer.render(this.wind, this.camera);
  }
  /** slower computers get fewer pixels */
  measure(ms: number) {
    this.slow = this.slow * 0.94 + ms * 0.06;
    if (this.slow > 23 && this.scale > 0.6) {
      this.scale = Math.max(0.6, this.scale * 0.86);
      this.slow = 14;
      this.resize(this.w, this.h);
    }
  }
  dispose() {
    this.disposed = true;
    this.stop.abort();
    this.renderer.domElement.removeEventListener("webglcontextlost", this.lost);
    [...this.shots.keys()].forEach((i) => this.drop(i));
    this.ground.geometry.dispose();
    this.quad.geometry.dispose();
    this.air?.geometry.dispose();
    this.air?.material.dispose();
    [this.pic, this.both, this.last, ...this.rt].forEach((q) => q.dispose());
    this.renderer.dispose();
    const { renderer } = this;
    // give the graphics memory back at once when the page is left for good
    setTimeout(() => !renderer.domElement.isConnected && renderer.forceContextLoss(), 0);
  }
}
