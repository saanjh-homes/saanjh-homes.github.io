import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { MADE, bitmap } from "./bitmap";
import { bring, strips } from "./bring";
import { Chores } from "./chores";
import type { Weights } from "@/webgl/looks";
import { glideLight, worldLight, type WorldLight } from "./light";
import { Picture, type Place, behindMaterial, dropGrids, floorBase, type Sheet, type Shot, strength } from "./pictures";
import { Post } from "./post";
import { Size } from "./size";
import { Tiles } from "./tiles";
import { coreCap, floorsBelow } from "./below";
import { falling } from "./falling";
import { hasPools, homeOf, type HomeKey } from "@/data/floors";
import { HOMES } from "./homes";
import { lifeOutside } from "./life";
import { BOXES, HEIGHT, PROBES, roomAt, seenFrom, type RoomKey } from "./rooms";
import { RIDGE } from "./ridge";
import * as S from "./shaders";

/** x, y in plan metres, z above the floor. `frame` = a cut-out that is not centred, for the camera of the homepage picture */
export type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; fov: number; frame?: [number, number, number, number] | null };
/** what is on screen: the 3D home, or a finished picture with depth */
export type Layer = "home3d" | (string & {});
type Atlas = "shell" | "panel" | "terrace" | "inside";
const SUNS = ["sunM", "sunA", "sunE"] as const;
/** rooms without a window of their own: their lamps are on in the daytime too, but softer than at night */
const INNER: Partial<Record<RoomKey, number>> = { dress: 0.62, north: 0.58, west: 0.58, cinema: 0.55, gallery: 0.34 };
const VIEWS = ["morning", "afternoon", "evening", "night"] as const;
/** the weather in the 3D home, all from 0 to 1 */
export type Sky = { clouds: number; rain: number; snow: number; fog: number; bolt: number };
const CLEAR: Sky = { clouds: 0, rain: 0, snow: 0, fog: 0, bolt: 0 };
/** colour of a closed cover of clouds: morning, afternoon, evening, night */
const COVER = [[0.62, 0.66, 0.72], [0.74, 0.78, 0.84], [0.27, 0.265, 0.315], [0.016, 0.02, 0.03]] as const;
const ROOT = "/world/";
const RAD = Math.PI / 180;

