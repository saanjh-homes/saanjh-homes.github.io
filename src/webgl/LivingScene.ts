import * as THREE from "three";
import { drawBolt } from "./bolt";
import { homeCut } from "./camera";
import { LOOKS, type Look, type Mood } from "./looks";
import { QUAD_VERT } from "./shaders/common";
import { FOG_FRAG, MIX_FRAG, SCENE_FRAG, TRAIL_FRAG } from "./shaders/scene";
import { RAIN_FRAG, RAIN_VERT, SNOW_FRAG, SNOW_VERT } from "./shaders/particles";
import { Shooting } from "./shooting";
import { MADE } from "./world/bitmap";

const DIR = "/scene/";
/** looks that have the tower as a sharp picture of its own (website-tools/tower_hd.py scene) */
const SHARP: Look[] = ["sunset"];
type Uniforms = Record<string, THREE.IUniform>;

export type SceneOptions = { canvas: HTMLCanvasElement; calm: boolean; small: boolean; onStep?: (part: number) => void; onReady?: () => void; onLost?: () => void };

/**
 * The homepage view as a living picture.
 * The Blender pictures are mixed on the graphics card, then rain, snow, fog, moon, stars, lightning, wind and the chosen floors
 * are drawn on top. Distance and floor numbers come from two small data maps, so every effect knows what stands in front.
 */
export class LivingScene {
  readonly renderer: THREE.WebGLRenderer;
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new THREE.PlaneGeometry(2, 2);
  private readonly loader = new THREE.TextureLoader();
  private readonly pictures = new Map<Look, THREE.Texture>();
  private readonly pending = new Map<Look, Promise<void>>();
  /** the tower three times finer, for large screens. It comes after everything else and fades in */
  private readonly towers = new Map<Look, THREE.Texture | null>();
  private towerRT: THREE.WebGLRenderTarget | null = null;
  private quiet = false;
  private readonly mixRT: THREE.WebGLRenderTarget;
  private readonly fogRT: THREE.WebGLRenderTarget;
  private trail: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private readonly mixMat: THREE.ShaderMaterial;
  private readonly fogMat: THREE.ShaderMaterial;
  private readonly trailMat: THREE.ShaderMaterial;
  private readonly mainMat: THREE.ShaderMaterial;
  private readonly rainMat: THREE.ShaderMaterial;
  private readonly snowMat: THREE.ShaderMaterial;
  private readonly stage = new THREE.Scene();
  private readonly pass: THREE.Mesh;
  private readonly passScene = new THREE.Scene();
  private readonly rain: THREE.Mesh;
  private readonly snow: THREE.Points;
  private readonly boltTex: THREE.CanvasTexture;
  private readonly boltCtx: CanvasRenderingContext2D;
  private readonly now: Mood;
  private target: Mood;
  private started = false;
  private disposed = false;
  private mixKey = "";
  private time = 0;
  private w = 1;
  private h = 1;
  private pixel = 1;
  private readonly maxPixel: number;
  private slow = 0;
  private lowered = false;
  private fast = 0;
  private readonly view = new THREE.Vector4(0, 0, 1, 1);
  private readonly pointer = new THREE.Vector2(0.5, 0.5);
  private readonly lean = new THREE.Vector2();
  private pointerOn = 0;
  private readonly was = new THREE.Vector2(0.5, 0.5);
  private stir = 0;
  private readonly star = new Shooting();
  private flashIn = 4;
  private flashT = -1;
  private calm: boolean;
  private readonly small: boolean;
  private readonly onLost?: () => void;

