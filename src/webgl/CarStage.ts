import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Car } from "@/data/cars";
import { Finish } from "./tower/finish";

type Id = Car["id"];
type Paint = { a: string; b: string; metal: number; rough: number; flake: string; amount: number };
const PAINT: Record<Id, Paint> = {
  coupe: { a: "#0e7a66", b: "#042824", metal: 0.74, rough: 0.25, flake: "#8cffea", amount: 0.1 },
  hybrid: { a: "#a00603", b: "#420100", metal: 0.1, rough: 0.28, flake: "#ff8a70", amount: 0.03 },
  suv: { a: "#14171c", b: "#040506", metal: 0.85, rough: 0.3, flake: "#8f9aab", amount: 0.3 },
  wedge: { a: "#8dbbda", b: "#4e86ae", metal: 0.42, rough: 0.26, flake: "#dcf1ff", amount: 0.08 },
  track: { a: "#1a5226", b: "#06160a", metal: 0.72, rough: 0.24, flake: "#b4ff8c", amount: 0.1 },
};

/* The masks are signed distances from Blender, in steps of 3 cm: below zero means inside. That keeps every edge sharp at any size. */
const SKIN = /* glsl */ `
  float cut(float v) { float w = max(fwidth(v), .035); return 1. - smoothstep(-w, w, v); }
  void lay(float f, vec3 c, float r, float m, float k) { sCol = mix(sCol, c, f); sRough = mix(sRough, r, f); sMetal = mix(sMetal, m, f); sCoat = mix(sCoat, k, f); }
`;

/* Under the car little light arrives: low surfaces that look up, and everything between the wheels, stay dark. */
const LOW = /* glsl */ `
  { float up = inverseTransformDirection(normal, viewMatrix).y, in_ = 1. - smoothstep(.62, .98, abs(vObj.z)), near_ = 1. - smoothstep(.10, .40, vObj.y);
    outgoingLight *= 1. - near_ * max(smoothstep(.2, .8, abs(up)) * .90, in_ * .55); }`;

const shared = { uLamp: { value: 1 } };

/** Behind the glass: the light of the hall through the windows on the other side, two seats, the dashboard and the wheel. uCabin = x of the front seats, lower and upper edge of the side windows, half width. uRear = x of the seats behind, 0 = none */
const CABIN = /* glsl */ `
  float blob(vec2 p, vec2 c, vec2 r, float e) { return 1. - smoothstep(1. - e, 1. + e, length((p - c) / r)); }
  vec3 cabin(vec3 p, vec3 d) {
    float side = d.z > 0. ? 1. : -1., t = max(0., (side * uCabin.w - p.z) / (abs(d.z) < 1e-3 ? side * 1e-3 : d.z)); vec3 q = p + d * t;
    // the ray leaves through the other side window, or it ends in dark leather
    float out_ = smoothstep(uCabin.y - .02, uCabin.y + .05, q.y) * (1. - smoothstep(uCabin.z - .10, uCabin.z, q.y)) * (1. - smoothstep(.75, 1.05, abs(q.x - uCabin.x)));
    vec3 c = mix(vec3(.0035, .0032, .003), vec3(.036, .042, .052), out_);
    // only dark shapes in front of the light, as in a real parked car
    for (int i = 0; i < 4; i++) {
      float z = (i < 2 ? side : -side) * .38, x = i == 1 || i == 3 ? uRear : uCabin.x, k = (z - p.z) / (abs(d.z) < 1e-3 ? side * 1e-3 : d.z); if (k < 0. || x == 0.) continue;
      vec2 s = (p + d * k).xy; s.x -= x + (s.y - uCabin.y) * .30; float h = s.y - uCabin.y;
      // a sport seat in one piece: wide shoulders, a narrow round top
      float half_ = mix(.115, .06, smoothstep(.02, .17, h)), seat = (1. - smoothstep(half_ - .008, half_ + .008, abs(s.x))) * (1. - smoothstep(.205, .225, h + s.x * s.x * 8.));
      c = mix(c, vec3(.0042, .0037, .0034) * (.7 + 1.3 * smoothstep(-.1, .2, h)), seat);
      if (i == (side > 0. ? 0 : 2)) { float w = abs(length((s - vec2(-.62, -.05)) / vec2(.05, .17)) - 1.); c = mix(c, vec3(.003), 1. - smoothstep(.10, .2, w)); }
    }
    return c;
  }`;

