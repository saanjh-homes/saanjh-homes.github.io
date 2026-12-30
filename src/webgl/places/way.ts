/**
 * A guided way through a place, written down as steps: walk here, look there, wait, ride down. It is turned into even steps of time once, so scroll, buttons and tests all read the same way.
 * Plan metres as in Blender: x along the lake, y towards the lake (garden is minus), z up, the court = 0. Directions in degrees, 90 = lake.
 */
export type Spot = { x: number; y: number; z: number; yaw: number; pitch: number; fov: number; /** picture moved up, for looking down without falling lines */ shift: number };
/** at = where a click brings the visitor, say = from when on its words stand on the screen */
export type Mark = { id: string; at: number; say: number };
type P2 = [number, number];
type P3 = [number, number, number];
/** where the eyes go: along the way, or to a point */
type Look = "ahead" | P3;
type Turn = { id: string; to: number; at: number; time: number };

const STEP = 1 / 30;
const DEG = 180 / Math.PI;
const soft = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** spreads every value over its neighbours in time: corners get round, starts and stops soft */
function smooth(a: number[], seconds: number) {
  const n = Math.max(1, Math.round((seconds * 2.5) / STEP));
  const k = Array.from({ length: n * 2 + 1 }, (_, i) => Math.exp(-(((i - n) * STEP) ** 2) / (2 * seconds * seconds)));
  const all = k.reduce((s, v) => s + v, 0);
  const last = a.length - 1;
  return a.map((_, i) => k.reduce((s, v, j) => s + v * a[Math.min(last, Math.max(0, i + j - n))], 0) / all);
}

export class Way {
  private readonly raw: { x: number; y: number; z: number; look: Look; pitch: number | null; fov: number; shift: number }[] = [];
  private readonly turns: Turn[] = [];
  readonly marks: Mark[] = [];
  private done: { x: number[]; y: number[]; z: number[]; yaw: number[]; pitch: number[]; fov: number[]; shift: number[] } | null = null;
  private now: { x: number; y: number; z: number; look: Look; pitch: number | null; fov: number; shift: number };

