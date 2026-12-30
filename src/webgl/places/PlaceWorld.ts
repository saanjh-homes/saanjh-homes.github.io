import * as THREE from "three";
import { Streaks } from "./Streaks";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Car } from "@/data/cars";
import { bitmap } from "../world/bitmap";
import { Post } from "../world/post";
import { Size } from "../world/size";
import { CABIN, PAINT, cabinOf } from "./paint";
import * as S from "./shaders";
import type { Spot } from "./way";

type V3 = [number, number, number];
type U = Record<string, THREE.IUniform>;
type Far = "full" | "m" | "s";
type Parked = { car: Car["id"]; part: string; m: THREE.Matrix4; at: THREE.Vector3; lamps: number; /** moves with this platform, from this height */ on?: string; base?: number };
/** reflections of one part: one picture for each half of a long hall */
export type Probes = { a: V3; b?: V3; /** where the second one takes over, plan metres along y, and how softly */ split?: [number, number]; min: V3; max: V3 };
export type PlaceSpec = {
  /** folder in /world/places */
  id: string;
  parts: string[];
  /** height of the floor of each part, for the mirror */
  floors: Record<string, number>;
  probes: Record<string, Probes>;
  /** cars, their part comes from the height they stand at */
  cars?: boolean;
  /** which parts are seen from here */
  seen: (p: Spot, open: number, small: boolean) => string[];
  /** the calculated lights (names of the files), and how strong each one is by day and in the evening. A hall without windows has only lamps */
  lights: { name: string; day: V3; evening?: V3 }[];
  /** the garden outside: garden-afternoon.webp and garden-evening.webp in /world/places. With `evening` only the second one is loaded. `turn` = degrees to the right */
  view?: { gain: number; evening?: boolean; turn?: number; /** how much further away it stands (1 = as it was taken) and how many degrees higher, from this place */ away?: (p: Spot) => [number, number] };
  /** a mirror on the wall at this y of the plan, seen from the side with larger y, from x to x. Then the floor has no mirror */
  wall?: { y: number; from: number; to: number; /** the big window on the other side: its reflection is a real one while the visitor stands in front of it */ glass?: number };
  /** colours of the sky from the horizon up, and where they change */
  sky?: { colors: string[]; at: V3; gain: number };
  exposure?: number;
  bloom?: number;
};
type Info = { top: number; dyn: Record<string, V3>; tiles: string[]; size: Record<string, number>; cars?: [Car["id"], number, number, number, number][] };

const RAD = Math.PI / 180;
const ROOT = "/world/";
const v = <T,>(value: T) => ({ value });
/** Blender's axes to the ones of Three.js */
const to3 = ([x, y, z]: V3) => new THREE.Vector3(x, z, -y);
const boxOf = (p: Probes) => [new THREE.Vector3(p.min[0], p.min[2], -p.max[1]), new THREE.Vector3(p.max[0], p.max[2], -p.min[1])];

/** Layers: 0 = everybody, 1 = only the eye of the visitor, 2 = only mirrors and reflections (light copies of the cars) */
const [EYE_ONLY, MIRROR_ONLY] = [1, 2];