  constructor({ canvas, calm, small, onStep, onReady, onLost }: SceneOptions) {
    this.calm = calm;
    this.small = small;
    this.onLost = onLost;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    this.renderer.autoClear = false;
    this.maxPixel = small ? 1.5 : 2;
    this.pixel = Math.min(window.devicePixelRatio || 1, this.maxPixel);
    canvas.addEventListener("webglcontextlost", this.lost, false);

    const half = { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false } as const;
    this.mixRT = new THREE.WebGLRenderTarget(small ? 1408 : 2304, small ? 792 : 1296, { ...half, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.fogRT = new THREE.WebGLRenderTarget(8, 8, half);
    const t = () => new THREE.WebGLRenderTarget(192, 108, half);
    this.trail = [t(), t()];

    const c = document.createElement("canvas");
    c.width = 384;
    c.height = 768;
    this.boltCtx = c.getContext("2d")!;
    this.boltCtx.fillRect(0, 0, c.width, c.height);
    this.boltTex = new THREE.CanvasTexture(c);

    const maps: Uniforms = { uMapsA: { value: null }, uMapsB: { value: null } };
    const shared: Uniforms = { ...maps, uView: { value: this.view }, uTime: { value: 0 }, uWind: { value: 0.2 }, uRes: { value: new THREE.Vector2(1, 1) } };
    const mat = (fragmentShader: string, uniforms: Uniforms, extra: THREE.ShaderMaterialParameters = {}) =>
      new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

    this.mixMat = mat(MIX_FRAG, { uMap: { value: null }, uWeight: { value: 0 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
    this.trailMat = mat(TRAIL_FRAG, { uPrev: { value: null }, uPointer: { value: new THREE.Vector2(0.5, 0.3) }, uOn: { value: 0 }, uFade: { value: 1 }, uGain: { value: 0.1 }, uRadius: { value: 0.2 }, uRatio: { value: 1.6 } });
    this.fogMat = mat(FOG_FRAG, { ...shared, uTrail: { value: null }, uFog: { value: 0 }, uFogHeight: { value: 11 }, uSteps: { value: small ? 9 : 14 } });
    this.mainMat = mat(SCENE_FRAG, {
      ...shared,
      uMixed: { value: this.mixRT.texture }, uFogMap: { value: this.fogRT.texture }, uMoon: { value: null }, uBolt: { value: this.boltTex },
      uShift: { value: new THREE.Vector2() }, uMoonAt: { value: new THREE.Vector3(0.7346, 0.5114, 0.0165) },
      uDusk: { value: 0 }, uLights: { value: 0 }, uCloud: { value: 0 }, uStars: { value: 0 }, uStar: { value: new THREE.Vector4(0, 0, 1, 0) }, uStarRun: { value: new THREE.Vector2(-1, 0) }, uMoonOn: { value: 0 }, uFogTone: { value: 0 }, uHaze: { value: 0 },
      uFlash: { value: 0 }, uBoltAt: { value: new THREE.Vector2(0.1, 0.3) }, uBoltOn: { value: 0 }, uDim: { value: 0 }, uPick: { value: 0 }, uOne: { value: 18 }, uSharp: { value: 0 }, uTower: { value: null }, uNumbers: { value: null }, uFloors: { value: new THREE.Vector2(16, 20) }, uTrail: { value: null }, uStir: { value: 0 }, uCalm: { value: calm ? 0 : 1 }, uGrain: { value: 0.022 },
    });

    this.pass = new THREE.Mesh(this.quad, this.mixMat);
    this.pass.frustumCulled = false;
    this.passScene.add(this.pass);
    const main = new THREE.Mesh(this.quad, this.mainMat);
    main.frustumCulled = false;
    this.stage.add(main);

    // drops and flakes: only random seeds, all movement happens on the graphics card
    const seeds = (n: number) => Float32Array.from({ length: n * 4 }, () => Math.random());
    const drops = small ? 2600 : 4400;
    const rg = new THREE.InstancedBufferGeometry();
    rg.index = this.quad.index;
    rg.setAttribute("position", this.quad.attributes.position);
    rg.setAttribute("uv", this.quad.attributes.uv);
    rg.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds(drops), 4));
    rg.instanceCount = drops;
    const drawn: THREE.ShaderMaterialParameters = { transparent: true, blending: THREE.NormalBlending };
    // the light behind every drop comes from the picture itself, after dark and in a flash too
    const { uMixed, uDusk, uFlash } = this.mainMat.uniforms;
    const falls = { uMixed, uDusk, uFlash };
    this.rainMat = mat(RAIN_FRAG, { ...shared, ...falls, uAmount: { value: 0 } }, { ...drawn, side: THREE.DoubleSide, vertexShader: RAIN_VERT });
    this.rain = new THREE.Mesh(rg, this.rainMat);
    const flakes = small ? 4400 : 7000;
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(flakes * 3), 3));
    sg.setAttribute("aSeed", new THREE.BufferAttribute(seeds(flakes), 4));
    this.snowMat = mat(SNOW_FRAG, { ...shared, ...falls, uAmount: { value: 0 } }, { ...drawn, vertexShader: SNOW_VERT });
    this.snow = new THREE.Points(sg, this.snowMat);
    for (const o of [this.rain, this.snow]) {
      o.frustumCulled = false;
      o.visible = false;
      o.renderOrder = 2;
      this.stage.add(o);
    }

    const looks = Object.fromEntries(LOOKS.map((l) => [l, l === "sunset" ? 1 : 0])) as Mood["looks"];
    this.now = { looks, dusk: 0, lights: 0, stars: 0, moon: 0, clouds: 0.35, rain: 0, snow: 0, storm: 0, fog: 0, fogTone: 0, haze: 0, wind: 0.2, dim: 0, pick: 0, zoom: 1 };
    this.target = { ...this.now, looks: { ...looks } };

    this.start(maps, onStep).then(() => !this.disposed && onReady?.()).catch((e) => {
      console.error("scene:", e);
      onLost?.();
    });
  }

  private lost = (e: Event) => {
    e.preventDefault();
    this.onLost?.();
  };

  private async picture(file: string, color: boolean, mips = true) {
    const t = await this.loader.loadAsync(DIR + file);
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.generateMipmaps = mips;
    t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    if (this.disposed) t.dispose();
    else this.renderer.initTexture(t);
    return t;
  }

  private async start(maps: Uniforms, onStep?: (part: number) => void) {
    let done = 0;
    const step = <T,>(p: Promise<T>) => p.then((v) => (onStep?.(++done / 3), v));
    const [a, b] = await Promise.all([step(this.picture("maps_a.webp", false, false)), step(this.picture("maps_b.webp", false, false)), step(this.need("sunset"))]);
    maps.uMapsA.value = a;
    maps.uMapsB.value = b;
    this.started = true;
    this.picture("moon-full.webp", true).then((m) => (this.mainMat.uniforms.uMoon.value = m)).catch(() => undefined);
  }

  /** Loads a picture the first time a look needs it. Until it is there the scene keeps the light it has. */
  need(look: Look) {
    let p = this.pending.get(look);
    if (!p) {
      p = this.picture(`${look}${this.small ? "-m" : ""}.webp${look === "night" ? MADE : ""}`, true).then((t) => {
        this.pictures.set(look, t);
      });
      p.catch(() => this.pending.delete(look));
      this.pending.set(look, p);
    }
    return p;
  }

  /** The rest of the pictures, one after the other, when the page is quiet. */
  async loadRest(order: Look[]) {
    this.quiet = true;
    for (const l of order) {
      if (this.disposed) return;
      await this.need(l).catch(() => undefined);
    }
  }

  /** Calm view: the picture stands still, only the light still changes. */
  setCalm(v: boolean) {
    this.calm = v;
    this.mainMat.uniforms.uCalm.value = v ? 0 : 1;
  }
  setMood(m: Mood) {
    this.target = m;
  }
  setFloors(from: number, to: number, one: number) {
    this.mainMat.uniforms.uFloors.value.set(from, to);
    this.mainMat.uniforms.uOne.value = one;
  }
  /** x and y from 0 to 1 inside the canvas, y up. on: 1 while the pointer is over the scene */
  setPointer(x: number, y: number, on: number) {
    this.pointer.set(x, y);
    this.pointerOn = on;
  }
  /** Place in the picture (0 to 1, y up) to a place on the canvas (0 to 1, y down) */
  toScreen([x, y]: [number, number]): [number, number] {
    return [(x - this.view.x) / this.view.z, 1 - (y - this.view.y) / this.view.w];
  }
  /** The other way round: canvas position (0 to 1, y up) to picture position */
  pictureAt(x: number, y: number): [number, number] {
    return [this.view.x + x * this.view.z, this.view.y + y * this.view.w];
  }

  /** the part of the picture that is on screen now */
  cutout() {
    return { x: this.view.x, y: this.view.y, w: this.view.z, h: this.view.w };
  }

  /** points on the screen for one CSS pixel. Never more than an 8 million point screen needs: above that nobody sees a difference, but every picture takes longer */
  private top() {
    return Math.min(window.devicePixelRatio || 1, this.maxPixel, Math.sqrt(8.3e6 / (this.w * this.h)));
  }

  resize(w: number, h: number) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    if (!this.lowered) this.pixel = this.top();
    this.pixel = Math.min(this.pixel, this.top());
    this.renderer.setPixelRatio(this.pixel);
    this.renderer.setSize(this.w, this.h, false);
    const k = this.pixel * (this.small ? 0.36 : 0.45);
    this.fogRT.setSize(Math.ceil(this.w * k), Math.ceil(this.h * k));
    this.mainMat.uniforms.uRes.value.set(this.w * this.pixel, this.h * this.pixel);
  }

