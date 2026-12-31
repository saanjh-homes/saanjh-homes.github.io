import { HURRY, glide, type Soft } from "@/lib/pace";
import type { Stage } from "./stage";
import type { Mark, Spot } from "./way";

/** the scroll can make the walk a little faster than its own time, not more */
const BRISK = 1.22;
/** after the scroll has stopped the visitor walks on for at most this many seconds */
const REACH = 3;
/** seconds with the last view before the page can go on */
const STAY = 1.4;
/** degrees the head turns with the mouse, to the side and up. More than this sweeps the whole room over the screen, and the eye sees it blurred (Jay, 31 December 2026: 13 and 6 before) */
const SWAY = [5, 2.5];
/** metres to the middle of a model that is seen from outside */
const FAR = 70;
const damp = (a: number, b: number, speed: number, dt: number) => a + (b - a) * (1 - Math.exp(-speed * dt));
const hold = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
/** a way through a place: where the visitor is at every second */
export type Course = { readonly time: number; readonly marks: Mark[]; at(t: number, o: Spot): Spot };
/** a circle around something worth a closer look */
export type Orbit = { x: number; y: number; z: number; far: number; /** degrees: where it begins, and the two ends */ turn: [number, number, number] };

/**
 * Leads the visitor through a place. The scroll sets a wanted second of the way, the visitor follows at walking pace (the same idea as `rig.ts` in the homes).
 * Dragging turns the head, the next scroll turns it back to the way. `circle` leaves the way and goes round one thing.
 */
export class Guide<W extends Stage = Stage> {
  /** 0 to 1 on the way */
  progress = 0;
  calm = false;
  private want = 0;
  private asked = 0;
  private stood = 0;
  /** where the visitor came to rest on one of the pictures */
  private still = -1;
  private pace: Soft = { v: 0, speed: 0 };
  private readonly spot: Spot;
  private head = { yaw: 0, pitch: 0 };
  private headTo = { yaw: 0, pitch: 0 };
  private lean = { x: 0, y: 0 };
  private leanTo = { x: 0, y: 0 };
  private round: { o: Orbit; k: number; turn: number; tip: number; turnTo: number; tipTo: number; from: Spot } | null = null;
  /** seconds for the whole way at the pace of the site */
  readonly time: number;

  constructor(private readonly world: W, private readonly way: Course, private readonly moves: (w: W, t: number) => void) {
    this.time = way.time / (HURRY / 2);
    this.spot = { ...world.pose };
    this.place(1);
    Object.assign(world.pose, this.spot);
  }
  get stops() {
    return this.way.marks.map((m) => ({ id: m.id, at: Math.min(1, m.at / this.way.time) }));
  }
  get circling() {
    return !!this.round;
  }
  walkTo(p: number, now = false) {
    let q = hold(p, 0, 1);
    // the page scrolls in whole pixels, the resting place lies between two of them
    if (Math.abs(q - this.still) * this.time < 0.012) q = this.still;
    if (q !== this.want) {
      this.asked = performance.now();
      // going on: the eyes come back to the way
      if (Math.abs(q - this.want) * this.time > 0.02) this.headTo = { yaw: 0, pitch: 0 };
    }
    this.want = q;
    if (now) this.arrive();
  }
  private arrive() {
    this.progress = this.want;
    this.pace = { v: this.want * this.time, speed: 0 };
  }
  /** another part of the way, with a soft change of picture */
  leap(p: number) {
    this.world.dissolve();
    this.round = null;
    this.head = { yaw: 0, pitch: 0 };
    this.headTo = { yaw: 0, pitch: 0 };
    this.want = hold(p, 0, 1);
    this.arrive();
  }
  /** when the scroll rests the visitor comes to a stop a few steps on. Answers where the scroll belongs then */
  settle(): number | null {
    if (this.round || this.calm || this.want <= 0.0005 || this.want >= 0.9995 || performance.now() - this.asked < 170) return null;
    const far = this.want * this.time - this.pace.v;
    if (Math.abs(far) < 0.05 && this.world.calmAt && performance.now() - this.asked > 420) {
      const to = this.world.calmAt(this.want);
      if (Math.abs(to - this.want) * this.time < 0.008 || to < 0.0005 || to > 0.9995) return null;
      this.want = this.still = to;
      return to;
    }
    if (Math.abs(far) <= REACH + 0.05) return null;
    if (Math.abs(far) > Math.max(14, Math.min(30, this.time * 0.3))) {
      this.world.dissolve();
      this.arrive();
      return null;
    }
    this.want = (this.pace.v + Math.sign(far) * REACH) / this.time;
    return this.want;
  }
  /** how far the page may be scrolled: a few steps ahead of the visitor, and to the end only when the last view was seen */
  get leash() {
    return this.calm || this.stood > STAY ? 1 : Math.min(this.pace.v + REACH, this.time - 0.02) / this.time;
  }
  /** pointer from -1 to 1, both ways */
  point(x: number, y: number) {
    this.leanTo = { x, y };
  }
  rest() {
    this.leanTo = { x: 0, y: 0 };
  }
  /** degrees */
  turn(dx: number, dy: number) {
    const r = this.round;
    if (r) {
      r.turnTo = hold(r.turnTo - dx, r.o.turn[1], r.o.turn[2]);
      r.tipTo = hold(r.tipTo + dy * 0.6, -3, 20);
      return;
    }
    const [a, b] = this.world.reach ?? [170, 34];
    this.headTo.yaw = hold(this.headTo.yaw + dx, -a, a);
    this.headTo.pitch = hold(this.headTo.pitch - dy, -b, Math.min(b, 30));
  }
  circle(o: Orbit) {
    this.world.dissolve();
    this.round = { o, k: 0, turn: o.turn[0], turnTo: o.turn[0], tip: 6, tipTo: 6, from: { ...this.spot } };
  }
  /** back to the way */
  leave() {
    if (!this.round) return;
    this.world.dissolve();
    this.round = null;
  }
  private place(dt: number) {
    const s = this.spot;
    if (this.round) {
      const r = this.round;
      r.turn = damp(r.turn, r.turnTo, 7, dt);
      r.tip = damp(r.tip, r.tipTo, 7, dt);
      // one step closer when it begins
      r.k = Math.min(1, r.k + dt / 1.9);
      const e = 1 - (1 - r.k) ** 3;
      // upright screens show less to the sides: stand further away
      const far = (r.o.far + (this.calm ? 0 : (1 - e) * 0.9)) * (this.world.aspect < 1 ? 1.22 : 1);
      const [a, t] = [((90 + r.turn) * Math.PI) / 180, (r.tip * Math.PI) / 180];
      s.x = r.o.x + Math.cos(a) * Math.cos(t) * far;
      s.y = r.o.y + Math.sin(a) * Math.cos(t) * far;
      s.z = r.o.z + 0.72 + Math.sin(t) * far;
      // on wide screens the list of cars stands at the right: the car moves a little to the left
      s.yaw = 270 + r.turn - (this.world.aspect > 1.3 ? 4 : 0);
      s.pitch = -r.tip;
      s.fov = 40;
      s.shift = this.world.aspect < 1 ? 0.3 : 0.1;
      return Math.abs(r.turn - r.turnTo) + Math.abs(r.tip - r.tipTo) + (r.k < 1 ? 1 : 0);
    }
    this.way.at(this.pace.v * (HURRY / 2), s);
    return 0;
  }