function skinMaterial(paint: Paint, suv: boolean, cabin: THREE.Vector4) {
  const m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: paint.rough, metalness: paint.metal, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 0.35, side: THREE.DoubleSide });
  const f = new THREE.Color(paint.flake);
  const own = { uCabin: { value: cabin }, uRear: { value: suv ? cabin.x + 1.0 : 0 }, uLamp: shared.uLamp, uPaintA: { value: new THREE.Color(paint.a) }, uPaintB: { value: new THREE.Color(paint.b) }, uFlake: { value: new THREE.Vector4(f.r, f.g, f.b, paint.amount) } };
  m.defines = { ...m.defines, ...(suv ? { SUV: 1 } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 _maska, _maskb; varying vec4 vMa, vMb; varying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMa = _maska; vMb = _maskb; vObj = position * 3.;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec4 vMa, vMb; varying vec3 vObj; uniform float uLamp; uniform vec3 uPaintA, uPaintB; uniform vec4 uFlake, uCabin; uniform float uRear;\nvec3 sCol; ${CABIN} float sRough, sMetal, sCoat; vec3 sGlow;\n${SKIN}\nfloat h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        float face = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)));
        sCol = mix(uPaintA, uPaintB, pow(face, 1.6)); sRough = roughness; sMetal = metalness; sCoat = 1.; sGlow = vec3(0.);
        vec3 fp = vObj * 620.; float seen = 1. - smoothstep(.35, 1.1, length(fwidth(fp)));
        sCol = mix(sCol, uFlake.rgb, step(.86, h31(floor(fp))) * uFlake.a * 2.2 * seen + uFlake.a * .22);
        #ifdef SUV
          lay(cut(vMa.x), vec3(.009), .42, 0., .15); lay(cut(vMa.z), vec3(.004), .06, 0., 1.); lay(cut(vMa.y), vec3(.005, .007, .008), .02, 0., 1.);
          float lm = cut(vMb.x), rear = step(0., vObj.x); lay(lm, mix(vec3(.010, .011, .013), vec3(.10, .003, .004), rear), .05, 0., 1.);
          float g1 = cut((abs(vMa.w) - .07)), g2 = cut((abs(vMb.y) - .07)), g3 = cut((abs(vMb.z) - .07)); lay(max(g1, max(g2, g3)), vec3(.0015), .8, 0., 0.);
        #else
          lay(cut(vMa.x), vec3(.010), .38, 0., .3); lay(cut(vMa.y), vec3(.004, .006, .007), .02, 0., 1.); lay(cut(vMa.z), vec3(.72, .71, .69), .14, 1., .3); lay(cut(vMa.w), vec3(.003), .6, 0., 0.);
          lay(cut(vMb.x), vec3(.012, .012, .014), .05, 0., 1.);
          float ld = cut(vMb.y), tl = cut(vMb.z); lay(ld, vec3(.8), .3, 0., 0.); lay(tl, vec3(.3, .01, .01), .15, 0., 1.);
          sGlow = ld * vec3(1., .90, .76) * (.35 + 5.5 * uLamp) + tl * vec3(1., .03, .015) * (.10 + 1.0 * uLamp);
        #endif
        float pane = cut(vMa.y); if (pane > .01) sGlow += cabin(vObj, normalize(vObj - cameraPosition)) * pane;
        diffuseColor.rgb = sCol;`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = sRough;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = sMetal;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += sGlow;")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.clearcoat = sCoat;")
      .replace("#include <opaque_fragment>", `${LOW}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => (suv ? "skin-suv" : "skin");
  return m;
}

