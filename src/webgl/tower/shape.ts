/**
 * The shape of the tower, from the same formulas as the Blender model (3d-models/scripts/tower_40.py): 40 floors, one outline for the glass,
 * and a terrace edge that is different on every floor. Everything becomes one piece of geometry, so the whole tower is drawn in one go.
 * Three.js axes in here: x along the lake, y up, z towards the garden.
 */
export const FLOORS = 40;
export const FLOOR_HEIGHT = 3.45;
const Z1 = 8.4;
/** height of the floor, 1 to 40. 41 is the roof */
export const floorY = (f: number) => Z1 + (f - 1) * FLOOR_HEIGHT;
const SLAB = 0.42;
/** kinds of surface, read by the shader */
export const KIND = { edge: 0, terrace: 1, soffit: 2, glass: 3, slat: 4, wall: 5, pool: 6, metal: 7, lobby: 8, ground: 9, water: 10, pier: 11, bark: 12, cloth: 13, lamp: 14 };
/** width of one window with its pier: the rooms behind the glass and the stone piers keep to it */
const BAY = 8.57;
const bays = (per: number) => Math.round(per / BAY);

type Ring = { x: number[]; z: number[]; nx: number[]; nz: number[]; per: number };
const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** rounded rectangle, n points in equal steps, beginning at the garden side */
function outline(a: number, b: number, r: number, n: number): Ring {
  const [w, d, q] = [2 * (a - r), 2 * (b - r), (Math.PI / 2) * r];
  const per = 2 * w + 2 * d + 4 * q;
  const o: Ring = { x: [], z: [], nx: [], nz: [], per };
  const put = (x: number, y: number, nx: number, ny: number) => (o.x.push(x), o.z.push(-y), o.nx.push(nx), o.nz.push(-ny));
  const arc = (cx: number, cy: number, t: number) => put(cx + r * Math.cos(t), cy + r * Math.sin(t), Math.cos(t), Math.sin(t));
  for (let i = 0; i < n; i++) {
    let s = (i / n) * per;
    const next = (l: number) => (s < l ? true : ((s -= l), false));
    if (next(w)) put(-(a - r) + s, -b, 0, -1);
    else if (next(q)) arc(a - r, -(b - r), -Math.PI / 2 + s / r);
    else if (next(d)) put(a, -(b - r) + s, 1, 0);
    else if (next(q)) arc(a - r, b - r, s / r);
    else if (next(w)) put(a - r - s, b, 0, 1);
    else if (next(q)) arc(-(a - r), b - r, Math.PI / 2 + s / r);
    else if (next(d)) put(-a, b - r - s, -1, 0);
    else arc(-(a - r), -(b - r), Math.PI + s / r);
  }
  return o;
}
const TOP: Record<number, [number, number, number]> = { 36: [17.6, 9.5, 6.9], 37: [16.6, 8.9, 6.5], 38: [15.4, 8.2, 6], 39: [14, 7.4, 5.4], 40: [12.4, 6.6, 4.8] };
export const groupNo = (f: number) => Math.floor((f - 1) / 5) + 1;

/** floors 32 and 34 pull back in three bays, so the terrace below is two storeys high */
function skycut(f: number, t: number) {
  const ph = (f - 0.5) * 0.25;
  let w = 0;
  for (let k = 0; k < 3; k++) {
    const t0 = (Math.PI / 2 - ph + TAU * k) / 3;
    const x = clamp((0.36 - Math.abs(Math.atan2(Math.sin(t - t0), Math.cos(t - t0)))) / 0.11);
    w = Math.max(w, x * x * (3 - 2 * x));
  }
  return w;
}
/** wave floors: how far the stone edge swells up */
function ribbon(f: number, t: number) {
  const e = 0.72 + 0.28 * Math.sin((Math.PI * (f - 10)) / 6);
  let x = (0.5 + 0.5 * Math.sin(5 * t - (f - 11) * 1.15 + 0.5 * Math.sin(2 * t + f * 0.3))) ** 1.5;
  x = x * x * (3 - 2 * x);
  return e * x;
}

