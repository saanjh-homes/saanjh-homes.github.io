import * as THREE from "three";
import { file } from "@/lib/file";
import { Finish } from "./finish";
import { FLOORS, floorY, SIDES, towerShape, type Green, type Mesh, type Shape } from "./shape";
import * as S from "./shaders";

/** What the 3D tower shows. Every change becomes a slow movement. */
export type Pose = {
  /** the floors that are meant, 1 to 40. The others step back into the haze */
  floors: [from: number, to: number];
  /** how far these floors pull apart, in metres */
  open?: number;
  /** a single floor that is brighter than its neighbours */
  one?: number;
  /** how many metres of the tower fit on the screen, from top to bottom */
  span: number;
  /** middle of the picture in metres above the ground. Without it: the middle of the floors */
  look?: number;
  /** direction in degrees, 0 = from the garden, 90 = from the right */
  turn?: number;
  /** degrees from above, minus = from below */
  tilt?: number;
  /** moves the tower on the screen, -1 to 1 */
  side?: [x: number, y: number];
  /** light in the floors that are meant, and in the others */
  light?: [here: number, there: number];
  /** only the floors up to this one have light */
  litTo?: number;
  /** how many floors stand already, 0 to 41 */
  built?: number;
  /** 0 evening, 1 night */
  night?: number;
  /** only this many metres above and below the floors are drawn, the rest runs out softly */
  cut?: number;
};
type Now = { up: Float32Array; lit: Float32Array; focus: Float32Array; stand: Float32Array; look: number; span: number; turn: number; tilt: number; sx: number; sy: number; night: number; low: number; high: number };

const FOV = 24;
const RAD = Math.PI / 180;
/** width of the tower with its terraces, plus a little air */
const WIDE = 56;

export type Pictures = Record<"rooms" | "sky" | "stone" | "pave" | "wood", THREE.Texture>;
/** our own rooms behind the glass, the evening sky and the real stone and wood */
export async function loadPictures(small: boolean): Promise<Pictures> {
  const get = async (url: string, srgb: boolean, wrap: boolean) => {
    const t = await new THREE.TextureLoader().loadAsync(file(url));
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = wrap ? 8 : 1;
    return t;
  };
  const tile = (n: string) => get(`/world/tiles/${n}-c.webp`, true, true);
  const [rooms, sky, stone, pave, wood] = await Promise.all([get(`/world/tower/rooms${small ? "-m" : ""}.webp`, false, false), get("/world/tower/sky.webp", false, false), tile("travertine"), tile("paving"), tile("timber")]);
  return { rooms, sky, stone, pave, wood };
}