type U = Record<string, THREE.IUniform>;
/** the line of the mountains as a small picture: upper half town, lower half lake */
function ridgeLine() {
  const row = (hex: string) => hex.match(/../g)!.flatMap((h) => [parseInt(h, 16), 0, 0, 255]);
  const t = new THREE.DataTexture(new Uint8Array([...row(RIDGE.lake), ...row(RIDGE.town)]), RIDGE.lake.length / 2, 2);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * The home of a floor as a real 3D place. Every group of floors has its own interior, see homes.ts. The light in it was calculated in Blender, one sheet for each sun, the sky and the lamps,
 * so every hour of the day is a mix of real light, not a colour filter.
 */
export class HomeWorld {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1.6, 0.06, 3000);
  readonly post: Post;
  private readonly rooms = new Map<RoomKey, THREE.Group>();
  private readonly loading = new Map<RoomKey, Promise<void>>();
  private readonly sheets = new Map<string, THREE.Texture>();
  private readonly sheetLoad = new Map<string, Promise<void>>();
  private readonly views = new Map<string, THREE.Texture>();
  /** reflections of the rooms. side = which of the six sides comes next, coming = the light they are taken in */
  private readonly probes = new Map<RoomKey, { rt: THREE.WebGLCubeRenderTarget; key: string; coming: string; side: number; cam: THREE.CubeCamera }>();
  /** what the graphics card has to get ready, in small pieces */
  private readonly chores = new Chores();
  private readonly tilePics = new Tiles();
  private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private readonly black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  private readonly blackCube = new THREE.WebGLCubeRenderTarget(1);
  private readonly shared: U;
  private readonly atlasU = new Map<Atlas, U>();
  private readonly roomU = new Map<RoomKey, U>();
  private readonly mirrorRT: THREE.WebGLRenderTarget | null;
  private readonly mirrorCam = new THREE.PerspectiveCamera();
  private readonly mats: THREE.Material[] = [];
  /** materials of the interior that stands now */
  private readonly own: THREE.Material[] = [];
  /** one material of every kind stays for good: with the last one its program would go, and the next interior had to wait for a new one */
  private readonly kept = new Map<string, THREE.Material>();
  /** tiny pictures of the same kind as the real ones: what is new gets drawn here first */
  private readonly fitting: THREE.WebGLRenderTarget[];
  private home: HomeKey;
  /** counts the interiors: what was asked for by an older one is thrown away when it arrives */
  private turn = 0;
  private shell: Promise<unknown> | null = null;
  private started = false;
  /** called when another interior moves in, and again when it stands */
  onHome?: (home: HomeKey, stands: boolean) => void;
  private readonly glass: THREE.Mesh[] = [];
  private readonly plants = new THREE.Group();
  private leafTex: THREE.Texture | null = null;
  private readonly pictures = new Map<string, { pic: Picture; load: Promise<void> }>();
  /** all pictures of a flight lie in here, the layers are chosen for every picture of the page */
  private readonly trip = new THREE.Scene();
  private readonly pictureTex = new Map<string, Promise<THREE.Texture>>();
  private layers: { real: number; pictures: Sheet[] } = { real: 1, pictures: [] };
  /** 1 = the visitor steps out into the open air: the eyes get used to the brighter light */
  air = 0;
  /** speed blur towards the middle of the picture, 0 to 1 */
  dash = 0;
  private tower: THREE.Mesh | null = null;
  private core: THREE.Mesh | null = null;
  private readonly life: THREE.Group;
  private readonly drops: ReturnType<typeof falling>;
  private sky: Sky;
  private skyTo: Sky;
  /** seconds to the next lightning, and what is left of the last one */
  private bolt = { next: 4, on: 0 };
  /** no lightning for visitors who asked for less movement */
  calm = false;
  /** height of the chosen floor above the ground */
  base = floorBase(18);
  /** the floor it stands on */
  floor = 18;
  /** the glass pools on the terrace, wanted and shown */
  private pools = true;
  private poolsNow = true;
  private view!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private now: WorldLight;
  private target: WorldLight;
  private pair: [number, number] = [2, 1];
  private room: RoomKey = "great";
  /** 0 = eyes used to the rooms, 1 = used to the open air */
  private eye = 0;
  private readonly gainIn = new THREE.Vector3(1, 1, 1);
  private readonly gainOut = new THREE.Vector3(1, 1, 1);
  private ranges: Record<string, number> = {};
  private time = 0;
  private dirty = 3;
  private disposed = false;
  private w = 2;
  private h = 2;
  private readonly size: Size;
  private still = 0;
  readonly pose: Pose = { x: 1.55, y: 1.9, z: 1.6, yaw: 90, pitch: 0, fov: 62 };

  constructor(private readonly o: { canvas: HTMLCanvasElement; small: boolean; floor: number; looks: Weights; sky?: Sky; onLost?: () => void }) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, powerPreference: "high-performance", stencil: false, depth: false }));
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.info.autoReset = false;
    o.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      if (!this.disposed) o.onLost?.();
    });
    // reading back the messages of every program makes the page wait for the graphics card
    r.debug.checkShaderErrors = process.env.NODE_ENV !== "production" && location.search.includes("check");
    this.size = new Size(o.small);
    this.home = homeOf(o.floor);
    this.base = floorBase((this.floor = o.floor));
    this.pools = this.poolsNow = hasPools(o.floor);
    this.sky = { ...(o.sky ?? CLEAR) };
    this.skyTo = { ...this.sky };
    this.now = worldLight(o.looks, this.sky.clouds);
    this.target = worldLight(o.looks, this.sky.clouds);
    this.post = new Post(r, !o.small);
    this.mirrorRT = o.small ? null : new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const like = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter };
    this.fitting = [new THREE.WebGLRenderTarget(4, 4, { ...like, samples: this.post.main.samples }), new THREE.WebGLRenderTarget(4, 4, like)];
    if (!o.small) this.fitting.forEach((t) => (t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)));
    this.black.needsUpdate = true;
    const v = <T,>(value: T) => ({ value });
    this.shared = { uSky: v(new THREE.Vector3()), uLamp: v(new THREE.Vector3()), uSunA: v(new THREE.Vector3()), uSunB: v(new THREE.Vector3()), uLampOn: v(1), uDir: v(new THREE.Vector3(0, 0.2, -1)), uTime: v(0), uCut: v(99), uFade: v(1), uCap: v(new THREE.Vector3(0.02, 0.026, 0.036)), uRelief: v(1), uFine: v(o.small ? 0 : 1), tAlb: v(null), tNor: v(null), uMirrorOn: v(0), tMirror: v(this.mirrorRT?.texture ?? this.black), uRes: v(new THREE.Vector2(1, 1)), uBreeze: v(1), uOut: v(1), uSun0: v(new THREE.Vector3()), uSun1: v(new THREE.Vector3()), uSun2: v(new THREE.Vector3()), uGainIn: v(this.gainIn), uGainOut: v(this.gainOut), uClouds: v(0), uMist: v(0), uFlash: v(0), uBias: v(0), uOver: v(new THREE.Vector3(0.7, 0.75, 0.8)), uRain: v(0), uSnow: v(0), uWetOut: v(0) };
    this.makeView();
    this.life = lifeOutside(this.shared, o.small);
    this.drops = falling(this.shared, o.small);
    this.scene.add(this.life, this.drops.group);
    const back = new THREE.Mesh(this.view.geometry, this.view.material);
    back.frustumCulled = false;
    back.renderOrder = 5;
    this.trip.add(back);
  }

  // ------------------------------------------------------------------ loading
  /** the parts everything needs, then the rooms in the order they are asked for */
  async start(first: RoomKey[], onStep?: (part: number) => void) {
    // the visitor can pick another floor while the first one is still loading: then the same again with the right interior
    for (let turn = -1; turn !== this.turn; ) {
      turn = this.turn;
      const jobs: Promise<unknown>[] = [this.furnish(), this.loadView(), ...first.map((k) => this.load(k))];
      let done = 0;
      jobs.forEach((j) => void j.then(() => !this.gone(turn) && onStep?.(++done / jobs.length)));
      await Promise.all(jobs);
      if (this.disposed) return;
    }
    this.started = true;
    // the graphics card gets its programs ready first, so the first picture does not stutter
    await Promise.all([this.programs(this.scene), this.post.prepare(this.chores)]);
    await Promise.all(this.touchSheets().map((job) => this.chores.add(job, 3)));
    await this.tryOn(this.scene.children.filter((n) => n === this.view || n === this.life || n === this.drops.group));
    this.setRoom(roomAt(this.pose.x, this.pose.y), true);
    this.touch(4);
  }

  private get dir() {
    return HOMES[this.home].dir;
  }
  private gone(turn: number) {
    return this.disposed || turn !== this.turn;
  }
  /** what all rooms of an interior share: how strong its light is, its surfaces and its plants */
  private furnish() {
    return (this.shell ??= Promise.all([this.range(), this.tiles(), this.leaves()]));
  }
  private async range() {
    const turn = this.turn;
    const r = (await fetch(`${this.dir}light/ranges.json`).then((q) => q.json())) as Record<string, number>;
    if (!this.gone(turn)) this.ranges = r;
  }

  private async tiles() {
    const s = this.o.small ? 512 : 1024;
    const turn = this.turn;
    const { dir, tiles: TILES, own } = HOMES[this.home];
    const layer = async (kind: "c" | "n", size: number, srgb: boolean) => {
      const rough = kind === "c" ? await fetch(`${dir}tiles/rough.json`).then((r) => r.json() as Promise<number[]>) : [];
      const t = new THREE.DataArrayTexture(null, size, size, TILES.length);
      t.format = THREE.RGBAFormat;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.anisotropy = Math.min(this.o.small ? 4 : 12, this.renderer.capabilities.getMaxAnisotropy());
      t.generateMipmaps = true;
      // Three only makes the empty room for all tiles. Each tile then goes there by itself, without a second copy of everything in the memory of the page
      t.source.dataReady = false;
      t.needsUpdate = true;
      await this.chores.add(() => this.renderer.initTexture(t));
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const bound = () => this.renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, (this.renderer.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture);
      await Promise.all(
        TILES.map(async (n, i) => {
          const d = await this.tilePics.get(`${own.includes(n) ? dir : ROOT}tiles/${n}-${kind}.webp`, size, kind === "c" ? rough[i] : null);
          await strips(this.chores, size, size, (y, rows) => {
            bound();
            // through Three, because it remembers these settings
            const set = (k: number, v: number | boolean) => (this.renderer.state as unknown as { pixelStorei(k: number, v: number | boolean): void }).pixelStorei(k, v);
            set(gl.UNPACK_FLIP_Y_WEBGL, false);
            set(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            set(gl.UNPACK_ALIGNMENT, 4);
            gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, y, i, size, rows, 1, gl.RGBA, gl.UNSIGNED_BYTE, d, y * size * 4);
          });
        }),
      );
      // the small copies for far away, once for all tiles
      await this.chores.add(() => {
        bound();
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      }, 3);
      return t;
    };
    const [a, n] = await Promise.all([layer("c", s, true), layer("n", s / 2, false)]);
    if (this.gone(turn)) return [a, n].forEach((t) => t.dispose());
    this.shared.tAlb.value = a;
    this.shared.tNor.value = n;
  }

  /** the home stands on this floor, with the interior that belongs there. Glass pools belong to the Pool Floors only: elsewhere they go, together with their shadows */
  standOn(floor: number) {
    this.base = floorBase((this.floor = floor));
    const pools = hasPools(floor);
    const home = homeOf(floor);
    if (home !== this.home) {
      this.pools = this.poolsNow = pools;
      const turn = this.turn + 1;
      void this.move(home).catch((e) => {
        // a file did not arrive: finished pictures instead of a loader that never ends
        console.error("home:", e);
        if (!this.gone(turn)) this.o.onLost?.();
      });
      return;
    }
    if (pools === this.pools) return;
    this.pools = pools;
    // first the light of the terrace without them, then the pools: no dark place is left on the floor
    void this.light().then(() => {
      if (this.disposed || this.pools !== pools) return;
      this.poolsNow = pools;
      this.rooms.forEach((g) => g.traverse((n) => n.name === "pool" && (n.visible = pools)));
      this.bind();
      this.touch(3);
    });
  }
  /** another interior moves in: first the old one leaves and gives its memory back, then the same rooms are loaded again */
  private async move(home: HomeKey) {
    // all rooms that were ever asked for: the interior before may have been left while it was still loading
    const rooms = [...this.asked];
    const turn = ++this.turn;
    this.home = home;
    this.empty();
    this.onHome?.(home, false);
    this.touch(2);
    // the first loading is still on its way: start() begins again by itself
    if (!this.started) return;
    // three at a time: quick enough, and the page stays smooth
    const lane = async () => {
      while (rooms.length && !this.gone(turn)) await this.load(rooms.shift()!);
    };
    await Promise.all([lane(), lane(), lane()]);
    if (this.gone(turn)) return;
    this.onHome?.(home, true);
    this.setRoom(roomAt(this.pose.x, this.pose.y), true);
    this.touch(4);
  }
  /** takes the interior out of the scene and gives its memory back, piece by piece: all at once the card needs a quarter of a second for it */
  private empty() {
    this.shell = null;
    const away = (job: () => void) => void this.chores.add(job, 1, true);
    this.rooms.forEach((g) => {
      this.scene.remove(g);
      away(() => g.traverse((n) => (n as THREE.Mesh).geometry?.dispose()));
    });
    this.scene.remove(this.plants);
    const plants = [...this.plants.children];
    this.plants.clear();
    away(() => plants.forEach((n) => ((n as THREE.InstancedMesh).dispose(), (n as THREE.Mesh).geometry?.dispose())));
    const kept = new Set(this.kept.values());
    const old = this.own.splice(0).filter((m) => !kept.has(m));
    away(() => old.forEach((m) => m.dispose()));
    this.ready = null;
    this.settled = false;
    this.sheets.forEach((t) => away(() => {
      (t.image as ImageBitmap | undefined)?.close?.();
      t.dispose();
    }));
    this.probes.forEach((p) => away(() => p.rt.dispose()));
    Object.assign(this.post.last.uniforms.tRoomA, { value: null });
    Object.assign(this.post.last.uniforms.tRoomB, { value: null });
    [this.shared.tAlb, this.shared.tNor].forEach((u) => {
      const t = u.value as THREE.Texture | null;
      if (t) away(() => t.dispose());
      u.value = null;
    });
    [this.rooms, this.loading, this.sheets, this.sheetLoad, this.probes, this.atlasU, this.roomU, this.used, this.lost].forEach((m) => m.clear());
    this.onRooms?.();
  }
  private sheetName(atlas: Atlas, light: string, pools: boolean) {
    return `${atlas}${atlas === "terrace" && !pools && this.home === "pool" ? "-dry" : ""}-${light}`;
  }
  private sheet(atlas: Atlas, light: string) {
    const key = this.sheetName(atlas, light, this.pools);
    const old = this.sheetLoad.get(key);
    if (old) return old;
    const turn = this.turn;
    const p = bitmap(`${this.dir}light/${key}${this.o.small ? "-m" : ""}.webp`).then(async (b) => {
      if (this.gone(turn)) return b.close();
      const t = new THREE.Texture(b);
      t.flipY = false;
      t.generateMipmaps = false;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.colorSpace = THREE.NoColorSpace;
      await bring(this.renderer, this.chores, t);
      if (this.gone(turn)) return void (t.dispose(), b.close());
      this.sheets.set(key, t);
      this.bind();
      this.touch();
    });
    this.sheetLoad.set(key, p);
    return p;
  }
  /** which two suns are needed now: the one that shines and the next one */
  private suns(): [number, number] {
    const s = this.target.sun.map((c, i) => Math.max(c[0], this.now.sun[i][0]));
    const best = s.indexOf(Math.max(...s));
    const rest = [0, 1, 2].filter((i) => i !== best).sort((a, b) => s[b] - s[a]);
    return s[best] <= 0 ? this.pair : [best, rest[0]];
  }
  private readonly used = new Set<Atlas>();
  private readonly asked = new Set<RoomKey>();
  private light() {
    const need = this.suns();
    const jobs: Promise<void>[] = [];
    this.used.forEach((a) => {
      jobs.push(this.sheet(a, "sky"), this.sheet(a, "lamps"));
      need.forEach((i) => this.target.sun[i][0] > 0 && jobs.push(this.sheet(a, SUNS[i])));
    });
    return Promise.all(jobs);
  }
  private bind() {
    this.pair = this.suns();
    this.atlasU.forEach((u, a) => {
      const t = (k: string) => this.sheets.get(this.sheetName(a, k, this.poolsNow)) ?? this.black;
      u.tSky.value = t("sky");
      u.tLamp.value = t("lamps");
      u.tSunA.value = t(SUNS[this.pair[0]]);
      u.tSunB.value = t(SUNS[this.pair[1]]);
      const r = (k: string) => this.ranges[this.sheetName(a, k, this.poolsNow)] ?? 1;
      (u.uRange.value as THREE.Vector4).set(r("sky"), r("lamps"), r(SUNS[this.pair[0]]), r(SUNS[this.pair[1]]));
    });
  }

  private makeView() {
    const v = <T,>(value: T) => ({ value });
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.VIEW_VERT, fragmentShader: `out vec4 outColor;\n${S.VIEW_FRAG.replaceAll("gl_FragColor", "outColor")}`, side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { tLakeA: v(this.black), tLakeB: v(this.black), tTownA: v(this.black), tTownB: v(this.black), uMix: v(0), uGainA: v(1), uGainB: v(1), uShimmer: v(1), uStars: v(0), uLat: v(new THREE.Vector2(-52 * RAD, 36 * RAD)), uSunCol: v(new THREE.Vector3()), tRidge: v(ridgeLine()), uTime: this.shared.uTime, uDir: this.shared.uDir, uClouds: this.shared.uClouds, uMist: this.shared.uMist, uFlash: this.shared.uFlash, uOver: this.shared.uOver } });
    this.view = new THREE.Mesh(new THREE.SphereGeometry(500, 64, 32), m);
    this.view.frustumCulled = false;
    this.view.renderOrder = 5;
    this.scene.add(this.view);
    this.mats.push(m);
  }
  private viewPair(): [number, number, number] {
    const w = this.now.view;
    const i = [0, 1, 2, 3].sort((a, b) => w[b] - w[a]);
    return [i[0], i[1], w[i[1]] / Math.max(1e-4, w[i[0]] + w[i[1]])];
  }
  private async loadView() {
    const w = this.target.view;
    const small = this.o.small ? "-m" : "";
    await Promise.all(
      [0, 1, 2, 3].filter((i) => w[i] > 0.01).flatMap((i) => ["lake", "town"].map(async (side) => {
          const key = `${side}-${VIEWS[i]}`;
          if (this.views.has(key)) return;
          this.views.set(key, this.black);
          const b = await bitmap(`${ROOT}view/${key}${side === "lake" ? small : ""}.webp`);
          const t = new THREE.Texture(b);
          t.flipY = false;
          // the small copies are only for the soft ground below the end of the picture
          t.minFilter = THREE.LinearMipmapLinearFilter;
          await bring(this.renderer, this.chores, t);
          if (this.disposed) return void (t.dispose(), b.close());
          this.views.set(key, t);
          this.touch();
        })),
    );
  }

  /** plants of all rooms: few models, many places */
  private async leaves() {
    const turn = this.turn;
    // the picture of the leaves is the same for all homes
    const [g, places, pic] = await Promise.all([this.loader.loadAsync(`${this.dir}leaf/leaf.glb`), fetch(`${this.dir}leaf/places.json`).then((r) => r.json() as Promise<Record<string, number[][]>>), this.leafTex ? null : bitmap(`${ROOT}leaf/leaves${this.o.small ? "-m" : ""}.webp`)]);
    if (this.gone(turn)) return pic?.close();
    let t = this.leafTex;
    if (!t) {
      t = this.leafTex = new THREE.Texture(pic!);
      t.flipY = false;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      await bring(this.renderer, this.chores, t);
      if (this.gone(turn)) return;
    }
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.LEAF_VERT, fragmentShader: `out vec4 outColor;\n${S.LEAF_FRAG.replaceAll("gl_FragColor", "outColor")}`, side: THREE.DoubleSide, toneMapped: false, alphaToCoverage: false, uniforms: { ...this.shared, tLeaf: { value: t } } });
    this.own.push(mat);
    if (!this.kept.has("leaf")) this.kept.set("leaf", mat);
    g.scene.updateMatrixWorld(true);
    // plan axes (z up) to scene axes (y up)
    const axes = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
    const back = axes.clone().invert();
    g.scene.traverse((n) => {
      const m = n as THREE.Mesh;
      if (!m.isMesh) return;
      const list = places[(m.material as THREE.Material).name];
      (m.material as THREE.Material).dispose();
      if (!list) return;
      // one group for each room: a wall that grows has hundreds of small plants, only those in the picture are drawn
      const rooms = new Map<string, number[][]>();
      for (const q of list) {
        const key = roomAt(q[3], q[7]) + (Math.abs(q[3]) > 13 ? Math.sign(q[3]) : 0) + Math.sign(q[7]);
        const l = rooms.get(key);
        if (l) l.push(q);
        else rooms.set(key, [q]);
      }
      const place = new THREE.Matrix4();
      for (const [key, l] of rooms) {
        const g2 = new THREE.BufferGeometry();
        g2.setIndex(m.geometry.index);
        for (const [n2, at] of Object.entries(m.geometry.attributes)) g2.setAttribute(n2, at);
        const im = new THREE.InstancedMesh(g2, mat, l.length);
        const a = new Float32Array(l.length * 4);
        const b = new Float32Array(l.length * 2);
        l.forEach((q, i) => {
          place.set(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9], q[10], q[11], 0, 0, 0, 1);
          im.setMatrixAt(i, axes.clone().multiply(place).multiply(back).multiply(m.matrixWorld));
          a.set(q.slice(12, 16), i * 4);
          b.set([q[16], key.startsWith("terrace") ? 1 : 0], i * 2);
        });
        g2.setAttribute("aLight", new THREE.InstancedBufferAttribute(a, 4));
        g2.setAttribute("aMore", new THREE.InstancedBufferAttribute(b, 2));
        im.computeBoundingSphere();
        this.plants.add(im);
      }
    });
    await this.tryOn([...this.plants.children], turn);
    if (this.gone(turn)) return;
    this.scene.add(this.plants);
    this.touch();
  }

  private uniformsFor(room: RoomKey, atlas: Atlas): U {
    let a = this.atlasU.get(atlas);
    if (!a) {
      a = { tSky: { value: this.black }, tLamp: { value: this.black }, tSunA: { value: this.black }, tSunB: { value: this.black }, uRange: { value: new THREE.Vector4(1, 1, 1, 1) }, uGain: { value: atlas === "terrace" ? this.gainOut : this.gainIn }, uWet: atlas === "terrace" ? this.shared.uWetOut : { value: 0 } };
      this.atlasU.set(atlas, a);
      if (atlas !== "inside") this.used.add(atlas);
    }
    let r = this.roomU.get(room);
    if (!r) {
      const b = BOXES[room];
      const open = room === "terrace";
      const p = PROBES[room];
      r = { tEnv: { value: this.blackCube.texture }, uEnvOn: { value: 0 }, uEnvMax: { value: this.o.small ? 5 : 6 }, uEnvMin: { value: this.o.small ? 0 : 1 }, uBoxMin: { value: open ? new THREE.Vector3(-900, -900, -900) : new THREE.Vector3(b[0], 0, -b[3]) }, uBoxMax: { value: open ? new THREE.Vector3(900, 900, 900) : new THREE.Vector3(b[1], HEIGHT[room] ?? 3.1, -b[2]) }, uProbe: { value: new THREE.Vector3(p[0], p[2], -p[1]) } };
      const min = INNER[room];
      if (min) {
        const q = Math.max(this.now.lamps, min);
        r.uLamp = { value: new THREE.Vector3(q, q, q) };
        r.uLampOn = { value: q };
      }
      this.roomU.set(room, r);
    }
    return { ...this.shared, ...a, ...r };
  }

  private material(kind: string, room: RoomKey, atlas: Atlas): THREE.ShaderMaterial {
    const u = this.uniformsFor(room, atlas);
    const v = <T,>(value: T) => ({ value });
    const mk = (vert: string, frag: string, extra: U = {}, p: Partial<THREE.ShaderMaterialParameters> = {}) => {
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: `out vec4 outColor;\n${frag.replaceAll("gl_FragColor", "outColor")}`, uniforms: { ...u, ...extra }, toneMapped: false, ...p });
      this.own.push(m);
      const key = vert.length + frag + JSON.stringify(p.defines ?? "") + !!p.transparent;
      if (!this.kept.has(key)) this.kept.set(key, m);
      return m;
    };
    switch (kind) {
      case "glow":
        return mk(S.GLOW_VERT, S.GLOW_FRAG, {}, { side: THREE.DoubleSide });
      case "glass":
        return mk(S.GLASS_VERT, S.GLASS_FRAG, { uBase: v(0.05), uTint: v(new THREE.Vector3(0.6, 0.7, 0.7)), uKind: v(0) }, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
      case "rail":
      case "cup":
        return mk(S.GLASS_VERT, S.GLASS_FRAG, { uBase: v(0.07), uTint: v(new THREE.Vector3(0.6, 0.8, 0.75)), uKind: v(0) }, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
      case "mirror":
        // thin joints of a tiled wall broke into dashes in the usual small picture
        if (!this.o.small) u.uEnvMin.value = 1;
        return mk(S.GLASS_VERT, S.GLASS_FRAG, { uBase: v(1), uTint: v(new THREE.Vector3()), uKind: v(1) }, { side: THREE.DoubleSide });
      case "sheer":
        // the curtain covers the contact shadows of what stands behind it: it takes them out of the fourth channel of the picture
        return mk(S.SHEER_VERT, S.SHEER_FRAG, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
      case "pool":
        return mk(S.POOL_VERT, S.POOL_FRAG, {}, { side: THREE.DoubleSide });
      case "screen": {
        const tPic = v<THREE.Texture>(this.black);
        this.film ??= bitmap("/scene/sunset.webp").then(async (b) => {
          const t = new THREE.Texture(b);
          await bring(this.renderer, this.chores, t);
          return t;
        });
        void this.film.then((t) => ((tPic.value = t), this.touch())).catch(() => undefined);
        return mk(S.GLASS_VERT, S.SCREEN_FRAG, { tPic, uRect: v(new THREE.Vector4()) }, { side: THREE.DoubleSide });
      }
      case "fire":
        // like the curtain: the fourth channel holds the contact shadows, the flames take them away
        return mk(S.FIRE_VERT, S.FIRE_FRAG, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
      case "twigleaf":
        return mk(S.TWIG_VERT, S.TWIG_FRAG, {}, { side: THREE.DoubleSide });
      case "dots":
        return mk(S.MAIN_VERT, S.MAIN_FRAG, {}, { side: THREE.DoubleSide, defines: { DOTS: 1 } });
      default:
        return mk(S.MAIN_VERT, S.MAIN_FRAG, {}, { side: THREE.DoubleSide });
    }
  }

  load(room: RoomKey) {
    this.asked.add(room);
    const old = this.loading.get(room);
    if (old) return old;
    const turn = this.turn;
    const p = this.loader.loadAsync(`${this.dir}home/${room}.glb`).then(async (g) => {
      if (this.gone(turn)) return;
      const group = new THREE.Group();
      const upper = new THREE.Group();
      upper.name = "upper";
      group.add(upper);
      g.scene.updateMatrixWorld(true);
      const list: THREE.Mesh[] = [];
      g.scene.traverse((n) => (n as THREE.Mesh).isMesh && list.push(n as THREE.Mesh));
      for (const m of list) {
        const [kind, atlas, up] = (m.material as THREE.Material).name.split("|") as [string, Atlas, string];
        (m.material as THREE.Material).dispose();
        const mat = this.material(kind, room, atlas);
        const mesh = new THREE.Mesh(m.geometry, mat);
        mesh.applyMatrix4(m.matrixWorld);
        mesh.name = kind;
        if (kind === "pool") mesh.visible = this.poolsNow;
        if (["glass", "rail", "cup"].includes(kind)) mesh.renderOrder = 10;
        if (kind === "sheer") mesh.renderOrder = 9;
        if (kind === "fire") mesh.renderOrder = 8;
        if (kind === "screen") {
          const b = new THREE.Box3().setFromObject(mesh);
          (mat.uniforms.uRect.value as THREE.Vector4).set(b.min.z, b.max.z, b.min.y, b.max.y);
        }
        (up === "1" ? upper : group).add(mesh);
      }
      await Promise.all([this.furnish(), this.light()]);
      const drop = () => group.traverse((n) => (n as THREE.Mesh).geometry?.dispose());
      if (this.gone(turn)) return drop();
      this.bind();
      // programs, points and pictures of the room go to the graphics card before anybody sees it
      const list2: THREE.Object3D[] = [];
      group.traverse((n) => (n as THREE.Mesh).isMesh && list2.push(n));
      await this.tryOn(list2, turn);
      if (this.gone(turn)) return drop();
      upper.visible = this.roof;
      this.rooms.set(room, group);
      this.onRooms?.();
      this.scene.add(group);
      this.bind();
      this.cull();
      this.touch(3);
    });
    this.loading.set(room, p);
    void p.catch(() => {
      if (this.gone(turn)) return;
      this.lost.add(room);
      this.onRooms?.();
    });
    return p;
  }

  /**
   * The programs of new things, made beside the page. They have to know the kind of picture they will draw into: made for the screen itself, the card would throw them away
   * and make them once more at the first drawing, and the page waits for that.
   */
  private programs(what: THREE.Object3D) {
    this.renderer.setRenderTarget(this.fitting[0]);
    const made = this.renderer.compileAsync(what, this.camera);
    this.renderer.setRenderTarget(null);
    return made.catch(() => undefined);
  }
  /** draws new things once into a tiny picture, one after the other: then the graphics card knows them, and nothing stands still when they come into view */
  private async tryOn(list: THREE.Object3D[], turn = -1) {
    // turn = the interior these things belong to. When another one moves in meanwhile, their pictures are gone already
    const old = () => this.disposed || (turn >= 0 && turn !== this.turn);
    if (!list.length || old()) return;
    const scene = new THREE.Scene();
    // only borrowed: they keep their real parent
    scene.children = list;
    await this.programs(scene);
    for (const n of list) {
      if (old()) return;
      await this.chores.add(() => {
        if (old()) return;
        const was = { v: n.visible, c: n.frustumCulled };
        n.visible = true;
        n.traverse((q) => (q.frustumCulled = false));
        scene.children = [n];
        for (const to of this.fitting) {
          this.renderer.setRenderTarget(to);
          this.renderer.render(scene, this.camera);
        }
        n.visible = was.v;
        n.traverse((q) => (q.frustumCulled = was.c));
      }, 1.5);
    }
    scene.children = [];
  }
  private texture(url: string, data = false) {
    let t = this.pictureTex.get(url);
    if (!t) {
      t = bitmap(`${ROOT}${url}${this.o.small && !/-p(-d)?$/.test(url) ? "-m" : ""}.webp${url.startsWith("flight/") ? MADE : ""}`).then(async (b) => {
        const x = new THREE.Texture(b);
        x.flipY = false;
        x.generateMipmaps = !data;
        x.minFilter = data ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
        x.magFilter = data ? THREE.NearestFilter : THREE.LinearFilter;
        if (!data) x.anisotropy = 4;
        await bring(this.renderer, this.chores, x);
        return x;
      });
      this.pictureTex.set(url, t);
    }
    return t;
  }
  private behindMesh?: THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial>;
  private readonly behinds = new Map<THREE.Texture, THREE.WebGLRenderTarget>();
  /** the depth of the lower piece of a flight picture, drawn once by the graphics card (BEHIND in pictures.ts) */
  private async behind(depth: THREE.Texture, { uAt, uF, uR, uU, uWin }: Place) {
    const make = () => {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), behindMaterial({ tDepth: { value: null }, uAt: { value: null }, uF: { value: null }, uR: { value: null }, uU: { value: null }, uWin: { value: null } }));
      m.geometry.setDrawRange(0, 3);
      m.frustumCulled = false;
      return m;
    };
    const mesh = (this.behindMesh ??= make());
    const { width, height } = depth.image as { width: number; height: number };
    const to = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.behinds.set(depth, to);
    await this.programs(mesh);
    await this.chores.add(() => {
      if (this.disposed) return;
      for (const [name, value] of Object.entries({ tDepth: depth, uAt: uAt.value, uF: uF.value, uR: uR.value, uU: uU.value, uWin: uWin.value })) mesh.material.uniforms[name].value = value;
      this.renderer.setRenderTarget(to);
      this.renderer.render(mesh, this.camera);
    }, 1);
    return to.texture;
  }
  /** gets a picture with depth ready for a flight */
  picture(name: string, shot: Shot) {
    let p = this.pictures.get(name);
    if (!p) {
      const pic = new Picture(shot, (u, d) => this.texture(u, d), (d, at) => this.behind(d, at), this.o.small);
      pic.set(undefined);
      p = { pic, load: pic.load().then(async () => {
        if (this.disposed) return;
        await this.tryOn([...pic.body.children]);
        this.trip.add(pic.body);
        this.touch(2);
      }) };
      p.load = p.load.catch(() => void this.missing.add(name));
      this.missing.delete(name);
      this.pictures.set(name, p);
    }
    return p;
  }
  /** is this picture there? One that did not arrive counts too: the flight goes on without it */
  has(name: string) {
    const p = this.pictures.get(name);
    return !!p && (!!p.pic.body.parent || this.missing.has(name));
  }
  /** can it be drawn? */
  drawn(name: string) {
    return !!this.pictures.get(name)?.pic.body.parent;
  }
  private readonly missing = new Set<string>();
  /** the picture on the screen of the cinema, the same in all homes */
  private film: Promise<THREE.Texture> | null = null;
  /** pictures of other floors give their memory back */
  forget(keep: string[]) {
    for (const [name, { pic, load }] of [...this.pictures]) {
      if (keep.includes(name)) continue;
      this.pictures.delete(name);
      pic.set(undefined);
      void load.catch(() => undefined).then(() => {
        this.trip.remove(pic.body);
        pic.dispose();
        for (const url of [pic.shot.image, pic.shot.depth]) {
          void this.pictureTex.get(url)?.then((t) => {
            (t.image as ImageBitmap).close?.();
            t.dispose();
            this.behinds.get(t)?.dispose();
            this.behinds.delete(t);
          }).catch(() => undefined);
          this.pictureTex.delete(url);
        }
      });
    }
  }
  /** draws one picture of the flight although nobody sees it: what the graphics card needs for it is ready afterwards. pose() answers null when it is not wanted any more */
  rehearse(pose: () => Pose | null) {
    return this.chores.add(() => {
      const p = pose();
      if (!p) return;
      Object.assign(this.pose, p);
      this.arrive();
      this.frame(0.001, true);
    }, 3);
  }
  private touchSheets() {
    return [...this.post.sheets, this.mirrorRT].map((t) => () => {
      if (!t) return;
      this.renderer.setRenderTarget(t);
      this.renderer.clear();
    });
  }
  /**
   * The graphics card puts away what it has not used for some seconds. When the home is seen again everything comes back at once, and the page stands still for an eighth of a second.
   * So while nobody sees it, it is drawn into a few points from time to time. flight = the pictures of the flight too
   */
  stayWarm(flight: boolean) {
    if (!this.started || !this.chores.empty) return;
    void this.chores.add(() => {
      const r = this.renderer;
      const was = new Map<THREE.Object3D, [boolean, boolean]>();
      const see = (n: THREE.Object3D) => {
        was.set(n, [n.visible, n.frustumCulled]);
        n.visible = true;
        n.frustumCulled = false;
      };
      this.rooms.forEach((g) => g.traverse(see));
      if (flight) this.pictures.forEach(({ pic }) => pic.body.parent && pic.body.traverse(see));
      r.setRenderTarget(this.fitting[1]);
      r.render(this.scene, this.camera);
      if (flight) r.render(this.trip, this.camera);
      this.touchSheets().forEach((job) => job());
      was.forEach(([v, c], n) => ((n.visible = v), (n.frustumCulled = c)));
    }, 3);
  }
  private ready: Promise<void> | null = null;
  /** every room stands, and all that is seen of an open floor has been drawn once: now a flight can end here without a stop */
  settled = false;
  settle() {
    return (this.ready ??= (async () => {
      const turn = this.turn;
      await Promise.all((Object.keys(PROBES) as RoomKey[]).map((k) => this.load(k)));
      if (this.gone(turn)) return;
      if (!this.tower) {
        const [t, c] = [floorsBelow(this.shared), coreCap(this.shared)];
        await this.tryOn([t, c]);
        if (this.disposed) return;
        t.visible = c.visible = false;
        this.scene.add((this.tower = t), (this.core = c));
      }
      if (this.gone(turn)) return;
      for (let i = 0; i < 6; i++) await this.chores.add(() => !this.gone(turn) && this.probe("terrace"), 1.5);
      if (this.gone(turn)) return;
      this.settled = true;
      this.touch(2);
    })());
  }
  /** somebody waits in front of a loader */
  set hurry(on: boolean) {
    this.chores.hurry = on;
  }
  /** how much of the home stands, 0 to 1 */
  get standing() {
    const all = Object.keys(PROBES) as RoomKey[];
    return all.filter((k) => this.stands([k])).length / all.length;
  }
  /** do these rooms stand already? One whose file did not arrive counts too, or a view would never open */
  stands(rooms: RoomKey[]) {
    return rooms.every((k) => this.rooms.has(k) || this.lost.has(k));
  }
  private readonly lost = new Set<RoomKey>();
  /** called when a room came or all of them left */
  onRooms?: () => void;
  /** real = how much of the 3D home is on screen, 0 to 1. Behind it finished pictures with depth, each with its strength and its place in the pile */
  show(real: number, pictures: Sheet[] = []) {
    this.layers = { real, pictures };
    this.touch();
  }

  // ------------------------------------------------------------------ rings on the floor: here you can go
  private rings: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  spots(list: { x: number; y: number }[], hot: number, on: number) {
    const v = <T,>(value: T) => ({ value });
    while (this.rings.length < list.length) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, toneMapped: false, uniforms: { uOn: v(0), uHot: v(0), uTime: this.shared.uTime }, vertexShader: "out vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "precision highp float; in vec2 vUv; uniform float uOn, uHot, uTime; out vec4 o; void main() { float r = length(vUv), w = fwidth(r) * 1.2; float ring = smoothstep(.86 + w, .86 - w, r) * smoothstep(.76 - w, .76 + w, r), dot_ = smoothstep(.34 + w, .34 - w, r); float wave = smoothstep(.06, 0., abs(r - fract(uTime * .45) * .76)) * (1. - fract(uTime * .45)) * .5; float a = (ring * mix(.75, 1., uHot) + dot_ * mix(.25, .95, uHot) + wave * uHot) * uOn; o = vec4(mix(vec3(1.5), vec3(2.6, 1.5, .62), uHot), a); }" }),
      );
      m.renderOrder = 12;
      m.frustumCulled = false;
      this.rings.push(m);
      this.scene.add(m);
    }
    this.rings.forEach((m, i) => {
      const p = list[i];
      const u = m.material.uniforms;
      const near = p ? Math.hypot(p.x - this.pose.x, p.y - this.pose.y) : 0;
      const want = p && near > 0.8 ? on * Math.min(1, Math.max(0, (9 - near) / 3)) : 0;
      if (p) m.position.set(p.x, 0.03, -p.y);
      u.uHot.value += ((i === hot ? 1 : 0) - u.uHot.value) * 0.2;
      if (Math.abs(u.uOn.value - want) > 0.004 || (want > 0 && i === hot)) this.touch();
      u.uOn.value += (want - u.uOn.value) * 0.14;
      const s = 0.62 * (1 + 0.16 * u.uHot.value);
      m.scale.set(s, 1, s);
      m.visible = u.uOn.value > 0.01;
    });
  }
  /** the point on the floor under the pointer, in plan metres */
  floorAt(sx: number, sy: number): [number, number] | null {
    const c = this.camera;
    const v = new THREE.Vector3(sx * 2 - 1, 1 - sy * 2, 0.5).unproject(c).sub(c.position).normalize();
    if (v.y > -0.03) return null;
    const t = -c.position.y / v.y;
    return t > 30 ? null : [c.position.x + v.x * t, -(c.position.z + v.z * t)];
  }

  // ------------------------------------------------------------------ state
  setLooks(looks: Weights, sky: Sky = CLEAR) {
    this.skyTo = { ...sky };
    this.target = worldLight(looks, sky.clouds);
    void this.light();
    void this.loadView();
  }
  /** the light is there at once: before anybody sees this home, or right at the start of a flight */
  arrive() {
    glideLight(this.now, this.target, 1);
    Object.assign(this.sky, this.skyTo);
    this.bind();
  }
  /** no sun today */
  get cloudy() {
    return this.skyTo.clouds > 0.4;
  }
  /** opens the home from above: everything over this height is cut away */
  setCut(height: number, roof: boolean) {
    if (this.shared.uCut.value === height && this.roof === roof) return;
    this.roof = roof;
    this.shared.uCut.value = height;
    this.rooms.forEach((g) => (g.getObjectByName("upper")!.visible = roof));
    this.touch();
  }
  private roof = true;
  touch(frames = 1) {
    this.dirty = Math.max(this.dirty, frames);
  }
  private all = false;
  /** draws every room, for views from outside and from above */
  showAll(on: boolean) {
    if (this.all === on) return;
    this.all = on;
    this.cull();
  }
  /** the home as somebody inside sees it: roof on, all of it real, no pictures of a flight. The rehearsal of a flight leaves it cut open, so a walk asks for this before every picture. Costs nothing when it is so already */
  inside() {
    if (this.layers.real !== 1 || this.layers.pictures.length) this.show(1);
    this.showAll(false);
    this.setCut(99, true);
  }
  private cull() {
    const see = seenFrom(this.room);
    this.rooms.forEach((g, k) => (g.visible = this.all || see.has(k)));
  }
  private setRoom(k: RoomKey, force = false) {
    if (k === this.room && !force) return;
    this.room = k;
    this.cull();
  }
  private apply() {
    const l = this.now;
    const s = this.shared;
    const [a, b] = this.pair;
    const set = (u: THREE.IUniform, c: number[], k: number) => (u.value as THREE.Vector3).set(c[0] * k, c[1] * k, c[2] * k);
    const w = this.sky;
    // lightning is a short, cold light from the sky
    const flash = s.uFlash.value as number;
    const dim = 1 - 0.12 * w.clouds - 0.24 * w.rain - 0.1 * w.bolt;
    set(s.uSky, [l.sky[0] * dim + flash * 0.42, l.sky[1] * dim + flash * 0.48, l.sky[2] * dim + flash * 0.62], 1);
    s.uClouds.value = w.clouds;
    s.uMist.value = w.fog;
    s.uRain.value = w.rain;
    s.uSnow.value = w.snow;
    s.uWetOut.value = Math.max(Math.min(1, w.rain * 1.4), w.snow * 0.25);
    set(s.uLamp, [1, 1, 1], l.lamps);
    set(s.uSunA, l.sun[a], 1);
    set(s.uSunB, l.sun[b], 1);
    [s.uSun0, s.uSun1, s.uSun2].forEach((u, i) => set(u, l.sun[i], 1));
    // the eye gets used to the light: inside, the rooms are brighter and the terrace is calmer; outside, the other way round
    const o = this.eye;
    const own = HOMES[this.home];
    this.gainIn.set(...(l.gain.in.map((v, i) => v * own.gain[i] * (1 - 0.42 * o)) as [number, number, number]));
    this.gainIn.z *= 1 - (1 - own.evening) * l.view[2];
    this.gainOut.set(...(l.gain.out.map((v) => v * (0.72 + 0.28 * o)) as [number, number, number]));
    s.uOut.value = l.gain.out[0] * (0.72 + 0.28 * o);
    s.uLampOn.value = l.lamps;
    for (const [k, min] of Object.entries(INNER) as [RoomKey, number][]) {
      const r = this.roomU.get(k);
      const q = Math.max(l.lamps, min);
      if (!r) continue;
      (r.uLamp.value as THREE.Vector3).setScalar(k === "cinema" ? q * (own.cinema ?? 1) : q);
      r.uLampOn.value = q;
    }
    (s.uDir.value as THREE.Vector3).fromArray(l.dir);
    this.post.last.uniforms.uExposure.value = l.exposure;
    const [i, j, m] = this.viewPair();
    const u = this.view.material.uniforms;
    const t = (side: string, k: number) => this.views.get(`${side}-${VIEWS[k]}`) ?? this.black;
    u.tLakeA.value = t("lake", i);
    u.tTownA.value = t("town", i);
    u.tLakeB.value = t("lake", j);
    u.tTownB.value = t("town", j);
    u.uMix.value = u.tLakeB.value === this.black ? 0 : m;
    const g = l.viewGain * (0.72 + 0.28 * o);
    // rain and storm clouds are darker than the high clouds of a dry day
    const deep = g * (1 - 0.3 * w.rain - 0.16 * w.bolt + 0.12 * w.snow);
    (s.uOver.value as THREE.Vector3).fromArray([0, 1, 2].map((c) => deep * COVER.reduce((sum, q, n) => sum + q[c] * l.view[n], 0)));
    u.uGainA.value = g * strength(VIEWS[i]);
    u.uGainB.value = g * strength(VIEWS[j]);
    u.uStars.value = l.view[3] * 0.9;
    const glint = Math.max(0, l.view[2] * 1.2 + l.view[1] * 0.35) * (1 - w.clouds);
    (u.uSunCol.value as THREE.Vector3).set(1.4 * glint, 0.9 * glint, 0.5 * glint);
  }

  /** the reflections of a room belong to one light: the picture is taken again when the light has changed */
  private lightKey() {
    const l = this.now;
    return [...l.sky, l.lamps, l.sun[0][0], l.sun[1][0], l.sun[2][0], this.sky.clouds, this.sky.fog, +this.poolsNow].map((n) => n.toFixed(1)).join();
  }
  /** takes one of the six sides of the reflection picture, so that it costs little at a time. all = the whole at once. Answers whether there was something to do */
  private probe(k: RoomKey, all = false) {
    const u = this.roomU.get(k);
    if (!this.rooms.has(k) || !u) return false;
    const key = this.lightKey();
    let p = this.probes.get(k);
    if (!p) {
      const rt = new THREE.WebGLCubeRenderTarget(this.o.small ? 64 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      const cam = new THREE.CubeCamera(0.05, 2000, rt);
      const [x, y, z] = PROBES[k];
      cam.position.set(x, z, -y);
      cam.coordinateSystem = this.renderer.coordinateSystem;
      cam.updateCoordinateSystem();
      cam.updateMatrixWorld(true);
      this.probes.set(k, (p = { rt, key: "", coming: "", side: 0, cam }));
    }
    if (!p.side && p.key === key) return false;
    if (!p.side) p.coming = key;
    const was = { room: this.room, all: this.all, flash: this.shared.uFlash.value, bias: this.shared.uBias.value, tower: this.tower?.visible, core: this.core?.visible };
    this.all = false;
    this.setRoom(k, true);
    this.life.visible = this.drops.group.visible = false;
    if (this.tower && this.core) this.tower.visible = this.core.visible = false;
    this.shared.uFlash.value = this.shared.uMirrorOn.value = this.shared.uBias.value = 0;
    const old = p.key ? p.rt.texture : null;
    u.uEnvOn.value = 0;
    u.tEnv.value = this.blackCube.texture; // never read from the picture that is being drawn
    const end = all ? 6 : p.side + 1;
    for (; p.side < end; p.side++) {
      p.rt.texture.generateMipmaps = p.side === 5;
      this.renderer.setRenderTarget(p.rt, p.side);
      this.renderer.render(this.scene, p.cam.children[p.side] as THREE.Camera);
    }
    this.renderer.setRenderTarget(null);
    if (p.side > 5) {
      p.side = 0;
      p.key = p.coming;
    }
    if (p.key || old) {
      u.tEnv.value = p.rt.texture;
      u.uEnvOn.value = 1;
    }
    this.all = was.all;
    this.life.visible = this.drops.group.visible = true;
    if (this.tower && this.core) [this.tower.visible, this.core.visible] = [!!was.tower, !!was.core];
    this.shared.uFlash.value = was.flash;
    this.shared.uBias.value = was.bias;
    this.setRoom(was.room, true);
    return true;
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
    this.mirrorRT?.setSize(a >> 1, b >> 1);
    this.veil = 0;
    (this.shared.uRes.value as THREE.Vector2).set(a, b);
    this.touch(2);
  }

  get aspect() {
    return this.w / this.h;
  }
  /** place on screen, 0 to 1 from the top left; z > 1 when it lies behind the camera */
  toScreen(x: number, y: number, z: number): [number, number, number] {
    const v = new THREE.Vector3(x, z, -y).project(this.camera);
    return [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5, v.z];
  }

  private placeCamera() {
    const c = this.camera;
    const p = this.pose;
    const a = this.w / this.h;
    // on upright screens the picture keeps its width of view, not its height
    c.fov = a < 1.25 ? Math.min(82, 2 * Math.atan(Math.tan((p.fov * RAD) / 2) * Math.min(1.45, 1.25 / a) ** 0.62) / RAD) : p.fov;
    c.aspect = a;
    // high above the home nothing is near: a longer first distance gives cleaner thin edges far away
    c.near = this.layers.real > 0 ? Math.min(1.5, Math.max(0.1, (p.z - 4) * 0.06)) : 1.5;
    c.position.set(p.x, p.z, -p.y);
    const cp = Math.cos(p.pitch * RAD);
    c.lookAt(p.x + Math.cos(p.yaw * RAD) * cp, p.z + Math.sin(p.pitch * RAD), -(p.y + Math.sin(p.yaw * RAD) * cp));
    c.updateProjectionMatrix();
    if (p.frame) {
      // the cut-out of the homepage picture: left, right, bottom, top as slopes
      const [l, r, b, t] = p.frame.map((v) => v * c.near);
      c.projectionMatrix.makePerspective(l, r, t, b, c.near, c.far);
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    }
    c.updateMatrixWorld(true);
  }

  private mirror() {
    const rt = this.mirrorRT;
    if (!rt) return;
    const c = this.camera;
    const on = c.position.y > 0.1 && c.position.y < 3 && !this.all && this.room !== "terrace";
    this.shared.uMirrorOn.value = 0;
    if (!on) return;
    // the picture of the floor: the room seen from below, upside down
    const m = this.mirrorCam;
    m.copy(c, false);
    m.matrixAutoUpdate = false;
    m.matrixWorldAutoUpdate = false;
    const f = new THREE.Matrix4().makeScale(1, -1, 1);
    m.matrixWorld.copy(f).multiply(c.matrixWorld);
    m.matrixWorldInverse.copy(m.matrixWorld).invert();
    m.projectionMatrix.copy(c.projectionMatrix);
    m.projectionMatrixInverse.copy(c.projectionMatrixInverse);
    this.shared.tMirror.value = this.black;
    this.rings.forEach((r) => (r.visible = false));
    this.renderer.setRenderTarget(rt);
    this.renderer.setClearColor(0, 0);
    this.renderer.clear();
    this.renderer.render(this.scene, m);
    this.rings.forEach((r) => (r.visible = r.material.uniforms.uOn.value > 0.01));
    this.shared.tMirror.value = rt.texture;
    this.shared.uMirrorOn.value = 1;
  }

  /** what is left of the picture before, 1 to 0 */
  private veil = 0;
  /** the next picture comes softly over the one on screen now: for a change of place that would be too fast as a movement */
  dissolve() {
    if (this.time === 0) return;
    this.post.keep();
    this.veil = 1;
    this.touch(2);
  }

  /** clouds, mist, rain and snow come and go slowly. Answers whether something is moving outside */
  private weather(dt: number) {
    const [a, b] = [this.sky, this.skyTo];
    let moved = false;
    for (const k of Object.keys(a) as (keyof Sky)[]) {
      const d = b[k] - a[k];
      if (!d) continue;
      // rain and snow start a little after the clouds
      const wait = d > 0 && (k === "rain" || k === "snow") && a.clouds < 0.55 ? 0 : 1;
      a[k] = Math.abs(d) < 0.002 ? b[k] : a[k] + d * (1 - Math.exp(-dt * 1.05)) * wait;
      moved = true;
    }
    const f = this.shared.uFlash;
    if (a.bolt > 0.5 && !this.calm) {
      this.bolt.next -= dt;
      if (this.bolt.next < 0) this.bolt = { next: 6 + Math.random() * 9, on: 1 };
    }
    if (this.bolt.on > 0) {
      this.bolt.on = Math.max(0, this.bolt.on - dt / 0.9);
      const t = 1 - this.bolt.on;
      // a flash, a short dark moment, and a second, weaker one
      f.value = a.bolt * (Math.exp(-(((t - 0.06) / 0.05) ** 2)) + 0.75 * Math.exp(-(((t - 0.27) / 0.09) ** 2)) + 0.22 * Math.exp(-(((t - 0.5) / 0.2) ** 2))) * 0.55;
      if (!this.bolt.on) f.value = 0;
      moved = true;
    }
    this.drops.show(a.rain, a.snow);
    return moved || a.rain > 0.01 || a.snow > 0.01;
  }

  /** did the camera move in the last picture, and where it was */
  moving = false;
  private stood: number[] = [];
  /** draws only when something moved */
  frame(dt: number, going: boolean) {
    this.time += dt;
    // a camera that is led from outside (the flight) moves too: added together, its pictures would smear
    const p = this.pose;
    const at = [p.x, p.y, p.z, p.yaw, p.pitch, p.fov, this.shared.uCut.value as number, ...(p.frame ?? [])];
    this.moving = going || at.length !== this.stood.length || at.some((v, i) => Math.abs(v - this.stood[i]) > 1e-5);
    this.stood = at;
    const moving = this.moving;
    this.shared.uTime.value = this.time;
    const moved = glideLight(this.now, this.target, 1 - Math.exp(-dt * 1.7));
    if (moved) {
      this.bind();
      this.touch(2);
    }
    if (this.weather(dt)) this.touch(2);
    this.still = moving ? 0 : this.still + dt;
    if (!moving && !this.dirty && !this.veil && this.post.full && this.quiet()) return false;
    this.dirty = Math.max(0, this.dirty - 1);
    this.placeCamera();
    this.setRoom(roomAt(this.pose.x, this.pose.y));
    const out = this.room === "terrace" || this.all ? 1 : this.air;
    if (Math.abs(this.eye - out) > 0.002) {
      this.eye += (out - this.eye) * (1 - Math.exp(-dt * 1.6));
      this.touch();
    }
    this.apply();
    this.renderer.info.reset();
    const { real, pictures } = this.layers;
    const home = real > 0.001;
    const flat = real < 0.999;
    this.post.last.uniforms.uBloom.value = 0.1 + 0.2 * real;
    this.post.last.uniforms.uVignette.value = 0.32 * real;
    this.post.last.uniforms.uDash.value = this.dash;
    this.getUsedTo(dt, real);
    if (!this.tower && this.all && home) this.scene.add((this.tower = floorsBelow(this.shared)), (this.core = coreCap(this.shared)));
    if (this.tower && this.core) {
      this.tower.visible = this.all;
      this.core.position.y = this.shared.uCut.value - 0.004;
      this.core.visible = this.all && this.shared.uCut.value < 3;
    }
    if (home) {
      this.reflections(moved);
      this.mirror();
    }
    // standing still, the whole picture moves by less than one point, another way every time, and all of them are added together.
    // Falling rain and snow would melt away in a long sum
    const falls = this.sky.rain + this.sky.snow > 0.01;
    const move = this.post.shift(!moving && !flat && !this.veil && !falls && this.still > 0.12 && moved < 0.002);
    // the sum shows finer things than one picture: the patterns are read as fine as the screen can show them
    this.shared.uBias.value = move ? -Math.log2(this.renderer.domElement.width / this.post.main.width) - 0.25 : 0;
    if (move) {
      const e = this.camera.projectionMatrix.elements;
      e[8] += (2 * move[0]) / this.post.main.width;
      e[9] += (2 * move[1]) / this.post.main.height;
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    }
    if (flat) this.fly(pictures);
    if (home) {
      const r = this.renderer;
      r.setRenderTarget(this.post.take(!!move && this.post.gathering));
      r.setClearColor(0x2a3340, 1);
      r.clear();
      r.render(this.scene, this.camera);
      if (flat) this.post.blend(1 - real);
    }
    // only the home itself: the pictures of the tower have their shadows from Blender
    this.post.contact(this.camera, home ? 0.85 * real : 0);
    const sun = this.sunOnScreen();
    sun.on *= real;
    this.post.finish(sun, this.time, move ? 40 : 0, move ?? undefined);
    if (this.veil > 0) {
      this.veil = Math.max(0, this.veil - dt / 1.1);
      this.post.veil(this.veil * this.veil * (3 - 2 * this.veil));
    }
    return true;
  }
  /** the eye needs a moment when it comes into another room */
  private getUsedTo(dt: number, real: number) {
    const u = this.post.last.uniforms;
    const to = this.probes.get(this.all ? "terrace" : this.room)?.rt.texture ?? null;
    if (!u.tRoomB.value) u.tRoomA.value = u.tRoomB.value = to ?? this.blackCube.texture;
    else if (to && to !== u.tRoomB.value && u.uRoomMix.value >= 1) [u.tRoomA.value, u.tRoomB.value, u.uRoomMix.value] = [u.tRoomB.value, to, 0];
    if (u.uRoomMix.value < 1) {
      u.uRoomMix.value = Math.min(1, u.uRoomMix.value + dt / 1.4);
      this.touch();
    }
    const v = this.now.view;
    // outside and at night the light stays as it is
    u.uEye.value = this.all ? 0 : real * (1 - this.eye) * (v[0] + v[1] + 0.35 * v[2]);
  }
  /** the pictures of the flight, all in one go: every layer has its own part of the depth, so the closer picture covers the one behind it */
  private fly(list: Sheet[]) {
    const r = this.renderer;
    const on = new Map(list.map((s) => [s.name, s]));
    const torn = this.drawn("back");
    for (const [name, { pic }] of this.pictures) pic.set(on.get(name), this.base, torn);
    r.setRenderTarget(this.post.take(true));
    r.setClearColor(0x2a3340, 1);
    r.clear();
    r.render(this.trip, this.camera);
  }
  /** at most one side of one room for each picture of the page: what is missing comes first, then what stands in an old light */
  private reflections(moved: number) {
    const now: RoomKey = this.all ? "terrace" : this.room;
    if (!this.probes.get(now)?.key) return void this.probe(now, true);
    if (this.all) return void this.probe(now);
    const near = [...seenFrom(this.room)].filter((k) => k !== now && this.rooms.has(k));
    const first = near.find((k) => !this.probes.get(k)?.key);
    if (first) {
      this.probe(first);
      return this.touch();
    }
    if (this.probe(now)) return this.touch();
    if (moved < 0.002 && near.some((k) => this.probe(k))) this.touch();
  }
  /** water, stars and curtains keep moving at a slower pace when the visitor stands still */
  private beat = 0;
  private quiet() {
    this.beat = (this.beat + 1) % 2;
    return this.beat !== 0;
  }
  private sunOnScreen() {
    const l = this.now;
    const v = new THREE.Vector3().fromArray(l.dir).multiplyScalar(400).add(this.camera.position).project(this.camera);
    const on = v.z < 1 ? Math.max(0, 1 - Math.max(Math.abs(v.x), Math.abs(v.y)) / 1.9) : 0;
    return { x: v.x * 0.5 + 0.5, y: v.y * 0.5 + 0.5, on: on * (l.view[2] * 0.2 + l.view[0] * 0.18 + l.view[1] * 0.1) };
  }

  /** slower computers get fewer points, not less light */
  measure(ms: number) {
    if (!this.veil && this.size.measure(ms)) this.resize(this.w, this.h);
  }

  dispose() {
    this.disposed = true;
    this.chores.stop();
    this.tilePics.dispose();
    this.empty();
    this.kept.forEach((m) => m.dispose());
    this.fitting.forEach((t) => (t.depthTexture?.dispose(), t.dispose()));
    [this.life, this.drops.group].forEach((g) => g.traverse((n) => {
      const m = n as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    }));
    (this.view.material.uniforms.tRidge.value as THREE.Texture).dispose();
    this.tower?.geometry.dispose();
    this.core?.geometry.dispose();
    (this.core?.material as THREE.Material | undefined)?.dispose();
    (this.tower?.material as THREE.Material | undefined)?.dispose();
    this.leafTex?.dispose();
    void this.film?.then((t) => ((t.image as ImageBitmap).close(), t.dispose())).catch(() => undefined);
    this.rings.forEach((m) => {
      m.geometry.dispose();
      m.material.dispose();
    });
    this.view.geometry.dispose();
    this.mats.forEach((m) => m.dispose());
    [...this.views.values(), this.black].forEach((t) => {
      (t.image as ImageBitmap | undefined)?.close?.();
      t.dispose();
    });
    this.pictures.forEach((p) => p.pic.dispose());
    this.behinds.forEach((t) => t.dispose());
    this.behinds.clear();
    this.behindMesh?.geometry.dispose();
    this.behindMesh?.material.dispose();
    dropGrids();
    this.pictureTex.forEach((p) => void p.then((t) => t.dispose()));
    this.blackCube.dispose();
    this.mirrorRT?.dispose();
    this.post.dispose();
    this.renderer.dispose();
  }
}