/** the numbers of the building for one fineness */
function plan(n: number) {
  const base = outline(18.6, 10.2, 7.2, n);
  const tops = new Map(Object.entries(TOP).map(([f, v]) => [Number(f), outline(...v, n)]));
  const inner = (f: number) => tops.get(f) ?? base;
  const angle = (i: number) => (i / n) * TAU;
  const step = (f: number, i: number) => (f < 36 ? 0 : Math.hypot(inner(f).x[i] - inner(f - 1).x[i], inner(f).z[i] - inner(f - 1).z[i]));
  /** how deep the terrace is at point i */
  const depth = (f: number, i: number) => {
    const t = angle(i);
    if (f > FLOORS) return 2 + 0.6 * Math.sin(3 * t + 6.6);
    if (f > 35) return step(f, i) + 1.55 + 0.75 * Math.sin(3 * t + f * 0.25) + 0.25 * Math.sin(5 * t - f * 0.4 + 1);
    const g = groupNo(f);
    if (g === 3) {
      const e = Math.sin((Math.PI * (f - 10)) / 6);
      const d = 2.7 + 1.3 * Math.sin(3 * t + f * 0.25 + 0.95 * e) * (1 + 0.72 * e) + 0.42 * Math.sin(5 * t - f * 0.4 + 1 + 0.6 * e) * (1 + 0.6 * e);
      return 0.8 + Math.log1p(Math.exp((d - 0.8) * 3)) / 3;
    }
    const d = 2.7 + 1.3 * Math.sin(3 * t + f * 0.25) + 0.42 * Math.sin(5 * t - f * 0.4 + 1) + (g === 6 ? 0.15 : g === 7 ? 0.25 : 0);
    if (f !== 32 && f !== 34) return d;
    const w = skycut(f, t);
    return d * (1 - w) + 0.95 * w;
  };
  return { n, inner, angle, step, depth };
}

/** hedges along the edge. more: how much of the edge is green, from: only where the terrace is this deep */
const GREEN = [
  { more: 0.85, from: 1.3 }, { more: 0.35, from: 2.3 }, { more: 0.3, from: 1.8 }, { more: 0, from: 2.7 },
  { more: 0.28, from: 2.6 }, { more: 0.05, from: 2.6 }, { more: 0.55, from: 1.5 }, { more: 0.85, from: 1.1 },
];
/** plants are drawn in pieces: five floors (the park first), each in six sides of the building, so that the far side can be left out */
export const SIDES = 6;
const piece = (q: number[]) => Math.ceil(q[4] / 5) * SIDES + (Math.floor((Math.atan2(q[2] / 0.6, q[0]) / TAU + 1) * SIDES) % SIDES);
/** one kind of plant: x, y, z, size and floor, seed of every one. They stand in the order of the floors */
export type Green = { at: Float32Array; who: Float32Array; piece: Uint8Array };
export type Mesh = { position: Float32Array; normal: Float32Array; info: Float32Array; over: Float32Array; index: Uint32Array };
export type Shape = { house: Mesh; /** the glass railings, seen through */ rail: Mesh; bush: Green; vine: Green; crown: Green };

