import type { HomeWorld, Pose } from "./HomeWorld";
import { ahead, route, type Point, type Track } from "./path";
import { EYE } from "./rooms";

export type Mode = "walk" | "look" | "fly" | "above" | "free";
/** the opened floor, seen from the garden side */
export const ABOVE: Pose = { x: 0.6, y: -37.2, z: 22.6, yaw: 90, pitch: -33.4, fov: 38 };
/** on a phone held upright the long side of the home runs up the screen, with the lake on the left */
const ABOVE_TALL: Pose = { x: -39, y: 0.6, z: 48, yaw: 0, pitch: -56.5, fov: 40 };
export const aboveFor = (aspect: number) => (aspect < 0.85 ? ABOVE_TALL : ABOVE);
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const damp = (a: number, b: number, speed: number, dt: number) => a + (b - a) * (1 - Math.exp(-speed * dt));

const hold = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const soften = (x: number) => {
  const t = hold(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/** A value that has a speed, like a person: it starts softly, is never faster than allowed and slows down before it arrives. */
export type Soft = { v: number; speed: number };
export function glide(s: Soft, to: number, calm: number, max: number, push: number, dt: number) {
  const w = 2 / calm;
  const x = w * dt;
  const d = hold(s.v - to, -max * calm, max * calm);
  let speed = (s.speed - w * (s.speed + w * d) * dt) / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  // getting faster takes its time, slowing down is free
  if (Math.abs(speed) > Math.abs(s.speed) || speed * s.speed < 0) speed = hold(speed, s.speed - push * dt, s.speed + push * dt);
  const next = s.v + speed * dt;
  if ((to - s.v) * (to - next) <= 0) {
    s.v = to;
    s.speed = 0;
  } else {
    s.v = next;
    s.speed = speed;
  }
  return s.v;
}
/** metres in a second on the way to another room: a calm person */
const PACE = 1.12;
/** the scroll can make the walk a little faster than its own time, not more */
const BRISK = 1.22;
/** after the scroll has stopped the visitor walks on for at most this many seconds */
const REACH = 2.4;
/** seconds with the last view before the page can go on */
const STAY = 2.6;

/**
 * The head of the visitor. Three ways to move it, never two at once:
 * walk = the scroll leads along the path, look = the mouse turns the head and a click takes a few steps, fly = the way to another room.
 * Every movement has a top speed and starts and stops softly, however fast somebody scrolls. Far places are reached with a soft change of picture.
 */
export class Rig {
  mode: Mode = "walk";
  /** 0 to 1 on the path */
  progress = 0;
  private want = 0;
  private pace: Soft = { v: 0, speed: 0 };
  private asked = 0;
  /** seconds at the end of the walk */
  private stood = 0;
  private readonly to: Pose;
  private readonly live: Pose;
  /** small lean towards the pointer while walking */
  private lean = { x: 0, y: 0 };
  private leanTo = { x: 0, y: 0 };
  private free = { yaw: 90, pitch: 0 };
  private edge = 0;
  private flight: { way: Point[]; len: number[]; s: Soft; yaw: Soft; from: Pose; end: Pose; back: Mode; follow: boolean; skip: boolean; done?: () => void } | null = null;
  private bob = 0;
  calm = false;
  /** 0 = above the opened floor, 1 = standing in the room */
  down = 1;
  private landing: Pose = { ...ABOVE };
  above: Pose = ABOVE;
  constructor(private readonly world: HomeWorld, private track: Track) {
    this.to = { ...world.pose };
    track.at(0, this.to);
    this.live = { ...this.to };
    Object.assign(world.pose, this.live);
  }
  setTrack(t: Track) {
    this.track = t;
  }
  /** scroll position on the path */
  walkTo(p: number, now = false) {
    const q = hold(p, 0, 1);
    if (q !== this.want) this.asked = performance.now();
    this.want = q;
    if (now) this.arrive();
  }
  /** another part of the walk, with a soft change of picture instead of a rush through the rooms */
  leap(p: number) {
    this.world.dissolve();
    this.flight = null;
    this.mode = "walk";
    this.want = hold(p, 0, 1);
    this.arrive();
  }
  private arrive() {
    this.progress = this.want;
    this.pace = { v: this.want * this.track.time, speed: 0 };
    this.track.at(this.progress, this.to);
    if (this.mode === "walk") Object.assign(this.live, this.to);
  }
  /**
   * When the scroll rests, the visitor comes to a stop as well, a few steps on. Answers where the scroll belongs then,
   * so that the next turn of the wheel goes on from here and not from far ahead.
   */
  settle(): number | null {
    // before and after the walk the page belongs to the next section
    if (this.mode !== "walk" || this.calm || this.want <= 0.0005 || this.want >= 0.9995 || performance.now() - this.asked < 170) return null;
    const far = this.want * this.track.time - this.pace.v;
    if (Math.abs(far) <= REACH + 0.05) return null;
    // a very wide scroll means a different place: change the picture softly instead of walking there
    if (Math.abs(far) > Math.max(14, Math.min(34, this.track.time * 0.3))) {
      this.world.dissolve();
      this.arrive();
      return null;
    }
    this.want = (this.pace.v + Math.sign(far) * REACH) / this.track.time;
    return this.want;
  }
  /**
   * How far the page may be scrolled, 0 to 1: a few steps ahead of the visitor, and to the end only when he has seen the last view.
   * Otherwise one strong turn of the wheel carries the page past all rooms.
   */
  get leash() {
    const T = this.track.time;
    return this.calm || this.stood > STAY ? 1 : Math.min(this.pace.v + REACH, T - 0.02) / T;
  }
  /** pointer from -1 to 1, both ways */
  point(x: number, y: number) {
    this.leanTo = { x, y };
    if (this.mode === "look") {
      const a = Math.abs(x);
      this.edge = a > 0.8 ? Math.sign(x) * ((a - 0.8) / 0.2) ** 2 : 0;
    }
  }
  rest() {
    this.leanTo = { x: 0, y: 0 };
    this.edge = 0;
  }
  /** turn the head by a number of degrees */
  turn(dx: number, dy: number) {
    if (this.mode !== "look") return;
    this.free.yaw -= Math.max(-14, Math.min(14, dx));
    this.free.pitch = Math.max(-42, Math.min(34, this.free.pitch - Math.max(-9, Math.min(9, dy))));
  }
  setMode(m: "walk" | "look") {
    if (this.flight) this.flight = null;
    if (m === this.mode) return;
    if (m === "look") {
      this.free = { yaw: this.live.yaw, pitch: this.live.pitch };
      Object.assign(this.to, this.live, { fov: 66 });
      this.mode = "look";
    } else {
      // back to the path: take the short way round with the head
      const p = { ...this.to };
      this.progress = this.want;
      this.pace = { v: this.want * this.track.time, speed: 0 };
      this.track.at(this.progress, p);
      const back = p.yaw;
      this.live.yaw = back + wrap(this.live.yaw - back);
      this.fly(p, "walk");
    }
  }
  get moving() {
    return !!this.flight;
  }
  /** the way from above into a room. k from 0 to 1, driven by the scroll or by a tween */
  descend(k: number, end: Pose, then: "walk" | "look" = "look") {
    this.flight = null;
    this.down = k;
    this.above = aboveFor(this.world.aspect);
    this.landing = { ...end, yaw: this.above.yaw + wrap(end.yaw - this.above.yaw) };
    if (k >= 1) {
      this.mode = then;
      this.free = { yaw: end.yaw, pitch: end.pitch };
      Object.assign(this.live, end);
      Object.assign(this.to, end);
      return;
    }
    this.mode = "above";
  }
  /** a place the caller works out itself, for flights outside */
  hold(p: Pose) {
    this.flight = null;
    this.mode = "free";
    Object.assign(this.to, p);
    Object.assign(this.live, p);
  }
  private crane(o: Pose) {
    const [a, b, k] = [this.above, this.landing, this.down];
    const s = soften;
    const flat = s(k * 1.12);
    const fall = s(k) ** 1.25;
    o.x = a.x + (b.x - a.x) * flat;
    o.y = a.y + (b.y - a.y) * flat;
    o.z = b.z + (a.z - b.z) * (1 - fall) ** 1.6;
    o.yaw = a.yaw + (b.yaw - a.yaw) * s((k - 0.25) / 0.75);
    o.pitch = a.pitch + (b.pitch - a.pitch) * s((k - 0.35) / 0.65) - 14 * Math.sin(Math.PI * Math.min(1, k * 1.3)) * (k < 0.77 ? 1 : 0);
    o.fov = a.fov + (b.fov - a.fov) * s(k);
  }
  /** walks to a place through the doors, around the furniture */
  fly(end: Pose, then: "walk" | "look" = "look", done?: () => void, keep = false) {
    const from = { ...this.live };
    const way = route([from.x, from.y], [end.x, end.y]);
    const len = [0];
    for (let i = 1; i < way.length; i++) len.push(len[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
    const L = len[len.length - 1];
    this.flight = { way, len, s: { v: 0, speed: 0 }, yaw: { v: from.yaw, speed: 0 }, from, end: { ...end, yaw: from.yaw + wrap(end.yaw - from.yaw) }, back: then, follow: L > 2.2 && !keep, skip: L > 9.5, done };
    this.mode = "fly";
    if (this.calm) this.land();
  }
  /** the end of a way at once, for visitors who do not want movement */
  private land() {
    const f = this.flight;
    if (!f) return;
    this.world.dissolve();
    f.s = { v: f.len[f.len.length - 1], speed: 0 };
    f.yaw = { v: f.end.yaw, speed: 0 };
    Object.assign(this.to, f.end);
    Object.assign(this.live, f.end);
  }
  /** a few steps in the direction of the eyes (or backwards) */
  step(dir: number) {
    if (this.mode !== "look" || this.flight) return;
    const p = ahead(this.live.x, this.live.y, ((this.free.yaw + (dir < 0 ? 180 : 0)) * Math.PI) / 180);
    if (p) this.goTo(...p, dir < 0);
  }
  /** click on the floor: walk there and look where the steps lead */
  goTo(x: number, y: number, backwards = false) {
    const d = Math.hypot(x - this.live.x, y - this.live.y);
    if (d < 0.4) return;
    const end = { x, y, z: EYE, yaw: this.free.yaw, pitch: hold(this.free.pitch, -6, 4), fov: 66 };
    if (!backwards && d > 2.2) {
      const way = route([this.live.x, this.live.y], [x, y]);
      const [a, b] = [way[Math.max(0, way.length - 12)], way[way.length - 1]];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.3) end.yaw = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    }
    this.fly(end, "look", undefined, backwards);
  }

  /** the place after s metres of the way, and the direction a person looks there: a little ahead */
  private along(f: NonNullable<Rig["flight"]>, s: number): [number, number, number] {
    const { way, len } = f;
    const L = len[len.length - 1];
    const at = (q: number): Point => {
      const v = hold(q, 0, L);
      let i = 0;
      while (i < len.length - 2 && len[i + 1] < v) i++;
      const u = (v - len[i]) / Math.max(1e-6, len[i + 1] - len[i]);
      return [way[i][0] + (way[i + 1][0] - way[i][0]) * u, way[i][1] + (way[i + 1][1] - way[i][1]) * u];
    };
    const [x, y] = at(s);
    const [ax, ay] = at(s + 1.3);
    const [bx, by] = at(Math.min(s, L - 0.3));
    return [x, y, (Math.atan2(ay - by, ax - bx) * 180) / Math.PI];
  }

  private walkOn(f: NonNullable<Rig["flight"]>, o: Pose, dt: number) {
    const L = f.len[f.len.length - 1];
    // a long way: a few steps, a soft change of picture, and the last steps into the room
    if (f.skip && f.s.v > 1.5) {
      f.skip = false;
      this.world.dissolve();
      f.s.v = L - 3.6;
      const [x, y, dir] = this.along(f, f.s.v);
      f.yaw = { v: dir, speed: 0 };
      f.end.yaw = dir + wrap(f.end.yaw - dir);
      Object.assign(this.live, { x, y, yaw: dir });
      o.pitch = this.live.pitch = -2;
    }
    const rest = L - f.s.v;
    const [, , dir] = this.along(f, f.s.v);
    const ahead_ = f.follow && rest > 1.5;
    const goal = f.yaw.v + wrap((ahead_ ? dir : f.end.yaw) - f.yaw.v);
    glide(f.yaw, goal, 0.62, 64, 130, dt);
    // first the head turns, then the feet follow
    const off = f.follow ? Math.abs(wrap(dir - f.yaw.v)) : 0;
    const pace = PACE * (rest > 1 ? 1 - 0.9 * soften((off - 28) / 60) : 1);
    glide(f.s, L, 0.9, Math.max(0.1, pace), 1.1, dt);
    const [x, y] = this.along(f, f.s.v);
    const e = L > 0.05 ? soften(f.s.v / L) : 1;
    Object.assign(o, { x, y, z: f.from.z + (f.end.z - f.from.z) * e, yaw: f.yaw.v });
    o.pitch = damp(o.pitch, ahead_ ? -2.5 : f.end.pitch, 1.8, dt);
    o.fov = damp(o.fov, f.end.fov, 1.6, dt);
    if (rest > 0.012 || Math.abs(wrap(f.end.yaw - f.yaw.v)) > 0.5) return;
    this.flight = null;
    this.mode = f.back;
    this.free = { yaw: o.yaw, pitch: o.pitch };
    if (f.back === "walk") {
      // the path counts its turns: give the head the same number
      const p = { ...o };
      this.track.at(this.progress, p);
      const turns = Math.round((p.yaw - o.yaw) / 360) * 360;
      o.yaw += turns;
      this.live.yaw += turns;
    }
    f.done?.();
  }

  /** once per frame. Answers whether the picture changes */
  update(dt: number) {
    const o = this.to;
    const v = this.live;
    const f = this.flight;
    const before = { ...v };
    this.above = aboveFor(this.world.aspect);
    if (f) {
      this.walkOn(f, o, dt);
    } else if (this.mode === "above") {
      this.crane(o);
    } else if (this.mode === "free") {
      // the caller moves
    } else if (this.mode === "walk") {
      const T = this.track.time;
      const far = Math.abs(this.want * T - this.pace.v);
      if (this.calm) this.pace = { v: this.want * T, speed: 0 };
      else if (far > 5 && (this.want <= 0.0005 || this.want >= 0.9995)) {
        // the page has already scrolled past the walk: show its first or last picture
        this.world.dissolve();
        this.arrive();
      } else glide(this.pace, this.want * T, 1, BRISK, 1.15, dt);
      this.stood = this.pace.v > T - 0.35 ? this.stood + dt : 0;
      this.progress = this.pace.v / T;
      this.track.at(this.progress, o);
    } else {
      this.free.yaw -= this.edge * dt * 38;
      o.yaw = this.free.yaw;
      o.pitch = this.free.pitch;
    }
    const lean = this.calm ? 0 : this.mode === "walk" ? 1 : this.mode === "above" ? (1 - this.down) * 0.35 : 0;
    this.lean.x = damp(this.lean.x, this.leanTo.x * lean, 2.6, dt);
    this.lean.y = damp(this.lean.y, this.leanTo.y * lean, 2.6, dt);
    const k = this.mode === "free" ? 60 : f ? 14 : this.mode === "walk" || this.mode === "above" ? 9 : 7;
    v.x = damp(v.x, o.x, k, dt);
    v.y = damp(v.y, o.y, k, dt);
    v.z = damp(v.z, o.z, k, dt);
    v.yaw = damp(v.yaw, o.yaw, k, dt);
    v.pitch = damp(v.pitch, o.pitch, k, dt);
    v.fov = damp(v.fov, o.fov, 5, dt);
    const speed = Math.hypot(v.x - before.x, v.y - before.y) / Math.max(dt, 0.001);
    this.bob += dt * Math.min(1, speed) * 5.2;
    const p = this.world.pose;
    p.x = v.x;
    p.y = v.y;
    p.z = v.z + (this.calm ? 0 : Math.sin(this.bob) * 0.008 * Math.min(1, speed));
    p.yaw = v.yaw - this.lean.x * 16;
    p.pitch = v.pitch - this.lean.y * 7;
    p.fov = v.fov;
    p.frame = this.mode === "free" ? this.to.frame : null;
    return Math.abs(p.x - before.x) + Math.abs(p.y - before.y) + Math.abs(v.yaw - before.yaw) * 0.02 + Math.abs(v.pitch - before.pitch) * 0.02 + Math.abs(v.fov - before.fov) * 0.02 + Math.abs(this.lean.x - this.leanTo.x * lean) * 0.05 + Math.abs(this.lean.y - this.leanTo.y * lean) * 0.05 > 0.0006;
  }
}