  private stroll(p: Spot, k: number) {
    const [turn, tip] = [(p.yaw * Math.PI) / 180, (p.pitch * Math.PI) / 180];
    // what is looked at stays in the middle
    const [x, y, z] = [p.x + Math.cos(turn) * Math.cos(tip) * FAR, p.y + Math.sin(turn) * Math.cos(tip) * FAR, p.z + Math.sin(tip) * FAR];
    const to = turn + ((this.lean.x * 5 - hold(this.head.yaw, -40, 40) * 0.6) * Math.PI * k) / 180;
    const up = tip + ((this.lean.y * 2.2 + hold(this.head.pitch, -20, 20) * 0.3) * Math.PI * k) / 180;
    p.x = x - Math.cos(to) * Math.cos(up) * FAR;
    p.y = y - Math.sin(to) * Math.cos(up) * FAR;
    p.z = z - Math.sin(up) * FAR;
    p.yaw = (to * 180) / Math.PI;
    p.pitch = (up * 180) / Math.PI;
  }

  /** once per frame. Answers whether the picture changes */
  update(dt: number) {
    const p = this.world.pose;
    const before = { ...p };
    if (!this.round) {
      const far = Math.abs(this.want * this.time - this.pace.v);
      if (this.calm) this.pace = { v: this.want * this.time, speed: 0 };
      else if (far > 5 && (this.want <= 0.0005 || this.want >= 0.9995)) {
        this.world.dissolve();
        this.arrive();
      } else {
        // no further than the pictures are loaded
        const end = Math.max(this.pace.v, (this.world.until ?? 1) * this.time);
        glide(this.pace, Math.min(this.want * this.time, end), 0.9, BRISK, 1.5, dt);
      }
      this.stood = this.pace.v > this.time - 0.35 ? this.stood + dt : 0;
      this.progress = this.pace.v / this.time;
    }
    this.moves(this.world, this.pace.v * (HURRY / 2));
    const more = this.place(dt);
    const quiet = this.calm || this.round ? 0 : 1;
    this.lean.x = damp(this.lean.x, this.leanTo.x * quiet, 2.6, dt);
    this.lean.y = damp(this.lean.y, this.leanTo.y * quiet, 2.6, dt);
    this.head.yaw = damp(this.head.yaw, this.headTo.yaw, 6, dt);
    this.head.pitch = damp(this.head.pitch, this.headTo.pitch, 6, dt);
    const s = this.spot;
    // in front of a hall that is cut open the visitor does not turn the head, but walks a few steps round the model
    const out = this.round ? 0 : (this.world.outside?.(s) ?? 0);
    const small = this.round ? 0 : 1 - out;
    Object.assign(p, s);
    const [a, b] = this.world.reach ?? [999, 999];
    p.yaw = s.yaw + hold(this.head.yaw * small - this.lean.x * Math.min(SWAY[0], a) * small, -a, a);
    p.pitch = hold(s.pitch + hold(this.head.pitch * small - this.lean.y * Math.min(SWAY[1], b) * small, -b, b), -60, 50);
    if (out > 0.001) this.stroll(p, out);
    return more + Math.abs(p.x - before.x) + Math.abs(p.y - before.y) + Math.abs(p.z - before.z) + Math.abs(wrap(p.yaw - before.yaw)) * 0.02 + Math.abs(p.pitch - before.pitch) * 0.02 + Math.abs(p.fov - before.fov) * 0.02 > (this.world.calmAt ? 0.00004 : 0.0006);
  }
}