/** @param n points around the building @param rich all small parts, false for phones */
export function towerShape(n: number, rich: boolean): Shape {
  const p = plan(n);
  const fresh = () => ({ pos: [] as number[], nor: [] as number[], info: [] as number[], over: [] as number[], idx: [] as number[] });
  const [house, rail] = [fresh(), fresh()];
  let { pos, nor, info, over, idx } = house;
  /** the next parts belong to this piece */
  const into = (m: typeof house) => void ({ pos, nor, info, over, idx } = m);
  const green = { bush: [] as number[][], vine: [] as number[][], crown: [] as number[][] };
  const put = (kind: keyof typeof green, floor: number, x: number, y: number, z: number, size: number) => green[kind].push([x, y, z, size, floor, rnd()]);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const v = (x: number, y: number, z: number, nx: number, ny: number, nz: number, kind: number, floor: number, a: number, b: number, o: number) => {
    pos.push(x, y, z);
    nor.push(nx, ny, nz);
    info.push(kind, floor, a, b);
    over.push(o);
    return over.length - 1;
  };
  type P = [x: number, y: number, z: number, nx: number, ny: number, nz: number, b: number, o: number];
  /** a band around the whole building between two lines */
  const band = (kind: number, floor: number, per: number, low: (i: number) => P, high: (i: number) => P, flip = false) => {
    const s = over.length;
    for (let i = 0; i <= n; i++) for (const q of [low(i % n), high(i % n)]) v(q[0], q[1], q[2], q[3], q[4], q[5], kind, floor, (i / n) * per, q[6], q[7]);
    for (let i = 0; i < n; i++) {
      const a = s + i * 2;
      if (flip) idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  };
  /** a flat lid inside a line */
  const lid = (kind: number, floor: number, r: Ring, y: number, up: number) => {
    const c = v(0, y, 0, 0, up, 0, kind, floor, 0, 9, 3);
    const s = over.length;
    for (let i = 0; i <= n; i++) v(r.x[i % n], y, r.z[i % n], 0, up, 0, kind, floor, (i / n) * r.per, 6, 3);
    for (let i = 0; i < n; i++) idx.push(c, up > 0 ? s + i : s + i + 1, up > 0 ? s + i + 1 : s + i);
  };
  /** an upright box: middle, half length along (dx, dz), half thickness */
  const box = (kind: number, floor: number, x: number, z: number, y0: number, y1: number, dx: number, dz: number, half: number, thick: number) => {
    const [nx, nz] = [dz, -dx];
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + dx * half * a + nx * thick * b, z + dz * half * a + nz * thick * b]);
    const ns = [[-nx, -nz], [dx, dz], [nx, nz], [-dx, -dz]];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [c[k], c[(k + 1) % 4]];
      const s = v(a[0], y0, a[1], ns[k][0], 0, ns[k][1], kind, floor, 0, 0, 2);
      v(b[0], y0, b[1], ns[k][0], 0, ns[k][1], kind, floor, 1, 0, 2);
      v(a[0], y1, a[1], ns[k][0], 0, ns[k][1], kind, floor, 0, y1 - y0, 2);
      v(b[0], y1, b[1], ns[k][0], 0, ns[k][1], kind, floor, 1, y1 - y0, 2);
      idx.push(s, s + 1, s + 2, s + 2, s + 1, s + 3, s, s + 2, s + 1, s + 2, s + 3, s + 1);
    }
  };

  /** a bent, thinner growing branch */
  const branch = (floor: number, a: number[], b: number[], ra: number, rb: number, bend: number) => {
    const [sides, parts] = [rich ? 6 : 4, 4];
    const s = over.length;
    for (let k = 0; k <= parts; k++) {
      const t = k / parts;
      const w = Math.sin(t * Math.PI) * bend;
      const c = [a[0] + (b[0] - a[0]) * t + w, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - w * 0.6];
      const r = ra + (rb - ra) * t;
      for (let j = 0; j <= sides; j++) {
        const q = (j / sides) * TAU;
        v(c[0] + Math.cos(q) * r, c[1], c[2] + Math.sin(q) * r, Math.cos(q), 0, Math.sin(q), KIND.bark, floor, j / sides, t, 2);
      }
    }
    for (let k = 0; k < parts; k++)
      for (let j = 0; j < sides; j++) {
        const q = s + k * (sides + 1) + j;
        idx.push(q, q + sides + 1, q + 1, q + 1, q + sides + 1, q + sides + 2);
      }
  };
  /** a tree with a trunk, three branches and an airy crown */
  const tree = (floor: number, x: number, y: number, z: number, h: number, wide: number, many: number) => {
    const [lean, turn] = [(rnd() - 0.5) * 0.16 * h, rnd() * TAU];
    const fork = [x + lean, y + h * 0.42, z + lean * 0.5];
    const thick = h * 0.013;
    branch(floor, [x, y, z], fork, thick * 1.5, thick, lean * 0.6);
    const mid = [x + lean * 1.4, y + h * 0.68, z + lean * 0.6];
    for (let k = 0; k < 4; k++) {
      const q = turn + (k / 4) * TAU;
      branch(floor, fork, [mid[0] + Math.cos(q) * wide * 0.62, y + h * (0.6 + 0.09 * (k % 3)), mid[2] + Math.sin(q) * wide * 0.62], thick * 0.8, thick * 0.25, wide * 0.08);
    }
    // the leaves sit in cushions on the ends of the branches, with air between them
    for (let k = 0; k < many; k++) {
      const [t, u] = [(k + 0.5) / many, k * 2.39996 + turn];
      const up = 1 - 1.5 * t;
      const r = Math.sqrt(Math.max(0, 1 - up * up)) * (0.72 + 0.4 * rnd());
      put("crown", floor, mid[0] + Math.cos(u) * r * wide, mid[1] + up * h * 0.27 + (rnd() - 0.5) * h * 0.05, mid[2] + Math.sin(u) * r * wide, wide * (0.34 + 0.2 * rnd()));
    }
  };

  for (let f = 1; f <= FLOORS + 1; f++) {
    const roof = f > FLOORS;
    const r = p.inner(Math.min(f, FLOORS));
    const g = roof ? 0 : groupNo(f);
    const y = floorY(f);
    const d = Array.from({ length: n }, (_, i) => p.depth(f, i));
    const up = Array.from({ length: n }, (_, i) => p.depth(f + 1, i) - (f < FLOORS ? p.step(f + 1, i) : 0));
    const swell = Array.from({ length: n }, (_, i) => (g === 3 ? ribbon(f, p.angle(i)) : 0));
    const ex = r.x.map((x, i) => x + r.nx[i] * d[i]);
    const ez = r.z.map((z, i) => z + r.nz[i] * d[i]);
    // the way the edge really looks, not the wall behind it
    const en = ex.map((_, i) => {
      const [a, b] = [(i + n - 1) % n, (i + 1) % n];
      const [tx, tz] = [ex[b] - ex[a], ez[b] - ez[a]];
      const l = Math.hypot(tx, tz) || 1;
      return [-tz / l, tx / l];
    });
    const back = p.inner(f > 35 && !roof ? f - 1 : Math.min(f, FLOORS));
    const lipIn = (i: number) => Math.max(0, d[i] - 0.24);
    const low = (i: number) => y - SLAB - 0.2 * swell[i];
    const high = (i: number) => y + (roof ? 0 : 0.18) + 0.84 * swell[i];
    band(KIND.soffit, f, r.per, (i) => [back.x[i], y - SLAB, back.z[i], 0, -1, 0, Math.hypot(ex[i] - back.x[i], ez[i] - back.z[i]), d[i]], (i) => [ex[i], low(i), ez[i], 0, -1, 0, 0, d[i]], true);
    lid(KIND.soffit, f, back, y - SLAB, -1);
    band(KIND.edge, f, r.per, (i) => [ex[i], low(i), ez[i], en[i][0], 0, en[i][1], low(i) - y, 0], (i) => [ex[i], high(i), ez[i], en[i][0], 0, en[i][1], high(i) - y, 0]);
    const lx = (i: number) => r.x[i] + r.nx[i] * lipIn(i);
    const lz = (i: number) => r.z[i] + r.nz[i] * lipIn(i);
    band(KIND.edge, f, r.per, (i) => [ex[i], high(i), ez[i], 0, 1, 0, 0.1, 0], (i) => [lx(i), high(i), lz(i), 0, 1, 0, 0.1, 0]);
    if (!roof) band(KIND.edge, f, r.per, (i) => [lx(i), high(i), lz(i), -en[i][0], 0, -en[i][1], 0.1, 1], (i) => [lx(i), y, lz(i), -en[i][0], 0, -en[i][1], 0, 1]);
    band(KIND.terrace, f, r.per, (i) => [lx(i), y, lz(i), 0, 1, 0, Math.max(0, up[i] - lipIn(i)), up[i]], (i) => [r.x[i], y, r.z[i], 0, 1, 0, up[i], up[i]]);
    if (roof) {
      lid(KIND.terrace, f, r, y, 1);
      // the bronze screen around the lift house
      for (let k = 0; k < 64; k++) {
        const a = (k / 64) * TAU;
        const [tx, tz] = [-Math.sin(a), Math.cos(a)];
        box(KIND.metal, f, 8 * Math.cos(a), 3.9 * Math.sin(a), y, y + 3.6, tz, -tx, 0.13, 0.05);
      }
    } else {
      band(KIND.glass, f, bays(r.per), (i) => [r.x[i], y, r.z[i], r.nx[i], 0, r.nz[i], 0, up[i]], (i) => [r.x[i], y + FLOOR_HEIGHT - SLAB, r.z[i], r.nx[i], 0, r.nz[i], FLOOR_HEIGHT - SLAB, up[i]]);
      lid(KIND.terrace, f, r, y + FLOOR_HEIGHT - SLAB, 1);
      // the railing: glass with a bronze bar on top. The Wave floors have a high stone edge instead, and it dips where the wave is low
      const at = (i: number, out: number) => [r.x[i] + r.nx[i] * Math.max(0.1, d[i] - out), r.z[i] + r.nz[i] * Math.max(0.1, d[i] - out)];
      const foot = (i: number) => Math.min(y + 1.02, high(i) - 0.04);
      into(rail);
      band(KIND.glass, f, r.per, (i) => [at(i, 0.3)[0], foot(i), at(i, 0.3)[1], en[i][0], 0, en[i][1], 0, 0], (i) => [at(i, 0.3)[0], y + 1.08, at(i, 0.3)[1], en[i][0], 0, en[i][1], 1, 0]);
      into(house);
      const [b0, b1] = [y + 1.075, y + 1.125];
      band(KIND.metal, f, r.per, (i) => [at(i, 0.27)[0], b0, at(i, 0.27)[1], en[i][0], 0, en[i][1], 0, 0], (i) => [at(i, 0.27)[0], b1, at(i, 0.27)[1], en[i][0], 0, en[i][1], 1, 0]);
      band(KIND.metal, f, r.per, (i) => [at(i, 0.27)[0], b1, at(i, 0.27)[1], 0, 1, 0, 0, 0], (i) => [at(i, 0.33)[0], b1, at(i, 0.33)[1], 0, 1, 0, 1, 0]);
      band(KIND.metal, f, r.per, (i) => [at(i, 0.33)[0], b1, at(i, 0.33)[1], -en[i][0], 0, -en[i][1], 0, 0], (i) => [at(i, 0.33)[0], b0, at(i, 0.33)[1], -en[i][0], 0, -en[i][1], 1, 0]);
    }
    /** a point on the line of the glass, k = 0 to 1 around the building */
    const on = (k: number) => {
      const q = (((k % 1) + 1) % 1) * n;
      const [i, u] = [Math.floor(q) % n, q - Math.floor(q)];
      const j = (i + 1) % n;
      const mix = (a: number[]) => a[i] * (1 - u) + a[j] * u;
      return { x: mix(r.x), z: mix(r.z), nx: mix(r.nx), nz: mix(r.nz), d: mix(d), up: mix(up), i };
    };
    const many = roof ? 0 : bays(r.per);

    const [y0, y1] = [y + 0.02, y + FLOOR_HEIGHT - SLAB - 0.02];
    if (g === 2) {
      // timber screens along the terrace edge, at another place on every floor
      const apart = rich ? 0.3 : 0.55;
      for (let s = 0; s < r.per; s += apart) {
        const at = (s / r.per) * n;
        const i = Math.floor(at) % n;
        if (Math.sin(5 * p.angle(at) + f * 2.05) <= -0.05) continue;
        const u = at - Math.floor(at);
        const j = (i + 1) % n;
        const off = (k: number) => Math.min(d[k], up[k]) - 0.44;
        const x = (r.x[i] + r.nx[i] * off(i)) * (1 - u) + (r.x[j] + r.nx[j] * off(j)) * u;
        const z = (r.z[i] + r.nz[i] * off(i)) * (1 - u) + (r.z[j] + r.nz[j] * off(j)) * u;
        box(KIND.slat, f, x, z, y0, y1, r.nx[i], r.nz[i], 0.075, apart * 0.14);
      }
    }
    // stone piers between the windows. On the Stone floors they grow into walls out to the edge
    for (let k = 0; k < many; k++) {
      const q = on(k / many);
      const out = g === 5 ? Math.max(0.4, Math.min(q.d, q.up) - 0.42) : 0.2;
      const m = (out - 0.3) / 2;
      box(g === 5 ? KIND.wall : KIND.pier, f, q.x + q.nx * m, q.z + q.nz * m, y, y + FLOOR_HEIGHT - SLAB, q.nx, q.nz, (out + 0.3) / 2, g === 5 ? 0.24 : 0.37);
    }
    // a place to sit on the deep parts of the terrace: sofa, table and a lantern
    for (let k = 0; k < many; k++) {
      const q = on((k + 0.32 + 0.3 * rnd()) / many);
      if (g === 4 || Math.min(q.d, q.up) < 2.5 || rnd() < 0.3) continue;
      const [tx, tz] = [q.nz, -q.nx];
      const spot = (out: number, side: number) => [q.x + q.nx * out + tx * side, q.z + q.nz * out + tz * side] as const;
      const [a, b, c, e] = [spot(0.75, 0), spot(0.42, 0), spot(1.55, 0.1), spot(1.2, 1.45)];
      box(KIND.cloth, f, ...a, y + 0.12, y + 0.42, tx, tz, 1.0, 0.36);
      box(KIND.cloth, f, ...b, y + 0.12, y + 0.78, tx, tz, 1.0, 0.1);
      box(KIND.slat, f, ...c, y + 0.05, y + 0.36, tx, tz, 0.42, 0.28);
      box(KIND.lamp, f, ...e, y + 0.02, y + 0.42, tx, tz, 0.11, 0.11);
    }
    if (g === 4) {
      // glass pools on the deepest parts of the terrace, up to three
      const peaks: number[] = [];
      for (const i of [...d.keys()].sort((a, b) => d[b] - d[a])) if (peaks.length < 3 && peaks.every((k) => Math.min(Math.abs(i - k), n - Math.abs(i - k)) > n / 3.2)) peaks.push(i);
      const w = Math.round((11 / 240) * n);
      for (const c of peaks) {
        const at = (k: number, inset: number): [number, number] => [r.x[k] + r.nx[k] * (d[k] - inset), r.z[k] + r.nz[k] * (d[k] - inset)];
        for (let q = -w; q < w; q++) {
          const [a, b] = [(c + q + n) % n, (c + q + 1 + n) % n];
          const quad = (kind: number, k: [number, number, number][], no: [number, number, number]) => {
            const s = k.map((t, m) => v(...t, ...no, kind, f, (q + (m % 2)) * 0.5, m > 1 ? 1 : 0, 1))[0];
            idx.push(s, s + 1, s + 2, s + 2, s + 1, s + 3, s, s + 2, s + 1, s + 1, s + 2, s + 3);
          };
          const [ao, bo, ai, bi] = [at(a, 0.06), at(b, 0.06), at(a, 1.75), at(b, 1.75)];
          const top = y + 0.95;
          quad(KIND.pool, [[ao[0], y - 0.1, ao[1]], [bo[0], y - 0.1, bo[1]], [ao[0], top, ao[1]], [bo[0], top, bo[1]]], [r.nx[a], 0, r.nz[a]]);
          quad(KIND.water, [[ao[0], top - 0.04, ao[1]], [bo[0], top - 0.04, bo[1]], [ai[0], top - 0.04, ai[1]], [bi[0], top - 0.04, bi[1]]], [0, 1, 0]);
        }
      }
    }

    // hedges in long pieces behind the edge, and ivy that hangs over it
    if (!roof) {
      const { more, from } = GREEN[g - 1];
      const gap = rich ? 0.3 : 0.55;
      for (let s = rnd() * gap; s < r.per; s += gap) {
        const q = on((s + (rnd() - 0.5) * gap) / r.per);
        const i = q.i;
        const wave = 0.6 * Math.sin(s * 0.23 + f * 2.1) + 0.4 * Math.sin(s * 0.61 + f * 1.3);
        const thick = clamp((wave + more) * 2.2);
        if (q.d < from || !thick || swell[i] > 0.12) continue;
        if (g === 2 && Math.sin(5 * p.angle(i) + f * 2.05) > -0.05) continue;
        const size = (rich ? 0.44 : 0.6) * (0.65 + 0.5 * thick + rnd() * 0.35);
        const [ox, oz] = [ex[i], ez[i]];
        put("bush", f, ox - en[i][0] * (0.3 + 0.18 * rnd()), y + 0.28 + 0.1 * rnd(), oz - en[i][1] * (0.3 + 0.18 * rnd()), size);
        if (rnd() < 0.72 * thick) put("bush", f, ox - en[i][0] * 0.04, y + 0.12 + 0.1 * rnd(), oz - en[i][1] * 0.04, size * 0.8);
        if (rnd() < 0.8 * thick) put("vine", f, ox + en[i][0] * 0.06, y + 0.16, oz + en[i][1] * 0.06, 0.5 + 1.5 * rnd() * rnd() * (0.5 + thick));
      }
      /** a tree in a deep part of the terrace */
      const grow = (k: number, h: number) => {
        const q = on(k);
        if (q.d < 1.9) return;
        tree(f, q.x + q.nx * (q.d - 1.05), y, q.z + q.nz * (q.d - 1.05), h, h * 0.38, rich ? 22 : 11);
      };
      if (f === 31 || f === 33) for (let k = 0; k < 3; k++) grow((Math.PI / 2 - (f + 0.5) * 0.25 + TAU * k) / 3 / TAU, 5);
      else if (g === 1 || g === 7 || g === 8) for (let k = 0; k < 4; k++) grow((k + rnd() * 0.6 + f * 0.17) / 4, 2.7);
      else for (let k = 0; k < 2; k++) grow((k + rnd() * 0.6 + f * 0.29) / 2, 2.6);
    } else
      for (let k = 0; k < 90; k++) {
        const a = rnd() * TAU, q = 0.84 + rnd() * 0.18;
        put("bush", f, 11.6 * q * Math.cos(a), y + 0.2, 6 * q * Math.sin(a), 0.5 + rnd() * 0.5);
      }
  }

  // the lobby, the court in front of it and the bronze ring of the fountain
  const hall = outline(15.4, 7.6, 5.4, n);
  band(KIND.lobby, 0, 4, (i) => [hall.x[i], 0, hall.z[i], hall.nx[i], 0, hall.nz[i], 0, 5], (i) => [hall.x[i], Z1 - SLAB, hall.z[i], hall.nx[i], 0, hall.nz[i], Z1 - SLAB, 5]);
  const [R, seg] = [92, 72];
  const mid = v(0, 0, 0, 0, 1, 0, KIND.ground, 0, 0, 0, 0);
  for (let i = 0; i <= seg; i++) v(R * Math.cos((i / seg) * TAU), 0, R * Math.sin((i / seg) * TAU), 0, 1, 0, KIND.ground, 0, 0, 0, 0);
  for (let i = 0; i < seg; i++) idx.push(mid, mid + i + 2, mid + i + 1);
  const [ringSeg, tube] = [96, 10];
  const ring0 = over.length;
  for (let i = 0; i <= ringSeg; i++)
    for (let j = 0; j <= tube; j++) {
      const [a, b] = [(i / ringSeg) * TAU, (j / tube) * TAU];
      const w = 4.75 + 0.42 * Math.cos(b);
      v(RING.x + w * Math.cos(a), RING.y + w * Math.sin(a), RING.z + 0.55 * Math.sin(b), Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b), KIND.metal, 0, a, 0, 0);
    }
  for (let i = 0; i < ringSeg; i++)
    for (let j = 0; j < tube; j++) {
      const a = ring0 + i * (tube + 1) + j;
      idx.push(a, a + tube + 1, a + 1, a + 1, a + tube + 1, a + tube + 2);
    }
  // bronze fins in front of the lobby glass
  for (let k = 0; k < 56; k++) {
    const q = (k / 56) * n;
    const i = Math.floor(q);
    box(KIND.metal, 0, hall.x[i] + hall.nx[i] * 0.22, hall.z[i] + hall.nz[i] * 0.22, 0, Z1 - SLAB, hall.nx[i], hall.nz[i], 0.2, 0.05);
  }
  // the park: trees in loose groups, and low hedges around the court
  for (let k = 0; k < (rich ? 46 : 24); k++) {
    const a = rnd() * TAU, q = 35 + rnd() * 42;
    const [x, z] = [q * 1.15 * Math.cos(a), q * Math.sin(a)];
    if (Math.abs(x - RING.x) < 16 && z > 8) continue;
    const h = 6 + rnd() * 6;
    tree(0, x, 0, z, h, h * 0.36, rich ? 44 : 20);
  }
  for (let k = 0; k < (rich ? 420 : 180); k++) {
    const a = (k / (rich ? 420 : 180)) * TAU;
    const wave = Math.sin(a * 9 + 1) + 0.5 * Math.sin(a * 23);
    const [x, z] = [29.5 * 1.2 * Math.cos(a) + rnd(), 29.5 * Math.sin(a) + rnd()];
    if (wave < -0.25 || (Math.abs(x) < 13 && z > 0)) continue;
    put("bush", 0, x, 0.35, z, 0.75 + rnd() * 0.5);
  }
  const f32 = (a: number[]) => new Float32Array(a);
  const mesh = (m: typeof house): Mesh => ({ position: f32(m.pos), normal: f32(m.nor), info: f32(m.info), over: f32(m.over), index: new Uint32Array(m.idx) });
  const plants = (l: number[][]): Green => {
    l.sort((a, b) => piece(a) - piece(b));
    return { at: f32(l.flatMap((q) => q.slice(0, 4))), who: f32(l.flatMap((q) => q.slice(4, 6))), piece: new Uint8Array(l.map(piece)) };
  };
  return { house: mesh(house), rail: mesh(rail), bush: plants(green.bush), vine: plants(green.vine), crown: plants(green.crown) };
}
/** the middle of the fountain ring */
export const RING = { x: 0, y: 4.27, z: 42 };