  /** If the device cannot keep up, draw fewer pixels. If it can, go back up slowly. */
  private adapt(dt: number) {
    if (dt > 0.25) return;
    if (dt > 1 / 42) this.slow += dt;
    else this.slow = Math.max(0, this.slow - dt * 0.5);
    this.fast = dt < 1 / 57 ? this.fast + dt : 0;
    const top = this.top();
    const low = Math.min(top, Math.max(0.4, Math.sqrt(1.1e6 / (this.w * this.h))));
    if (this.slow > 1.6 && this.pixel > low) {
      this.pixel = Math.max(low, this.pixel * 0.82);
      this.lowered = true;
      this.slow = 0;
      this.fogMat.uniforms.uSteps.value = this.pixel < 1 ? 8 : 11;
      this.resize(this.w, this.h);
    } else if (this.fast > 14 && this.pixel < top) {
      this.pixel = Math.min(top, this.pixel * 1.12);
      this.fast = 0;
      this.resize(this.w, this.h);
    }
  }

  private glide(dt: number) {
    const n = this.now;
    const t = this.target;
    const k = (tau: number) => (this.calm ? 1 - Math.exp(-dt / Math.min(tau, 0.5)) : 1 - Math.exp(-dt / tau));
    let sum = 0;
    for (const l of LOOKS) {
      if (t.looks[l] > 0.004) this.need(l);
      sum += t.looks[l];
    }
    const ready = LOOKS.every((l) => t.looks[l] < 0.004 || this.pictures.has(l));
    if (ready && sum > 0) {
      const a = k(0.62);
      for (const l of LOOKS) {
        n.looks[l] += (t.looks[l] - n.looks[l]) * a;
        if (Math.abs(n.looks[l] - t.looks[l]) < 0.0008) n.looks[l] = t.looks[l];
      }
      n.dusk += (t.dusk - n.dusk) * a;
      n.haze += (t.haze - n.haze) * a;
    }
    for (const [key, tau] of [["lights", 0.7], ["stars", 0.8], ["moon", 0.8], ["clouds", 1], ["rain", 0.9], ["snow", 0.9], ["storm", 0.6], ["fog", 1.1], ["fogTone", 0.8], ["wind", 1.6], ["dim", 0.45], ["pick", 0.3], ["zoom", 0.6]] as const) n[key] += (t[key] - n[key]) * k(tau);
  }