  constructor(from: { at: P3; look: P3; fov: number; shift?: number }, private readonly eye = 1.62) {
    this.now = { x: from.at[0], y: from.at[1], z: from.at[2], look: from.look, pitch: null, fov: from.fov, shift: from.shift ?? 0 };
    this.raw.push({ ...this.now });
  }
  /** seconds so far */
  get time() {
    return (this.raw.length - 1) * STEP;
  }
  private fill(seconds: number, at: (k: number) => Partial<Way["now"]>) {
    const n = Math.max(1, Math.round(seconds / STEP));
    for (let i = 1; i <= n; i++) this.raw.push({ ...this.now, ...at(i / n) });
    this.now = { ...this.raw[this.raw.length - 1] };
    return this;
  }
  /** from here on a new stop. `later`: a click brings the visitor this many seconds further, where the view is better */
  mark(id: string, later = 0) {
    this.marks.push({ id, at: this.time + later, say: this.time });
    return this;
  }
  /** along these points, metres in a second */
  go(points: P2[], o: { speed: number; look?: Look; pitch?: number }) {
    const all: P2[] = [[this.now.x, this.now.y], ...points];
    const len = [0];
    for (let i = 1; i < all.length; i++) len.push(len[i - 1] + Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]));
    const L = len[len.length - 1];
    this.now = { ...this.now, look: o.look ?? "ahead", pitch: o.look && o.look !== "ahead" ? null : (o.pitch ?? -2) };
    return this.fill(L / o.speed, (k) => {
      const s = k * L;
      let i = 0;
      while (i < len.length - 2 && len[i + 1] < s) i++;
      const u = (s - len[i]) / Math.max(1e-6, len[i + 1] - len[i]);
      return { x: all[i][0] + (all[i + 1][0] - all[i][0]) * u, y: all[i][1] + (all[i + 1][1] - all[i][1]) * u };
    });
  }
  /** from far outside into the place: height, angle of view and picture shift change on the way */
  fly(to: P2, floor: number, seconds: number, o: { look: Look; pitch?: number; fov: number }) {
    const a = { ...this.now };
    this.now = { ...a, look: o.look, pitch: o.look === "ahead" ? (o.pitch ?? 0) : null };
    return this.fill(seconds, (k) => {
      const e = soft(k);
      return { x: a.x + (to[0] - a.x) * e, y: a.y + (to[1] - a.y) * e, z: a.z + (floor + this.eye - a.z) * soft(k * 1.15), fov: a.fov + (o.fov - a.fov) * e, shift: a.shift * (1 - soft(k * 1.25)) };
    });
  }
  wait(seconds: number, look?: Look, pitch?: number) {
    this.now = { ...this.now, ...(look ? { look, pitch: look === "ahead" ? (pitch ?? -2) : null } : {}) };
    return this.fill(seconds, () => ({}));
  }
  /** up or down to the floor at this height */
  ride(floor: number, seconds: number, look?: Look) {
    const z = this.now.z;
    if (look) this.now = { ...this.now, look, pitch: null };
    return this.fill(seconds, (k) => ({ z: z + (floor + this.eye - z) * soft(k) }));
  }
  /** something else that moves: a door, a platform. Starts `later` seconds from now */
  move(id: string, to: number, time: number, later = 0) {
    this.turns.push({ id, to, at: this.time + later, time });
    return this;
  }

  /** the value of a door or a platform at this second */
  value(id: string, t: number, start = 0) {
    let v = start;
    for (const q of this.turns) if (q.id === id && t > q.at) v += (q.to - v) * soft((t - q.at) / q.time);
    return v;
  }
  private make() {
    const [x, y] = [smooth(this.raw.map((r) => r.x), 0.42), smooth(this.raw.map((r) => r.y), 0.42)];
    const z = smooth(this.raw.map((r) => r.z), 0.1);
    const n = this.raw.length;
    let last = 0;
    const yaw: number[] = [];
    const pitch: number[] = [];
    this.raw.forEach((r, i) => {
      let to = last;
      if (r.look === "ahead") {
        const j = Math.min(n - 1, i + Math.round(0.9 / STEP));
        const [dx, dy] = [x[j] - x[i], y[j] - y[i]];
        // standing still: keep the head where it is
        if (Math.hypot(dx, dy) > 0.25) to = Math.atan2(dy, dx) * DEG;
        pitch.push(r.pitch ?? 0);
      } else {
        const [dx, dy, dz] = [r.look[0] - x[i], r.look[1] - y[i], r.look[2] - z[i]];
        to = Math.atan2(dy, dx) * DEG;
        pitch.push(Math.atan2(dz, Math.hypot(dx, dy)) * DEG);
      }
      if (i) to = last + ((((to - last + 180) % 360) + 360) % 360) - 180;
      yaw.push((last = to));
    });
    return { x, y, z, yaw: smooth(yaw, 0.62), pitch: smooth(pitch, 0.62), fov: smooth(this.raw.map((r) => r.fov), 0.3), shift: this.raw.map((r) => r.shift) };
  }
  /** the place at this second */
  at(t: number, o: Spot) {
    const d = (this.done ??= this.make());
    const p = Math.min(this.raw.length - 1.0001, Math.max(0, t / STEP));
    const i = Math.floor(p);
    const u = p - i;
    const mix = (a: number[]) => a[i] + (a[i + 1] - a[i]) * u;
    o.x = mix(d.x);
    o.y = mix(d.y);
    o.z = mix(d.z);
    o.yaw = mix(d.yaw);
    o.pitch = mix(d.pitch);
    o.fov = mix(d.fov);
    o.shift = mix(d.shift);
    return o;
  }
}