/** A hall under or beside the tower, with its calculated light, a polished floor, moving platforms and parked cars. */
export class PlaceWorld {
  readonly renderer: THREE.WebGLRenderer;
  readonly pose: Spot = { x: 0, y: 0, z: 2, yaw: 0, pitch: 0, fov: 60, shift: 0 };
  /** 0 = the wall on the garden side stands, 1 = cut open */
  open = 0;
  /** brightness, for the change between inside and outside */
  light = 1;
  /** 0 = afternoon, 1 = evening */
  mood = 0;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.08, 600);
  private readonly mirrorCam = new THREE.PerspectiveCamera();
  private readonly mirrorRT: THREE.WebGLRenderTarget | null;
  private readonly streaks = new Streaks();
  private readonly post: Post;
  private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private readonly shared: U;
  private readonly own = new Map<string, U>();
  private readonly groups = new Map<string, THREE.Group>();
  private readonly fronts: THREE.Object3D[] = [];
  private readonly dyn = new Map<string, { list: THREE.Object3D[]; at: THREE.Vector3 }>();
  private readonly mats: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly parked: Parked[] = [];
  private readonly fleets: { car: Car["id"]; part: string; far: Far; meshes: THREE.InstancedMesh[] }[] = [];
  private readonly shades: { mesh: THREE.Mesh; car: Parked }[] = [];
  private readonly shapes = new Map<string, Promise<{ skin: THREE.BufferGeometry; parts: THREE.BufferGeometry; cabin: THREE.Vector4 }>>();
  private readonly black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  private readonly dark = new THREE.WebGLCubeRenderTarget(1);
  private sky: THREE.Mesh | null = null;
  private info!: Info;
  private lodKey = "";
  private time = 0;
  private dirty = 3;
  private veil = 0;
  private readonly size: Size;
  private w = 2;
  private h = 2;
  private disposed = false;
  ready = false;
  calm = false;

  constructor(private readonly spec: PlaceSpec, private readonly o: { canvas: HTMLCanvasElement; small: boolean; onLost?: () => void }) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, powerPreference: "high-performance", stencil: false, depth: false }));
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    o.canvas.addEventListener("webglcontextlost", this.lost);
    this.post = new Post(r, !o.small);
    this.size = new Size(o.small);
    this.mirrorRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: o.small ? 0 : 4 });
    this.black.needsUpdate = true;
    this.shared = { tAlb: v(null), tNor: v(null), uInv: v([1]), tMirror: v(this.black), uRes: v(new THREE.Vector2(1, 1)), uMirrorOn: v(0), uFloor: v(0), uFine: v(o.small ? 0 : 1), uTop: v(1), uLight: v(spec.lights.map((l) => new THREE.Vector3(...l.day))), uMood: v(0), uWall: v(spec.wall ? 1 : 0), uPane: v(new THREE.Vector2()), uAway: v(new THREE.Vector2(1, 0)), uShow: v(1), uCap: v(9), uGlow: v(1), uLift: v(1) };
    this.camera.layers.enable(EYE_ONLY);
    this.mirrorCam.layers.enable(MIRROR_ONLY);
    const l = this.post.last.uniforms;
    l.uExposure.value = spec.exposure ?? 1;
    l.uBloom.value = spec.bloom ?? 0.13;
    l.uVignette.value = 0.26;
    l.tRoomA.value = l.tRoomB.value = this.dark.texture;
  }
  private lost = (e: Event) => {
    e.preventDefault();
    if (!this.disposed) this.o.onLost?.();
  };

  // ------------------------------------------------------------------ loading
  async start(onStep?: (part: number) => void) {
    const { id, parts } = this.spec;
    this.info = (await fetch(`${ROOT}places/${id}/place.json`).then((r) => r.json())) as Info;
    this.shared.uTop.value = this.info.top;
    this.shared.uInv.value = this.info.tiles.map((t) => 1 / (this.info.size[t] ?? 1));
    for (const p of parts) this.uniforms(p);
    const jobs = [this.tiles(), ...parts.map((p) => this.load(p)), ...(this.info.cars ? this.garage(this.info.cars) : [])];
    let done = 0;
    jobs.forEach((j) => void j.then(() => !this.disposed && onStep?.(++done / jobs.length)));
    await Promise.all(jobs);
    if (this.disposed) return;
    if (this.spec.sky) this.makeSky(this.spec.sky);
    if (this.spec.view) await this.makeView(this.spec.view);
    if (this.disposed) return;
    this.shade();
    // the graphics card gets its programs ready first, so the first picture does not stutter
    this.groups.forEach((g) => (g.visible = true));
    await this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
    if (this.disposed) return;
    for (const p of parts) if (this.spec.probes[p]) this.probe(p);
    this.ready = true;
    this.touch(4);
  }
  private uniforms(part: string): U {
    let u = this.own.get(part);
    if (u) return u;
    const p = this.spec.probes[part];
    const [min, max] = p ? boxOf(p) : [new THREE.Vector3(-1e3, -1e3, -1e3), new THREE.Vector3(1e3, 1e3, 1e3)];
    u = { ...this.shared, uFloor: v(this.spec.floors[part] ?? -999), tLightA: v(this.black), tLightB: v(this.black), tLightC: v(this.black), tEnvA: v(this.dark.texture), tEnvB: v(this.dark.texture), uProbeA: v(p ? to3(p.a) : new THREE.Vector3()), uProbeB: v(p?.b ? to3(p.b) : new THREE.Vector3()), uBoxMin: v(min), uBoxMax: v(max), uSplit: v(new THREE.Vector2(-(p?.split?.[0] ?? 0), p?.b ? (p.split?.[1] ?? 2) : 0)), uEnvOn: v(0), uEnvMax: v(Math.log2(this.cubeSize)) };
    this.own.set(part, u);
    return u;
  }
  private get cubeSize() {
    return this.o.small ? 128 : 512;
  }
  private make(vert: string, frag: string, u: U, p: THREE.ShaderMaterialParameters = {}) {
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: `out vec4 outColor;\n${frag}`, uniforms: u, toneMapped: false, ...p });
    this.mats.push(m);
    return m;
  }

  private async tiles() {
    const s = this.o.small ? 512 : 1024;
    const names = this.info.tiles;
    const layer = async (kind: "c" | "n", size: number) => {
      const data = new Uint8Array(size * size * 4 * names.length);
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const g = c.getContext("2d", { willReadFrequently: true })!;
      await Promise.all(
        names.map(async (n, i) => {
          const at = i * size * size * 4;
          // "plain" = no picture: middle grey, flat
          if (n === "plain") return void data.fill(kind === "c" ? 188 : 128, at, at + size * size * 4);
          const b = await bitmap(`${ROOT}tiles/${n}-${kind}.webp`);
          g.globalCompositeOperation = "copy";
          g.drawImage(b, 0, 0, size, size);
          data.set(g.getImageData(0, 0, size, size).data, at);
          b.close();
        }),
      );
      const t = new THREE.DataArrayTexture(data, size, size, names.length);
      t.colorSpace = kind === "c" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = Math.min(this.o.small ? 4 : 12, this.renderer.capabilities.getMaxAnisotropy());
      t.needsUpdate = true;
      this.textures.push(t);
      return t;
    };
    const [a, n] = await Promise.all([layer("c", s), layer("n", s / 2)]);
    if (this.disposed) return [a, n].forEach((t) => t.dispose());
    this.shared.tAlb.value = a;
    this.shared.tNor.value = n;
  }

  private async load(part: string) {
    const dir = `${ROOT}places/${this.spec.id}/`;
    const sheet = async (name: string) => {
      const t = new THREE.Texture(await bitmap(`${dir}light/${part}-${name}${this.o.small ? "-m" : ""}.webp`));
      t.flipY = false;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = 4;
      t.needsUpdate = true;
      this.textures.push(t);
      return t;
    };
    const [g, ...sheets] = await Promise.all([this.loader.loadAsync(`${dir}${part}.glb`), ...this.spec.lights.map((l) => sheet(l.name))]);
    if (this.disposed) return;
    const u = this.uniforms(part);
    sheets.forEach((t, i) => (u[`tLight${"ABC"[i]}`].value = t));
    const defines: Record<string, number> = { TILES: this.info.tiles.length, LIME: this.info.tiles.indexOf("limewash"), LIGHTS: this.spec.lights.length };
    const group = new THREE.Group();
    const have = new Map<string, THREE.ShaderMaterial>();
    const material = (kind: string, over: number) => {
      const key = kind + over;
      let m = have.get(key);
      if (m) return m;
      const lift = over ? { polygonOffset: true, polygonOffsetFactor: -over, polygonOffsetUnits: -over * 3 } : {};
      if (kind === "glow") m = this.make(S.GLOW_VERT, S.GLOW_FRAG, u, { side: THREE.DoubleSide });
      else if (kind === "glass") m = this.make(S.GLASS_VERT, S.GLASS_FRAG, u, { transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true });
      else m = this.make(S.MAIN_VERT, S.MAIN_FRAG, u, { side: THREE.DoubleSide, defines: kind === "dots" ? { ...defines, DOTS: 1 } : defines, ...lift });
      have.set(key, m);
      return m;
    };
    g.scene.updateMatrixWorld(true);
    const list: THREE.Mesh[] = [];
    g.scene.traverse((n) => (n as THREE.Mesh).isMesh && list.push(n as THREE.Mesh));
    for (const m of list) {
      const [kind, flag, dyn] = (m.material as THREE.Material).name.split("|");
      (m.material as THREE.Material).dispose();
      const mesh = new THREE.Mesh(m.geometry, material(kind, Number(flag.replace(/\D/g, "") || 0)));
      mesh.applyMatrix4(m.matrixWorld);
      mesh.name = kind;
      if (kind === "glass") mesh.renderOrder = 10;
      if (flag.includes("s")) mesh.layers.set(EYE_ONLY);
      if (flag.includes("f")) this.fronts.push(mesh);
      if (dyn) {
        const d = this.dyn.get(dyn) ?? { list: [], at: mesh.position.clone() };
        d.list.push(mesh);
        this.dyn.set(dyn, d);
      }
      group.add(mesh);
    }
    group.visible = false;
    this.groups.set(part, group);
    this.scene.add(group);
  }

  // ------------------------------------------------------------------ cars
  private shape(car: Car["id"], far: Far) {
    const key = `${car}${far === "full" ? "" : `-${far}`}`;
    let p = this.shapes.get(key);
    if (!p) {
      p = this.loader.loadAsync(`/models/${key}.glb`).then((g) => {
        const out: Record<string, THREE.BufferGeometry> = {};
        g.scene.traverse((x) => {
          const m = x as THREE.Mesh;
          if (!m.isMesh) return;
          (m.material as THREE.Material).dispose();
          out[(m.name || m.parent?.name || "").startsWith("skin") ? "skin" : "parts"] = m.geometry;
        });
        return { skin: out.skin, parts: out.parts, cabin: cabinOf(g.scene) };
      });
      this.shapes.set(key, p);
    }
    return p;
  }
  /** all cars of the house. Each kind stands there in three weights: next to the visitor, some metres away, and far away or in the mirror of the floor */
  private garage(list: NonNullable<Info["cars"]>) {
    const parts = Object.entries(this.spec.floors);
    for (const [car, x, y, z, a] of list) {
      const part = parts.reduce((p, q) => (Math.abs(q[1] - z) < Math.abs(p[1] - z) ? q : p))[0];
      // the models look the other way than Blender's angle
      const m = new THREE.Matrix4().makeRotationY(a).scale(new THREE.Vector3(3, 3, 3)).setPosition(x, z, -y);
      const onLift = Math.abs(y) < 1 && Math.abs(x) > 10 && Math.abs(x) < 18;
      this.parked.push({ car, part, m, at: new THREE.Vector3(x, z, -y), lamps: 0, on: onLift ? (x > 0 ? "platR" : "platL") : undefined });
    }
    const kinds = [...new Set(list.map((c) => c[0]))];
    return kinds.flatMap((car) => (["m", "s"] as Far[]).map((far) => this.fleet(car, far)));
  }
  private async fleet(car: Car["id"], far: Far) {
    if (this.fleets.some((f) => f.car === car && f.far === far)) return;
    const { skin, parts, cabin } = await this.shape(car, far);
    if (this.disposed) return;
    const paint = PAINT[car];
    const f = new THREE.Color(paint.flake);
    for (const part of new Set(this.parked.filter((p) => p.car === car).map((p) => p.part))) {
      const mine = this.parked.filter((p) => p.car === car && p.part === part);
      const u: U = { ...this.uniforms(part), uCabin: v(cabin), uRear: v(car === "suv" ? cabin.x + 1 : 0), uPaintA: v(new THREE.Color(paint.a)), uPaintB: v(new THREE.Color(paint.b)), uPaint: v(new THREE.Vector2(paint.rough, paint.metal)), uFlake: v(new THREE.Vector4(f.r, f.g, f.b, paint.amount)) };
      const mats = [this.make(S.SKIN_VERT, S.skinFrag(CABIN), u, { side: THREE.DoubleSide, defines: car === "suv" ? { SUV: 1 } : {} }), this.make(S.PARTS_VERT, S.PARTS_FRAG, u, { side: THREE.DoubleSide })];
      const group = this.carGroup(part);
      const build = (use: Far, layer: number) => {
        const meshes = [skin, parts].map((g, i) => {
          const mesh = new THREE.InstancedMesh(g, mats[i], mine.length);
          mesh.setColorAt(0, new THREE.Color(0, 0, 0));
          mesh.count = 0;
          mesh.frustumCulled = false;
          mesh.layers.set(layer);
          group.add(mesh);
          return mesh;
        });
        this.fleets.push({ car, part, far: use, meshes });
        return meshes;
      };
      build(far, EYE_ONLY);
      if (far === "s") {
        const meshes = build("s", MIRROR_ONLY);
        this.fleets.pop();
        this.mirrored.push({ car, part, meshes });
      }
    }
    this.lodKey = "";
    this.touch(2);
  }
  private readonly mirrored: { car: Car["id"]; part: string; meshes: THREE.InstancedMesh[] }[] = [];
  private readonly carGroups = new Map<string, THREE.Group>();
  private carGroup(part: string) {
    let g = this.carGroups.get(part);
    if (!g) {
      g = new THREE.Group();
      this.carGroups.set(part, g);
      this.scene.add(g);
    }
    return g;
  }
  /** a shadow under the cars that ride up and down: the light under all others is calculated */
  private shade() {
    for (const p of this.parked.filter((q) => q.on)) {
      const t = new THREE.TextureLoader().load(`/models/${p.car}-shadow.webp`, () => this.touch(2));
      this.textures.push(t);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.6), this.make(S.SHADE_VERT, S.SHADE_FRAG, { tShade: v(t) }, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 2;
      this.shades.push({ mesh, car: p });
      this.carGroup(p.part).add(mesh);
    }
  }
  /** which car is drawn how finely */
  private lods() {
    const eye = this.camera.position;
    const near = this.o.small ? 5 : 7.5;
    const pick = this.parked.map((p) => {
      const d = p.at.distanceTo(eye);
      const best: Far[] = d < near ? ["full", "m", "s"] : d < 19 ? ["m", "s"] : ["s"];
      return best.find((f) => this.fleets.some((q) => q.car === p.car && q.far === f)) ?? "s";
    });
    // the finest car comes only when somebody stands in front of it
    this.parked.forEach((p, i) => {
      if (this.o.small || pick[i] === "full" || p.at.distanceTo(eye) > near + 5 || !this.ready || this.wanted.has(p.car)) return;
      this.wanted.add(p.car);
      void this.fleet(p.car, "full").catch(() => undefined);
    });
    const key = pick.join() + this.parked.map((p) => `${p.at.y.toFixed(3)}${p.lamps.toFixed(2)}`).join();
    if (key === this.lodKey) return;
    this.lodKey = key;
    const c = new THREE.Color();
    const put = (meshes: THREE.InstancedMesh[], who: Parked[]) =>
      meshes.forEach((m) => {
        who.forEach((p, i) => {
          m.setMatrixAt(i, p.m);
          m.setColorAt(i, c.setRGB(p.lamps, 0, 0));
        });
        m.count = who.length;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
    for (const f of this.fleets) put(f.meshes, this.parked.filter((p, i) => p.car === f.car && p.part === f.part && pick[i] === f.far));
    for (const f of this.mirrored) put(f.meshes, this.parked.filter((p) => p.car === f.car && p.part === f.part));
  }
  private readonly wanted = new Set<string>();
  /** the head and tail lamps of one parked car, 0 to 1 */
  lamps(at: [number, number], part: string, on: number) {
    const p = this.parked.find((q) => q.part === part && Math.hypot(q.at.x - at[0], q.at.z + at[1]) < 1.6);
    if (p && Math.abs(p.lamps - on) > 0.001) {
      p.lamps = on;
      this.touch(2);
    }
  }

  /** a door or a platform, metres away from its first place (plan axes) */
  shift(id: string, x: number, y: number, z: number) {
    const d = this.dyn.get(id);
    if (!d) return;
    const [a, b, c] = [d.at.x + x, d.at.y + z, d.at.z - y];
    const p = d.list[0].position;
    if (Math.abs(p.x - a) + Math.abs(p.y - b) + Math.abs(p.z - c) < 1e-4) return;
    d.list.forEach((m) => m.position.set(a, b, c));
    for (const s of this.parked) if (s.on === id) {
      const base = (s.base ??= s.at.y);
      s.at.y = base + z;
      s.m.setPosition(s.at);
    }
    this.touch(2);
  }

  // ------------------------------------------------------------------ reflections
  private probe(part: string) {
    const p = this.spec.probes[part];
    const u = this.uniforms(part);
    const was = new Map([...this.groups].map(([k, g]) => [k, g.visible]));
    this.show([part]);
    this.fronts.forEach((f) => (f.visible = true));
    if (this.sky) this.sky.visible = !this.spec.cars;
    this.lodKey = "";
    this.lods();
    this.shared.uMirrorOn.value = 0;
    this.shared.uCap.value = 400;
    const evening = !p.b && this.spec.lights.some((l) => l.evening);
    const spots = p.b ? [p.a, p.b] : evening ? [p.a, p.a] : [p.a];
    // twice: the second time glass, bronze and paint already have something to reflect
    const rough = this.cubes(spots.length, this.cubeSize >> 2);
    const fine = this.cubes(spots.length, this.cubeSize);
    u.uEnvMax.value = Math.log2(this.cubeSize >> 2);
    for (const rts of [rough, fine]) {
      rts.forEach((rt, i) => {
        const c = new THREE.CubeCamera(0.05, 400, rt);
        c.children.forEach((k) => k.layers.enable(MIRROR_ONLY));
        c.position.copy(to3(spots[i]));
        this.scene.add(c);
        if (evening) this.lighten(i);
        c.updateMatrixWorld(true);
        c.update(this.renderer, this.scene);
        this.scene.remove(c);
      });
      u.tEnvA.value = rts[0].texture;
      u.tEnvB.value = (rts[1] ?? rts[0]).texture;
      u.uEnvOn.value = 1;
    }
    rough.forEach((c) => c.dispose());
    this.keep.push(...fine);
    u.uEnvMax.value = Math.log2(this.cubeSize);
    this.shared.uCap.value = 9;
    if (this.sky) this.sky.visible = true;
    this.groups.forEach((g, k) => (g.visible = was.get(k) ?? false));
    this.renderer.setRenderTarget(null);
  }
  private readonly keep: THREE.WebGLCubeRenderTarget[] = [];
  private cubes(n: number, size: number) {
    return Array.from({ length: n }, () => new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  }
  private makeSky(s: NonNullable<PlaceSpec["sky"]>) {
    const u: U = { uSky: v(s.colors.map((c) => new THREE.Color(c))), uAt: v(new THREE.Vector3(...s.at)), uSkyGain: v(s.gain) };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), this.make(S.SKY_VERT, S.SKY_FRAG, u, { side: THREE.DoubleSide, depthWrite: false }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 5;
    this.scene.add(this.sky);
  }

  // ------------------------------------------------------------------ picture
  touch(n = 1) {
    this.dirty = Math.max(this.dirty, n);
  }
  resize(w: number, h: number) {
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    const { ratio, out, size: [a, b] } = this.size.fit(w, h);
    const c = this.renderer.domElement;
    // a new size makes the canvas empty for a moment: only when it is really another one
    if (c.width !== out[0] || c.height !== out[1]) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(w, h, false);
    }
    this.post.resize(a, b, ...out);
    const m = this.spec.wall ? (this.o.small ? 1.4 : 1) : this.o.small ? 2.6 : 2;
    this.mirrorRT?.setSize(Math.round(a / m), Math.round(b / m));
    this.streaks.size(Math.round(a / m), Math.round(b / m));
    this.veil = 0;
    (this.shared.uRes.value as THREE.Vector2).set(a, b);
    this.touch(2);
  }
  get aspect() {
    return this.w / this.h;
  }
  private placeCamera() {
    const c = this.camera;
    const p = this.pose;
    const a = this.w / this.h;
    // on upright screens the picture keeps its width of view, not its height
    c.fov = a < 1.25 ? Math.min(82, (2 * Math.atan(Math.tan((p.fov * RAD) / 2) * Math.min(1.45, 1.25 / a) ** 0.62)) / RAD) : p.fov;
    c.aspect = a;
    c.position.set(p.x, p.z, -p.y);
    const cp = Math.cos(p.pitch * RAD);
    c.lookAt(p.x + Math.cos(p.yaw * RAD) * cp, p.z + Math.sin(p.pitch * RAD), -(p.y + Math.sin(p.yaw * RAD) * cp));
    c.updateProjectionMatrix();
    if (p.shift) {
      c.projectionMatrix.elements[9] -= p.shift;
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    }
    c.updateMatrixWorld(true);
  }
  private async makeView({ gain, evening, turn = 0 }: NonNullable<PlaceSpec["view"]>) {
    const pictures = (evening ? ["evening"] : ["afternoon", "evening"]).map(async (n) => {
      const t = new THREE.Texture(await bitmap(`${ROOT}places/garden-${n}${this.o.small ? "-m" : ""}.webp`));
      t.flipY = false;
      t.minFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      t.needsUpdate = true;
      this.textures.push(t);
      return t;
    });
    const [day, eve = day] = await Promise.all(pictures);
    if (this.disposed) return;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), this.make(S.SKY_VERT, S.VIEW_FRAG, { tDay: v(day), tEve: v(eve), uMood: this.shared.uMood, uViewGain: v(gain), uTurn: v(turn * RAD), uAway: this.shared.uAway }, { side: THREE.DoubleSide, depthWrite: false }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 5;
    this.scene.add(this.sky);
  }
  /** the lights at this time of day */
  private lighten(k: number) {
    this.shared.uMood.value = k;
    this.spec.lights.forEach((l, i) => (this.shared.uLight.value as THREE.Vector3[])[i].fromArray(l.day).lerp(new THREE.Vector3(...(l.evening ?? l.day)), k));
  }
  private show(parts: string[]) {
    this.groups.forEach((g, k) => (g.visible = parts.includes(k)));
    this.carGroups.forEach((g, k) => (g.visible = parts.includes(k)));
  }
  /** the picture of the floor: the hall seen from below, upside down */
  private mirror(dt: number) {
    const u = this.shared;
    u.uMirrorOn.value = 0;
    const rt = this.mirrorRT;
    if (this.spec.wall) return this.wall(this.spec.wall);
    if (!rt || this.open > 0.5) return void (this.mirrored01 = 0);
    const z = this.pose.z;
    const floors = Object.values(this.spec.floors).filter((f) => f < z - 0.12);
    const floor = floors.length ? Math.max(...floors) : null;
    if (floor === null || z - floor > 2.9) return void (this.mirrored01 = 0);
    this.turnOver(new THREE.Plane(new THREE.Vector3(0, 1, 0), -floor), 0.004);
    const m = this.mirrorCam;
    u.tMirror.value = this.black;
    u.uCap.value = 90;
    this.renderer.setRenderTarget(rt);
    this.renderer.setClearColor(0, 0);
    this.renderer.clear();
    this.renderer.render(this.scene, m);
    u.uCap.value = 9;
    this.streaks.run(this.renderer, rt.texture);
    u.tMirror.value = this.streaks.texture;
    // it comes softly, so that nothing jumps when the visitor arrives on another level
    this.mirrored01 = Math.min(1, this.mirrored01 + dt * 1.6);
    if (this.mirrored01 < 1) this.touch();
    u.uMirrorOn.value = this.mirrored01;
  }
  private mirrored01 = 0;

  /** puts the second camera behind a mirror. Nothing from behind the mirror may come into its picture: the near plane lies in it */
  private turnOver(mirror: THREE.Plane, inset: number) {
    const c = this.camera;
    const m = this.mirrorCam;
    const { x, y, z } = mirror.normal;
    const w = mirror.constant;
    m.copy(c, false);
    m.layers.set(0);
    m.layers.enable(this.spec.wall ? EYE_ONLY : MIRROR_ONLY);
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
    m.matrixWorld.copy(new THREE.Matrix4().set(1 - 2 * x * x, -2 * x * y, -2 * x * z, -2 * x * w, -2 * x * y, 1 - 2 * y * y, -2 * y * z, -2 * y * w, -2 * x * z, -2 * y * z, 1 - 2 * z * z, -2 * z * w, 0, 0, 0, 1)).multiply(c.matrixWorld);
    m.matrixWorldInverse.copy(m.matrixWorld).invert();
    m.projectionMatrix.copy(c.projectionMatrix);
    const plane = new THREE.Plane(mirror.normal.clone(), w - inset).applyMatrix4(m.matrixWorldInverse);
    const e = m.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(plane.normal.x) + e[8]) / e[0], (Math.sign(plane.normal.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    const cut = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    cut.multiplyScalar(2 / cut.dot(q));
    [e[2], e[6], e[10], e[14]] = [cut.x, cut.y, cut.z + 1, cut.w];
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
  }
  /** a mirror on the wall: the whole room once more, only when it can be seen */
  private wall({ y, from, to, glass }: NonNullable<PlaceSpec["wall"]>) {
    const c = this.camera;
    const box = new THREE.Box3(new THREE.Vector3(from, 0, -y - 0.01), new THREE.Vector3(to, 3, -y + 0.01));
    const sight = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    const inSight = sight.intersectsBox(box);
    // the closer the visitor faces the window, the more of its true reflection. It is gone before the mirror comes into sight
    const facing = glass === undefined || inSight ? 0 : THREE.MathUtils.smoothstep(-c.getWorldDirection(new THREE.Vector3()).z, 0.62, 0.82);
    const pane = this.shared.uPane.value as THREE.Vector2;
    pane.set(0, -(glass ?? 0));
    if (!this.mirrorRT || !(inSight || facing)) return;
    this.turnOver(inSight ? new THREE.Plane(new THREE.Vector3(0, 0, -1), -y) : new THREE.Plane(new THREE.Vector3(0, 0, 1), glass), 0.002);
    this.shared.tMirror.value = this.black;
    this.shared.uWall.value = 0;
    this.renderer.setRenderTarget(this.mirrorRT);
    this.renderer.setClearColor(0, 1);
    this.renderer.clear();
    this.renderer.render(this.scene, this.mirrorCam);
    this.shared.uWall.value = 1;
    pane.x = facing;
    this.shared.tMirror.value = this.mirrorRT.texture;
  }
  /** the next picture comes softly over the one on screen now */
  dissolve() {
    if (!this.time || !this.ready) return;
    this.post.keep();
    this.veil = 1;
    this.touch(2);
  }
  /** draws only when something moved */
  frame(dt: number, moving: boolean) {
    if (!this.ready || this.disposed) return false;
    this.time += dt;
    // standing still, a few more pictures are added together until every edge is clean. Then nothing is drawn any more
    if (moving || this.dirty || this.veil) this.rest = 0;
    else if (++this.rest > (this.o.small ? 2 : 80)) return false;
    this.dirty = Math.max(0, this.dirty - 1);
    this.placeCamera();
    this.show(this.spec.seen(this.pose, this.open, this.o.small));
    this.fronts.forEach((f) => (f.visible = this.open < 0.5));
    if (this.sky) this.sky.visible = this.open > 0.001 || !this.spec.cars;
    this.lighten(this.mood);
    const away = this.spec.view?.away?.(this.pose);
    if (away) (this.shared.uAway.value as THREE.Vector2).set(away[0], away[1] * RAD);
    this.shades.forEach(({ mesh, car }) => mesh.position.set(car.at.x, car.at.y + 0.004, car.at.z));
    this.shades.forEach(({ mesh, car }) => (mesh.rotation.z = Math.atan2(-car.m.elements[2], car.m.elements[0])));
    this.lods();
    // seen from the garden no level has its mirror: there the floor shines less
    this.shared.uShow.value = this.open > 0.5 ? 0.4 : 1;
    this.mirror(dt);
    this.post.last.uniforms.uExposure.value = (this.spec.exposure ?? 1) * this.light;
    const move = this.post.shift(!moving && !this.veil);
    if (move) {
      const e = this.camera.projectionMatrix.elements;
      e[8] += (2 * move[0]) / this.post.main.width;
      e[9] += (2 * move[1]) / this.post.main.height;
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    }
    const r = this.renderer;
    r.setRenderTarget(this.post.take(!!move && this.post.gathering));
    r.setClearColor(0x05070a, 1);
    r.clear();
    r.render(this.scene, this.camera);
    this.post.contact(this.camera, 0.7);
    this.post.finish({ x: 0, y: 0, on: 0 }, this.time, move ? 40 : 0, move ?? undefined);
    if (this.veil > 0) {
      this.veil = Math.max(0, this.veil - dt / 1.1);
      this.post.veil(this.veil * this.veil * (3 - 2 * this.veil));
    }
    return true;
  }
  private rest = 0;
  /** slower computers get fewer points, not less light */
  measure(ms: number) {
    if (!this.veil && this.size.measure(ms)) this.resize(this.w, this.h);
  }

  dispose() {
    this.disposed = true;
    this.renderer.domElement.removeEventListener("webglcontextlost", this.lost);
    this.scene.traverse((n) => {
      (n as THREE.Mesh).geometry?.dispose();
      if (n instanceof THREE.InstancedMesh) n.dispose();
    });
    this.mats.forEach((m) => m.dispose());
    this.textures.forEach((t) => {
      (t.image as ImageBitmap | undefined)?.close?.();
      t.dispose();
    });
    [...this.keep, this.dark].forEach((c) => c.dispose());
    this.black.dispose();
    this.mirrorRT?.dispose();
    this.streaks.dispose();
    this.post.dispose();
    this.renderer.dispose();
    const { renderer } = this;
    // give the graphics memory back at once when the page is left for good
    setTimeout(() => !renderer.domElement.isConnected && renderer.forceContextLoss(), 0);
  }
}
/** names of the light sheets of each place, in the order of `lights` */