  private run(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget) {
    this.pass.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.passScene, this.cam);
  }

  private mix() {
    const used = LOOKS.filter((l) => this.now.looks[l] > 0.002 && this.pictures.has(l));
    const key = used.map((l) => l + this.now.looks[l].toFixed(4)).join();
    if (key === this.mixKey) return;
    this.mixKey = key;
    this.blend(used, this.pictures, this.mixRT);
  }

  private async needTower(l: Look) {
    if (this.towers.has(l)) return;
    this.towers.set(l, null);
    try {
      const u = this.mainMat.uniforms;
      if (!u.uNumbers.value) {
        const n = await this.picture("tower-floors.webp", false, false);
        n.minFilter = n.magFilter = THREE.NearestFilter;
        u.uNumbers.value = n;
      }
      const t = await this.picture(`tower-${l}${this.small ? "-m" : ""}.webp`, true);
      if (!this.disposed) this.towers.set(l, t);
    } catch {
      // the homepage picture itself is there: it stays as it is
    }
  }
  /** mixes the sharp towers with the same weights as the pictures. Only when the screen shows more points than the homepage picture has */
  private sharpen(dt: number) {
    const u = this.mainMat.uniforms;
    const wide = (this.w * this.pixel) / this.view.z > this.mixRT.width * 1.08;
    const used = LOOKS.filter((l) => this.now.looks[l] > 0.002);
    const can = this.quiet && wide && used.every((l) => SHARP.includes(l));
    if (can) used.forEach((l) => void this.needTower(l));
    const there = can && used.every((l) => this.towers.get(l));
    u.uSharp.value += ((there ? 1 : 0) - u.uSharp.value) * (1 - Math.exp(-dt / (there ? 0.5 : 0.18)));
    if (!there) return;
    const key = used.map((l) => l + this.now.looks[l].toFixed(4)).join();
    if (key === this.towerKey) return;
    this.towerKey = key;
    this.towerRT ??= new THREE.WebGLRenderTarget(this.small ? 645 : 1290, this.small ? 1741 : 3482, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    u.uTower.value = this.towerRT.texture;
    this.blend(used, this.towers, this.towerRT);
  }
  private towerKey = "";
  private blend(used: Look[], from: Map<Look, THREE.Texture | null>, to: THREE.WebGLRenderTarget) {
    this.renderer.setRenderTarget(to);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear();
    used.forEach((l, i) => {
      to.texture.generateMipmaps = i === used.length - 1;
      this.mixMat.uniforms.uMap.value = from.get(l);
      this.mixMat.uniforms.uWeight.value = this.now.looks[l];
      this.run(this.mixMat, to);
    });
  }

  private lightning(dt: number) {
    const u = this.mainMat.uniforms;
    if (this.calm || this.now.storm < 0.4) {
      u.uFlash.value = u.uBoltOn.value = 0;
      this.flashIn = 1.6;
      this.flashT = -1;
      return;
    }
    if (this.flashT < 0) {
      this.flashIn -= dt;
      if (this.flashIn <= 0) {
        drawBolt(this.boltCtx);
        this.boltTex.needsUpdate = true;
        const left = Math.random() < 0.55;
        // stay inside the part of the picture that this screen shows
        const lo = this.view.x + (left ? 0.02 : 0.62) * this.view.z;
        u.uBoltAt.value.set(lo + Math.random() * 0.16 * this.view.z, 0.276);
        this.flashT = 0;
      }
      return;
    }
    this.flashT += dt;
    const s = this.flashT;
    // one soft double flash, then a pause: far below three flashes in a second
    const e = Math.exp(-(((s - 0.09) / 0.05) ** 2)) * 0.8 + (s > 0.34 ? Math.min(1, (s - 0.34) / 0.06) * Math.exp(-Math.max(0, s - 0.4) / 0.24) : 0);
    u.uFlash.value = e * this.now.storm;
    u.uBoltOn.value = Math.min(1, e * 1.2) * this.now.storm;
    if (s > 2) {
      this.flashT = -1;
      this.flashIn = 3 + Math.random() * 5;
      u.uFlash.value = u.uBoltOn.value = 0;
    }
  }

  /** a shooting star needs a place in the part of the sky that this screen shows, away from the moon */
  private shoot(dt: number) {
    const u = this.mainMat.uniforms;
    if (this.star.tick(dt, this.calm ? 0 : this.now.stars)) {
      const v = this.view;
      const wide = this.w > this.h;
      const moon = u.uMoonAt.value as THREE.Vector3;
      const s = u.uStar.value as THREE.Vector4;
      for (let i = 0; i < 12; i++) {
        const right = Math.random() < 0.5 ? 1 : -1;
        const long = v.z * (wide ? 0.44 + Math.random() * 0.14 : 0.9);
        const fall = (wide ? 0.2 + Math.random() * 0.2 : 0.35 + Math.random() * 0.25) * long;
        const edge = 0.03 + Math.random() * (wide ? 0.2 : 0.06);
        s.set(v.x + v.z * (right > 0 ? edge : 1 - edge), v.y + v.w * (0.99 - Math.random() * 0.1), right * long, -fall);
        // how far the moon is from this line, in picture widths
        const l = Math.hypot(s.z, s.w);
        const off = Math.abs((moon.x - s.x) * (-s.w / l) + ((moon.y - s.y) * 9 * (s.z / l)) / 16);
        if (off > 0.05) break;
      }
    }
    u.uStarRun.value.set(this.star.run, this.now.stars);
  }

  frame(dt: number) {
    if (!this.started || this.disposed) return;
    this.adapt(dt);
    const step = Math.min(dt, 0.05);
    if (!this.calm) this.time += step;
    this.glide(step);
    this.mix();
    this.lightning(step);
    const n = this.now;

    const a = this.w / this.h;
    const c = homeCut(a, n.zoom);
    this.view.set(c.x, c.y, c.w, c.h);
    this.sharpen(step);

    // on a phone the moon stands left of the tower, on a wide screen right of it
    if (a < 1) this.mainMat.uniforms.uMoonAt.value.set(0.4333, 0.7018, 0.0145);
    else this.mainMat.uniforms.uMoonAt.value.set(0.7346, 0.5114, 0.0165);

    const kx = 1 - Math.exp(-step / 0.5);
    const goal = this.calm || this.pointerOn === 0 ? [0, 0] : [(this.pointer.x - 0.5) * 2, (this.pointer.y - 0.5) * 2];
    this.lean.x += (goal[0] - this.lean.x) * kx;
    this.lean.y += (goal[1] - this.lean.y) * kx;

    const u = this.mainMat.uniforms;
    u.uTime.value = this.time;
    u.uWind.value = n.wind;
    u.uShift.value.set(this.lean.x * 0.75, this.lean.y * 0.28);
    u.uDusk.value = n.dusk;
    u.uLights.value = n.lights;
    u.uCloud.value = n.clouds;
    u.uStars.value = n.stars;
    u.uMoonOn.value = u.uMoon.value ? n.moon : 0;
    this.shoot(step);
    u.uFogTone.value = n.fogTone;
    u.uHaze.value = n.haze;
    u.uDim.value = n.dim;
    u.uPick.value = n.pick;

    // the pointer opens the fog. It closes again in about two and a half seconds
    const t = this.trailMat.uniforms;
    t.uPrev.value = this.trail[0].texture;
    t.uPointer.value.copy(this.pointer);
    t.uOn.value = this.pointerOn;
    t.uFade.value = Math.exp(-step / 1.0);
    t.uGain.value = 1 - Math.exp(-step / 0.22);
    t.uRatio.value = a;
    t.uRadius.value = a < 1 ? 0.13 : 0.12 * a;
    this.run(this.trailMat, this.trail[1]);
    this.trail = [this.trail[1], this.trail[0]];
    // how lively the pointer moves, in screen widths per second. Plants near it answer
    const speed = this.pointerOn ? this.pointer.distanceTo(this.was) / Math.max(dt, 0.004) : 0;
    this.was.copy(this.pointer);
    this.stir += (Math.min(1, 0.18 * this.pointerOn + speed * 1.6) - this.stir) * (1 - Math.exp(-step / (speed * 1.6 > this.stir ? 0.12 : 1.1)));
    u.uTrail.value = this.trail[0].texture;
    u.uStir.value = this.stir;
    const f = this.fogMat.uniforms;
    f.uTrail.value = this.trail[0].texture;
    f.uFog.value = n.fog;
    this.run(this.fogMat, this.fogRT);

    this.rain.visible = n.rain > 0.01;
    this.snow.visible = n.snow > 0.01;
    this.rainMat.uniforms.uAmount.value = Math.min(1, n.rain);
    this.snowMat.uniforms.uAmount.value = Math.min(1, n.snow);

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.stage, this.cam);
  }

  dispose() {
    this.disposed = true;
    this.star.dispose();
    this.renderer.domElement.removeEventListener("webglcontextlost", this.lost);
    for (const t of [...this.pictures.values(), ...this.towers.values()]) t?.dispose();
    this.towerRT?.dispose();
    for (const k of ["uMapsA", "uMapsB", "uMoon", "uNumbers"]) (this.mainMat.uniforms[k].value as THREE.Texture | null)?.dispose();
    this.boltTex.dispose();
    for (const r of [this.mixRT, this.fogRT, ...this.trail]) r.dispose();
    for (const m of [this.mixMat, this.fogMat, this.trailMat, this.mainMat, this.rainMat, this.snowMat]) m.dispose();
    this.rain.geometry.dispose();
    this.snow.geometry.dispose();
    this.quad.dispose();
    this.renderer.dispose();
    // give the graphics memory back at once when the page is left for good
    const { renderer } = this;
    setTimeout(() => !renderer.domElement.isConnected && renderer.forceContextLoss(), 0);
  }
}