/** the points of the tower, worked out beside the page so that scrolling never stops for it */
export function buildShape(small: boolean): Promise<Shape> {
  const [n, rich] = small ? [120, false] : [176, true];
  return new Promise((done) => {
    try {
      const w = new Worker(new URL("./shape.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<Shape>) => (done(e.data), w.terminate());
      w.onerror = () => (done(towerShape(n, rich)), w.terminate());
      w.postMessage({ n, rich });
    } catch {
      done(towerShape(n, rich));
    }
  });
}

type Plant = { mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; shade: THREE.ShaderMaterial; from: number; to: number; /** the side of the building, as a direction. The park has none */ side: THREE.Vector2 | null; leaves: number; /** its floors are in the picture */ inside: boolean };

/** The tower as a 3D model with real shadows of the evening sun. It draws only while something moves or `idle` turns it. */
export class TowerModel {
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(FOV, 1, 5, 900);
  private finish: Finish;
  private floors = Array.from({ length: 42 }, () => new THREE.Vector4(0, 0, 1, 1));
  /** the picture of the sun: how far everything is from it */
  private sunCam = new THREE.OrthographicCamera();
  private shadow: THREE.WebGLRenderTarget;
  private shadowFor = "";
  private solid: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private rail: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private solidShade: THREE.ShaderMaterial;
  private plants: Plant[] = [];
  private uniforms = {
    uFloor: { value: this.floors },
    uSun: { value: new THREE.Vector3(-0.93, 0.19, -0.2).normalize() },
    uSunCol: { value: new THREE.Vector3() },
    uSky: { value: new THREE.Vector3() },
    uBack: { value: new THREE.Vector3(0.026, 0.034, 0.048) },
    uEye: { value: new THREE.Vector3() },
    uNight: { value: 0 },
    uTime: { value: 0 },
    uFade: { value: new THREE.Vector4(-10, 200, 6, 0) },
    uShadow: { value: new THREE.Matrix4() },
    uShadowOn: { value: 1 },
    uSoft: { value: 0.09 },
    uGrow: { value: 1 },
    uAtlas: { value: 512 },
    tShadow: { value: null as THREE.Texture | null },
    tRooms: { value: null as THREE.Texture | null },
    tSky: { value: null as THREE.Texture | null },
    tStone: { value: null as THREE.Texture | null },
    tPave: { value: null as THREE.Texture | null },
    tWood: { value: null as THREE.Texture | null },
  };
  private want: Pose;
  private now: Now | null = null;
  /** turn that the visitor adds with the mouse or a finger */
  private hand = { turn: 0, speed: 0, held: false };
  private size = { w: 1, h: 1, ratio: 1 };
  private slow = 0;
  /** this computer was too slow for all points */
  private lowered = false;
  /** degrees a second when nobody touches it */
  idle = 2.2;
  calm = false;

  constructor(canvas: HTMLCanvasElement, private readonly small: boolean, pose: Pose, s: Shape, private readonly pictures: Pictures) {
    this.want = pose;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, depth: false, premultipliedAlpha: true, powerPreference: "high-performance" });
    this.gl.setClearColor(0, 0);
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.size.ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.finish = new Finish(this.gl, !small, this.size.ratio > 1.2 ? 2 : 4);
    const u = this.uniforms;
    u.tRooms.value = pictures.rooms;
    u.tSky.value = pictures.sky;
    u.tStone.value = pictures.stone;
    u.tPave.value = pictures.pave;
    u.tWood.value = pictures.wood;
    u.uAtlas.value = small ? 256 : 512;

    const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.shadow = new THREE.WebGLRenderTarget(small ? 1024 : 2048, small ? 2048 : 4096, { depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    u.tShadow.value = depth;

    const mat = (vertexShader: string, fragmentShader: string, more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, blending: THREE.NoBlending, ...more });
    const geometry = (m: Mesh) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(m.position, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3));
      g.setAttribute("aInfo", new THREE.BufferAttribute(m.info, 4));
      g.setAttribute("aOver", new THREE.BufferAttribute(m.over, 1));
      g.setIndex(new THREE.BufferAttribute(m.index, 1));
      return g;
    };
    this.solid = new THREE.Mesh(geometry(s.house), mat(S.TOWER_VERT, S.TOWER_FRAG));
    this.solidShade = mat(S.SHADE_VERT, S.SHADE_FRAG, { side: THREE.DoubleSide });
    this.rail = new THREE.Mesh(geometry(s.rail), mat(S.TOWER_VERT, S.RAIL_FRAG, { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.rail.renderOrder = 5;
    this.solid.frustumCulled = this.rail.frustumCulled = false;
    this.scene.add(this.solid, this.rail);

    const kinds: [Green, LeafShape, number][] = [
      [s.bush, cushion(small ? 34 : 64, 0.3), 0],
      [s.vine, curtain(small ? 5 : 7, small ? 9 : 15), 1],
      [s.crown, cushion(small ? 40 : 84, 0.2), 0],
    ];
    for (const [green, leaf, hang] of kinds) {
      const own = { ...u, uHang: { value: hang } };
      const see = new THREE.ShaderMaterial({ uniforms: own, vertexShader: S.LEAF_VERT, fragmentShader: S.LEAF_FRAG, side: THREE.DoubleSide, blending: THREE.NoBlending });
      const shade = new THREE.ShaderMaterial({ uniforms: own, vertexShader: S.LEAF_SHADE_VERT, fragmentShader: S.SHADE_FRAG, side: THREE.DoubleSide, blending: THREE.NoBlending });
      const many = green.at.length / 4;
      for (let k = 0; k < many; ) {
        const piece = green.piece[k];
        let end = k;
        while (end < many && green.piece[end] === piece) end++;
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute("position", leaf.position);
        g.setAttribute("normal", leaf.normal);
        g.setAttribute("aLeaf", leaf.leaf);
        g.setIndex(leaf.index);
        g.setAttribute("aAt", new THREE.InstancedBufferAttribute(green.at.slice(k * 4, end * 4), 4));
        g.setAttribute("aWho", new THREE.InstancedBufferAttribute(green.who.slice(k * 2, end * 2), 2));
        g.instanceCount = end - k;
        const mesh = new THREE.Mesh(g, see);
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        const [group, side] = [Math.floor(piece / SIDES), ((piece % SIDES) + 0.5) * ((Math.PI * 2) / SIDES)];
        this.plants.push({ mesh, shade, from: group * 5 - 4, to: group * 5, side: group ? new THREE.Vector2(Math.cos(side), Math.sin(side)) : null, leaves: leaf.index.count / 6, inside: true });
        k = end;
      }
    }
  }

  /** gets the graphics card ready without stopping the page */
  async warm() {
    Object.values(this.pictures).forEach((t) => this.gl.initTexture(t));
    this.gl.setRenderTarget(this.finish.main);
    await this.gl.compileAsync(this.scene, this.cam);
    this.gl.setRenderTarget(null);
  }
  pose(p: Pose) {
    this.want = p;
  }
  resize(w: number, h: number) {
    if (!w || !h) return;
    // as fine as the screen, but never more points than a graphics card can draw smoothly: a 4K or 8K screen gets the same picture, a little enlarged
    const top = Math.min(window.devicePixelRatio || 1, this.small ? 1.5 : 2, Math.sqrt(5.5e6 / (w * h)));
    this.size = { w, h, ratio: this.lowered ? Math.min(top, this.size.ratio) : top };
    this.gl.setPixelRatio(this.size.ratio);
    this.gl.setSize(w, h, false);
    this.finish.resize(Math.round(w * this.size.ratio), Math.round(h * this.size.ratio));
    this.cam.aspect = w / h;
  }
  /** the visitor turns the tower. part = part of the canvas width */
  grab(part: number, dt: number) {
    this.hand.held = true;
    this.hand.turn -= part * 150;
    this.hand.speed = (-part * 150) / Math.max(dt, 0.008);
  }
  letGo() {
    this.hand.held = false;
  }

  /** the numbers the pose asks for */
  private goal(): Now {
    const p = this.want;
    const [a, b] = p.floors;
    const open = p.open ?? 0;
    const [here, there] = p.light ?? [1, 0.12];
    const all = b - a >= FLOORS - 1;
    const n: Now = { up: new Float32Array(42), lit: new Float32Array(42), focus: new Float32Array(42), stand: new Float32Array(42), look: 0, span: p.span, turn: p.turn ?? -24, tilt: p.tilt ?? 6, sx: p.side?.[0] ?? 0, sy: p.side?.[1] ?? 0, night: p.night ?? 0, low: -10, high: 200 };
    const built = p.built ?? 41;
    for (let f = 0; f < 42; f++) {
      // the roof belongs to the top floor
      const inside = f >= a && (f <= b || (b === FLOORS && f > b));
      // the floors that are meant open like a drawer: a wide gap below and above them, small ones between
      n.up[f] = f < a ? 0 : open * 2.2 + (Math.min(f, b) - a) * open + (f > b ? open * 2.2 : 0);
      n.focus[f] = inside || all ? 1 : 0;
      n.lit[f] = p.one ? (f === p.one ? here : inside ? here * 0.28 : there) : inside || (all && f === 0) ? here : there;
      if (p.litTo !== undefined) n.lit[f] = Math.min(1, Math.max(0, p.litTo - f + 1)) * (here - there) + there;
      n.stand[f] = Math.min(1, Math.max(0, built - f + 1));
    }
    const mid = (floorY(a) + floorY(b + 1)) / 2 + n.up[a] + ((b - a) * open) / 2;
    n.look = p.look ?? mid;
    if (p.cut) [n.low, n.high] = [floorY(a) - p.cut, floorY(b + 1) + p.cut];
    return n;
  }

  /** one picture. Gives back false when nothing had to be drawn */
  frame(dt: number, time: number) {
    const g = this.goal();
    const first = !this.now;
    const n = (this.now ??= g);
    // everything glides to where it should be, the same on fast and slow screens
    const k = first || this.calm ? 1 : 1 - Math.exp(-dt * 3.1);
    const quick = first || this.calm ? 1 : 1 - Math.exp(-dt * 9);
    let far = 0;
    const to = (a: number, b: number, q = k) => ((far = Math.max(far, Math.abs(b - a))), a + (b - a) * q);
    for (let f = 0; f < 42; f++) {
      n.up[f] = to(n.up[f], g.up[f]);
      n.lit[f] = to(n.lit[f], g.lit[f]);
      n.focus[f] = to(n.focus[f], g.focus[f]);
      n.stand[f] = to(n.stand[f], g.stand[f], quick);
      this.floors[f].set(n.up[f], n.lit[f], n.focus[f], n.stand[f]);
    }
    for (const key of ["look", "span", "turn", "tilt", "sx", "sy", "night", "low", "high"] as const) n[key] = to(n[key], g[key]);
    const h = this.hand;
    if (!h.held) {
      h.turn += h.speed * dt;
      h.speed *= Math.exp(-dt * 2.4);
      if (!this.calm) h.turn += this.idle * dt;
    }
    if (this.calm && !first && far < 1e-3 && !h.held && Math.abs(h.speed) < 0.05) return false;
    this.draw(n, time);
    // a slow graphics card gets fewer points, not fewer pictures
    this.slow = this.slow * 0.94 + dt * 0.06;
    const low = Math.min(1, Math.sqrt(1.4e6 / (this.size.w * this.size.h)));
    if (this.slow > 0.025 && this.size.ratio > low * 1.01 && !first) {
      this.size.ratio = Math.max(low, this.size.ratio * 0.82);
      this.lowered = true;
      this.slow = 0.016;
      this.resize(this.size.w, this.size.h);
    }
    return true;
  }

  private draw(n: Now, time: number) {
    const u = this.uniforms;
    const night = n.night;
    u.uTime.value = this.calm ? 0 : time;
    u.uNight.value = night;
    u.uSunCol.value.set(2.3, 1.2, 0.6).multiplyScalar(1 - night).add(new THREE.Vector3(0.24, 0.33, 0.52).multiplyScalar(night));
    u.uSky.value.set(0.26, 0.31, 0.43).multiplyScalar(1 - night * 0.6);
    u.uFade.value.set(n.low, n.high, 9, 0);
    const { cam, size } = this;
    const aspect = size.w / size.h;
    const span = Math.max(n.span, WIDE / aspect / Math.max(0.35, 1 - Math.abs(n.sx)));
    const dist = span / 2 / Math.tan((FOV / 2) * RAD);
    const az = (n.turn + this.hand.turn) * RAD;
    const el = n.tilt * RAD;
    cam.position.set(Math.sin(az) * Math.cos(el) * dist, n.look + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    cam.position.y = Math.max(1.5, cam.position.y);
    cam.lookAt(0, n.look, 0);
    cam.near = Math.max(1, dist - 120);
    cam.far = dist + 220;
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] = -n.sx;
    cam.projectionMatrix.elements[9] = -n.sy;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld(true);
    u.uEye.value.copy(cam.position);

    // far away the leaves are smaller than a point of the screen: fewer of them, each a little larger
    const part = Math.min(1, Math.max(0.22, (size.h * size.ratio) / span / 30));
    u.uGrow.value = part ** -0.5;
    for (const p of this.plants) {
      const f = Math.min(41, Math.max(0, p.from));
      const [low, high] = p.to < 1 ? [0, 14] : [floorY(p.from) + n.up[f], floorY(p.to + 1) + n.up[Math.min(41, p.to)]];
      p.inside = high > n.low - 9 && low < n.high + 9 && n.stand[f] > 0.5;
      p.mesh.geometry.setDrawRange(0, Math.ceil(p.leaves * part) * 6);
    }
    this.sunlight(n);
    // plants on the far side of the building cannot be seen, but they throw shadows
    const eye = new THREE.Vector2(cam.position.x, cam.position.z).normalize();
    for (const p of this.plants) p.mesh.visible = p.inside && (!p.side || p.side.dot(eye) > -0.62);
    this.gl.setRenderTarget(this.finish.main);
    this.gl.clear();
    this.gl.render(this.scene, cam);
    this.finish.draw(cam, 1.0, this.calm ? 0 : time);
  }

  /** what the sun sees. Only taken again when floors have moved */
  private sunlight(n: Now) {
    const key = [...n.up, ...n.stand].map((v) => v.toFixed(2)).join() + n.low.toFixed(0) + n.high.toFixed(0);
    if (key === this.shadowFor) return;
    this.shadowFor = key;
    const c = this.sunCam;
    const sun = this.uniforms.uSun.value;
    const [low, high] = [Math.max(-2, n.low - 9), Math.min(floorY(41) + n.up[41] + 6, n.high + 12)];
    const mid = (low + high) / 2;
    c.position.set(sun.x * 200, mid + sun.y * 200, sun.z * 200);
    c.lookAt(0, mid, 0);
    // the park is wider than the tower
    const ground = low < 6;
    const half = ground ? 58 : 27;
    const up = ((high - low) / 2) * Math.hypot(sun.x, sun.z) + (ground ? 58 : 27) * sun.y;
    [c.left, c.right, c.bottom, c.top, c.near, c.far] = [-half, half, -up, up, 60, 340];
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
    this.uniforms.uShadow.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const see = this.plants.map((p) => p.mesh.material);
    const solid = this.solid.material;
    this.solid.material = this.solidShade;
    for (const p of this.plants) {
      p.mesh.material = p.shade;
      p.mesh.visible = p.inside;
    }
    this.rail.visible = false;
    this.uniforms.tShadow.value = null;
    this.gl.setRenderTarget(this.shadow);
    this.gl.clear();
    this.gl.render(this.scene, c);
    this.uniforms.tShadow.value = this.shadow.depthTexture;
    this.rail.visible = true;
    this.solid.material = solid;
    this.plants.forEach((p, i) => (p.mesh.material = see[i]));
  }

  /** the floor at a point of the canvas, 0 to 1 from the top left. 0 = beside the tower */
  floorAt(x: number, y: number) {
    if (!this.now) return 0;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.cam);
    const { origin: o, direction: d } = ray.ray;
    // the tower as a standing oval
    const [ax, az] = [21.5, 13.2];
    const [A, B, C] = [(d.x / ax) ** 2 + (d.z / az) ** 2, 2 * ((o.x * d.x) / ax ** 2 + (o.z * d.z) / az ** 2), (o.x / ax) ** 2 + (o.z / az) ** 2 - 1];
    const q = B * B - 4 * A * C;
    if (q < 0) return 0;
    const h = o.y + (d.y * (-B - Math.sqrt(q))) / (2 * A);
    for (let f = FLOORS; f >= 1; f--) if (h >= floorY(f) + this.now.up[f] - 0.42) return h > floorY(41) + this.now.up[41] + 3 ? 0 : f;
    return 0;
  }
  dispose() {
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
    [this.solidShade, ...this.plants.map((p) => p.shade)].forEach((m) => m.dispose());
    this.shadow.depthTexture?.dispose();
    this.shadow.dispose();
    Object.values(this.pictures).forEach((t) => t.dispose());
    this.finish.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}

type LeafShape = { position: THREE.BufferAttribute; normal: THREE.BufferAttribute; leaf: THREE.BufferAttribute; index: THREE.BufferAttribute };
/** builds leaves: each one is folded along its middle. where = its middle, out = the way it looks, dir = the way it points */
function leaves(list: { where: THREE.Vector3; out: THREE.Vector3; dir: THREE.Vector3; size: number; seed: number }[]): LeafShape {
  const [pos, nor, leaf, idx]: number[][] = [[], [], [], []];
  for (const { where, out, dir, size, seed } of list) {
    const side = new THREE.Vector3().crossVectors(dir, out).normalize();
    const face = new THREE.Vector3().crossVectors(side, dir).normalize();
    const s = pos.length / 3;
    const fold = 0.16 * size;
    for (const [along, wide, down, tilt] of [[-0.5, 0, 0, 0], [0.02, -0.3, fold, -0.45], [0.55, 0, 0.1 * size, 0], [0.02, 0.3, fold, 0.45]]) {
      const p = where.clone().addScaledVector(dir, along * size).addScaledVector(side, wide * size).addScaledVector(face, -down);
      const n = face.clone().addScaledVector(side, tilt).normalize();
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      leaf.push(where.x, where.y, where.z, seed);
    }
    idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  const f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n);
  return { position: f(pos, 3), normal: f(nor, 3), leaf: f(leaf, 4), index: new THREE.BufferAttribute(new Uint16Array(idx), 1) };
}
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
/** a round cushion of leaves, thick outside and with air inside */
function cushion(n: number, size: number) {
  const rnd = dice(11);
  return leaves(
    Array.from({ length: n }, (_, i) => {
      const [t, y] = [i * 2.39996 * 7, 1 - 1.7 * rnd()];
      const r = Math.sqrt(Math.max(0.02, 1 - y * y));
      const out = new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r).normalize();
      const dir = new THREE.Vector3(rnd() - 0.5, rnd() * 0.5 - 0.5, rnd() - 0.5).addScaledVector(out, 0.75).normalize();
      const look = out.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() * 0.9, rnd() - 0.5)).normalize();
      return { where: out.clone().multiplyScalar(0.45 + 0.5 * Math.sqrt(rnd())), out: look, dir, size: size * (0.75 + 0.6 * rnd()), seed: rnd() };
    }),
  );
}
/** ivy that hangs over the edge: strands of different length */
function curtain(strands: number, each: number) {
  const rnd = dice(23);
  const list: { at: number; where: THREE.Vector3; out: THREE.Vector3; dir: THREE.Vector3; size: number; seed: number }[] = [];
  for (let s = 0; s < strands; s++) {
    const [a, long] = [(s / strands) * Math.PI * 2 + rnd(), 0.4 + 0.6 * rnd()];
    const [x, z] = [Math.cos(a) * (0.3 + 0.7 * rnd()), Math.sin(a) * (0.3 + 0.7 * rnd())];
    for (let i = 0; i < each; i++) {
      const t = (i + 0.5 * rnd()) / each;
      const q = a + (i % 2 ? 1.1 : -1.1) + (rnd() - 0.5);
      const out = new THREE.Vector3(Math.cos(q), 0.35, Math.sin(q)).normalize();
      list.push({ at: rnd(), where: new THREE.Vector3(x + 0.12 * Math.cos(q), -t * long, z + 0.12 * Math.sin(q)), out, dir: new THREE.Vector3(Math.cos(q) * 0.5, -0.9, Math.sin(q) * 0.5).normalize(), size: 0.3 * (1.1 - 0.5 * t) * (0.8 + 0.4 * rnd()), seed: rnd() });
    }
  }
  // in mixed order, so that the first half of the list is a thinner curtain and not half of one
  return leaves(list.sort((a, b) => a.at - b.at));
}