/** where the side windows of a car are, read from the points of its glass */
function cabinOf(root: THREE.Object3D) {
  const [x, y, z]: number[][] = [[], [], []];
  root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry;
    const mask = g?.getAttribute("_maska");
    if (!mask) return;
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i += 3) if (mask.getY(i) < -0.02 && Math.abs(p.getZ(i) * 3) > 0.45) {
      x.push(p.getX(i) * 3);
      y.push(p.getY(i) * 3);
      z.push(Math.abs(p.getZ(i) * 3));
    }
  });
  const at = (a: number[], k: number, or: number) => (a.length ? a.sort((p, q) => p - q)[Math.floor((a.length - 1) * k)] : or);
  return new THREE.Vector4(at(x, 0.03, -0.6) * 0.62 + at(x, 0.97, 1.2) * 0.38, at(y, 0.06, 0.9), at(y, 0.97, 1.25), at(z, 0.6, 0.65));
}

function partsMaterial(paint: Paint) {
  const m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", clearcoat: 1, clearcoatRoughness: 0.03, vertexColors: true, side: THREE.DoubleSide });
  const own = { uLamp: shared.uLamp, uPaintA: { value: new THREE.Color(paint.a) }, uPaint: { value: new THREE.Vector2(paint.rough, paint.metal) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 _look; varying vec4 vLook; varying vec3 vObj;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLook = _look; vObj = position * 3.;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec4 vLook; varying vec3 vObj; uniform float uLamp; uniform vec3 uPaintA; uniform vec2 uPaint;")
      .replace("#include <color_fragment>", "float pt = step(.98, vLook.w); diffuseColor.rgb = mix(vColor.rgb * vColor.rgb, uPaintA, pt); diffuseColor.a = 1.;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(vLook.x, uPaint.x, pt);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mix(vLook.y, uPaint.y, pt);")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vColor.rgb * vColor.rgb * (1. - pt) * vLook.w * 20. * mix(1., .28, step(vColor.g, .45) * step(.6, vColor.r)) * (.05 + .55 * uLamp);")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.clearcoat = mix(vLook.z, 1., pt);")
      .replace("#include <opaque_fragment>", `${LOW}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "parts";
  return m;
}

/** large soft light panels with a slow run from bright to dark, and only thin bright lines: the paint keeps its colour */
const PANELS = /* glsl */ `
          vec3 c = mix(vec3(.060, .070, .090), vec3(.010, .013, .019), smoothstep(-2., 46., el));
          c = mix(c, vec3(.016, .017, .020), smoothstep(1., -7., el));
          float side = soft(abs(az), 38., 142., 20.);
          c += vec3(.90, .95, 1.) * side * (smoothstep(15., 29., el) * (1. - smoothstep(29., 31., el)) * 1.9 + soft(el, 38., 39.6, .7) * 3.4);
          float ends = 1. - smoothstep(18., 40., min(abs(az), 180. - abs(az)));
          c += vec3(1., .60, .30) * ends * soft(el, 5., 9., 1.6) * 2.6;
          if (d.y > .2) { vec2 q = d.xz / d.y; float in_ = soft(abs(q.x), -1., 2.1, .5); c += vec3(.95, .975, 1.) * in_ * (soft(q.y, -.62, .62, .10) * mix(.10, 1.9, smoothstep(-.6, .7, q.y)) + soft(abs(q.y), .98, 1.04, .02) * 6.5); }
          float line = soft(abs(d.z / max(-d.y, .02)), 1.9, 2.4, .1) * step(d.y, -.05); c += vec3(1., .60, .28) * line * .8;
          gl_FragColor = vec4(c, 1.);
        }`;
/** A dark hall with long light panels. Only used for reflections, so it is one painted sphere. */
function hall() {
  const s = new THREE.Scene();
  s.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(40, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: "varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: `
        varying vec3 p;
        float soft(float v, float a, float b, float s) { return smoothstep(a - s, a + s, v) * (1. - smoothstep(b - s, b + s, v)); }
        void main() {
          vec3 d = normalize(p); float el = degrees(asin(d.y)), az = degrees(atan(d.z, d.x));
${PANELS}`,
      }),
    ),
  );
  return s;
}

const FLOOR_FRAG = /* glsl */ `
uniform sampler2D uMirror, uShadow; uniform vec3 uBack; uniform float uLight, uMirrorOn, uLines; uniform vec2 uRes; varying vec3 vW;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vW.xz), far = smoothstep(3.2, 11.5, r);
  float grain = vn(vW.xz * 5.) * .5 + vn(vW.xz * 23.) * .3 + vn(vW.xz * 90.) * .2;
  vec3 stone = vec3(.118, .132, .155) * (.80 + .34 * grain) * (1.15 - .5 * smoothstep(0., 6., r));
  float joint = min(abs(fract(vW.x / 1.2 + .5) - .5) * 1.2, abs(fract(vW.z / 1.2 + .5) - .5) * 1.2);
  stone *= 1. - .35 * (1. - smoothstep(.0, .006 + fwidth(joint), joint)) * (1. - far);
  vec2 su = vec2(vW.x / 7.2 + .5, .5 - vW.z / 3.6); float sh = su.x > 0. && su.x < 1. && su.y > 0. && su.y < 1. ? texture2D(uShadow, su).r : 0.;
  vec3 c = stone * (1. - .93 * sh);
  // two lit lines mark the stone bay
  float d = abs(abs(vW.z) - 1.72), run = 1. - smoothstep(2.6, 3.4, abs(vW.x));
  c += vec3(1., .62, .30) * (smoothstep(.022 + fwidth(d), .012, d) * 1.6 + exp(-d * 9.) * .16 + exp(-d * 2.4) * .035) * run * uLines;
  if (uMirrorOn > .5) {
    vec2 u = vec2(1. - gl_FragCoord.x / uRes.x, gl_FragCoord.y / uRes.y); vec3 m = vec3(0.); float lod = .8 + 1.4 * grain;
    for (float k = -2.; k <= 2.; k++) m += textureLod(uMirror, u + vec2((grain - .5) * .004, k * .0045), lod).rgb * (1. - abs(k) * .3) / 3.2;
    vec3 v = normalize(cameraPosition - vW); float fr = .20 + .62 * pow(1. - max(v.y, 0.), 4.);
    c += m * fr * (1. - far);
  }
  gl_FragColor = vec4(c * uLight, 1.);
  #include <tonemapping_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uBack, far);
  #include <colorspace_fragment>
}`;

const AIM = 0.3; // a little below the middle of the car, so that it stands in the upper part of the screen
type Loaded = { root: THREE.Group; shadow: THREE.Texture };

export type CarStageOptions = { canvas: HTMLCanvasElement; small: boolean; still: boolean; onProgress?: (v: number) => void; onReady?: (id: Id) => void; onLost?: () => void };

/** Five cars in a dark hall. Drag to turn. The light panels slide over the paint whenever a car arrives. */
export class CarStage {
  readonly renderer: THREE.WebGLRenderer;
  /** animated from outside with GSAP: the light in the hall and the turn of the light panels */
  readonly show = { light: 0, panels: -1.5, dolly: 1.1, lamps: 1 };
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  private readonly mirrorCam = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  private readonly mirror: THREE.WebGLRenderTarget;
  /** contact shadows, glow and the look of a photo */
  private readonly finish: Finish;
  private readonly floor: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  private readonly env: THREE.WebGLRenderTarget;
  private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private readonly images = new THREE.TextureLoader();
  private readonly cars = new Map<Id, Promise<Loaded>>();
  private current: Loaded | null = null;
  private readonly back = new THREE.Color("#373c44");
  private readonly wall: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private theta = 0.62;
  private phi = 0.13;
  private vTheta = 0;
  private idle = 0;
  private dragging = false;
  private touched = false;
  private pixel: number;
  private slow = 0;
  private size: [number, number] = [1, 1];
  private disposed = false;
  private readonly o: CarStageOptions;

  constructor(o: CarStageOptions) {
    this.o = o;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, powerPreference: "high-performance" }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    this.pixel = Math.min(Math.max(window.devicePixelRatio || 1, o.small ? 0 : 1.25), 1.5);
    this.finish = new Finish(r, !o.small, this.pixel > 1.4 ? 2 : 4, 0.32, 0.16, [1.32, 1.22]);
    o.canvas.addEventListener("webglcontextlost", this.lost);
    const pm = new THREE.PMREMGenerator(r);
    const h = hall();
    this.env = pm.fromScene(h, 0.004, 0.1, 100, { size: o.small ? 256 : 512 });
    h.traverse((x) => {
      const m = x as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    });
    pm.dispose();
    this.scene.environment = this.env.texture;
    this.mirror = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const mat = new THREE.ShaderMaterial({
      vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: FLOOR_FRAG,
      uniforms: { uMirror: { value: this.mirror.texture }, uShadow: { value: null }, uBack: { value: this.back }, uLight: { value: 0 }, uLines: { value: 1 }, uMirrorOn: { value: o.small ? 0 : 1 }, uRes: { value: new THREE.Vector2(1, 1) } },
    });
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), mat);
    this.floor.rotation.x = -Math.PI / 2;
    this.scene.add(this.floor);
    // the wall behind: a soft light near the floor, dark above
    this.wall = new THREE.Mesh(
      new THREE.SphereGeometry(60, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uBack: { value: this.back }, uTop: { value: new THREE.Color("#292c31") } },
        vertexShader: "varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "uniform vec3 uBack, uTop; varying vec3 p; float h(vec2 q) { return fract(52.9829189 * fract(dot(q, vec2(.06711056, .00583715)))); } void main() { gl_FragColor = vec4(mix(uBack, uTop, smoothstep(.0, .30, normalize(p).y)) + (h(gl_FragCoord.xy) - .5) / 255., 1.);\n#include <colorspace_fragment>\n}",
      }),
    );
    this.wall.renderOrder = -1;
    this.scene.add(this.wall);
  }

  private lost = (e: Event) => {
    e.preventDefault();
    this.o.onLost?.();
  };

  load(car: Car) {
    let p = this.cars.get(car.id);
    if (!p) {
      p = Promise.all([this.loader.loadAsync(car.model, (e) => e.total && this.o.onProgress?.(e.loaded / e.total)), this.images.loadAsync(`/models/${car.id}-shadow.webp`)]).then(([g, shadow]) => {
        const paint = PAINT[car.id];
        const [skin, parts] = [skinMaterial(paint, car.id === "suv", cabinOf(g.scene)), partsMaterial(paint)];
        g.scene.traverse((x) => {
          const m = x as THREE.Mesh;
          if (!m.isMesh) return;
          (m.material as THREE.Material).dispose();
          m.material = (m.name || m.parent?.name || "").startsWith("skin") ? skin : parts;
        });
        return { root: g.scene, shadow };
      });
      p.catch(() => this.cars.delete(car.id));
      this.cars.set(car.id, p);
    }
    return p;
  }

  /** Puts a loaded car on the floor. The caller dims the light first. */
  async place(car: Car) {
    const c = await this.load(car);
    if (this.disposed) return;
    if (this.current) this.scene.remove(this.current.root);
    this.current = c;
    this.scene.add(c.root);
    this.floor.material.uniforms.uShadow.value = c.shadow;
    await this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
    this.o.onReady?.(car.id);
  }

  face(theta: number) {
    if (this.touched) return;
    this.theta = theta;
  }
  grab() {
    this.dragging = this.touched = true;
    this.vTheta = 0;
  }
  drag(dx: number, dy: number) {
    if (!this.dragging) return;
    this.vTheta = -dx * 0.0065;
    this.theta += this.vTheta;
    this.phi = Math.min(0.62, Math.max(0.045, this.phi + dy * 0.003));
  }
  drop() {
    this.dragging = false;
    this.idle = 0;
  }
  turn(by: number) {
    this.touched = true;
    this.vTheta = by;
    this.idle = 0;
  }

  resize(w: number, h: number) {
    this.size = [Math.max(1, w), Math.max(1, h)];
    this.renderer.setPixelRatio(this.pixel);
    this.renderer.setSize(...this.size, false);
    this.finish.resize(Math.round(w * this.pixel), Math.round(h * this.pixel));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const k = this.pixel * 0.5;
    this.mirror.setSize(Math.ceil(w * k), Math.ceil(h * k));
    this.floor.material.uniforms.uRes.value.set(w * this.pixel, h * this.pixel);
  }

  frame(dt: number) {
    if (this.disposed) return;
    if (dt < 0.25) {
      this.slow = dt > 1 / 40 ? this.slow + dt : Math.max(0, this.slow - dt * 0.4);
      if (this.slow > 1.8) {
        this.slow = 0;
        const f = this.floor.material.uniforms;
        if (f.uMirrorOn.value) f.uMirrorOn.value = 0; // first the reflection on the floor goes, then the resolution
        else if (this.pixel > 0.8) {
          this.pixel = Math.max(0.8, this.pixel * 0.82);
          this.resize(...this.size);
        }
      }
    }
    const step = Math.min(dt, 0.05);
    if (!this.dragging) {
      this.idle += step;
      this.theta += this.vTheta * step * 60;
      this.vTheta *= Math.exp(-step / 0.42);
      if (!this.o.still && (this.idle > 5 || !this.touched)) this.theta += step * 0.075 * Math.min(1, (this.touched ? this.idle - 5 : 1));
    }
    const s = this.show;
    // far enough that the whole car fits when it stands sideways
    const a = this.camera.aspect;
    const dist = (a > 1.25 ? 10.4 : 10.4 * Math.pow(1.25 / a, 0.86)) * s.dolly;
    const c = this.camera;
    c.position.set(-Math.cos(this.theta) * Math.cos(this.phi) * dist, 0.62 + Math.sin(this.phi) * dist, Math.sin(this.theta) * Math.cos(this.phi) * dist);
    c.lookAt(0, AIM, 0);
    c.updateMatrixWorld();
    this.scene.environmentIntensity = 1.0 * s.light;
    this.scene.environmentRotation.set(0, s.panels, 0);
    shared.uLamp.value = s.lamps;
    const f = this.floor.material.uniforms;
    f.uLight.value = (0.35 + 0.65 * s.light) * 0.66;
    f.uLines.value = 0.25 + 0.75 * s.light;

    if (f.uMirrorOn.value && this.current) {
      // the same camera under the floor, turned upside down
      const m = this.mirrorCam;
      m.fov = c.fov;
      m.aspect = c.aspect;
      m.position.set(c.position.x, -c.position.y, c.position.z);
      m.up.set(0, -1, 0);
      m.lookAt(0, -AIM, 0);
      m.updateProjectionMatrix();
      this.floor.visible = this.wall.visible = false;
      this.renderer.setClearColor(0x000000, 1);
      this.renderer.setRenderTarget(this.mirror);
      this.renderer.clear();
      this.renderer.render(this.scene, m);
      this.renderer.setRenderTarget(null);
      this.floor.visible = this.wall.visible = true;
    }
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.setRenderTarget(this.finish.main);
    this.renderer.render(this.scene, c);
    this.finish.draw(c, 1.25, 0);
  }

  dispose() {
    this.disposed = true;
    this.renderer.domElement.removeEventListener("webglcontextlost", this.lost);
    for (const p of this.cars.values())
      p.then(({ root, shadow }) => {
        shadow.dispose();
        root.traverse((x) => {
          const m = x as THREE.Mesh;
          m.geometry?.dispose();
          (m.material as THREE.Material | undefined)?.dispose();
        });
      }).catch(() => undefined);
    this.env.dispose();
    this.mirror.dispose();
    this.finish.dispose();
    this.floor.geometry.dispose();
    this.floor.material.dispose();
    this.wall.geometry.dispose();
    this.wall.material.dispose();
    this.renderer.dispose();
    // give the graphics memory back at once when the page is left for good
    const { renderer } = this;
    setTimeout(() => !renderer.domElement.isConnected && renderer.forceContextLoss(), 0);
  }
}
