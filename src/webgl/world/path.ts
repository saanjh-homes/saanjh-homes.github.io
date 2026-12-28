import type { HomeKey } from "@/data/floors";
import type { Pose } from "./HomeWorld";
import { FLOOR as POOL } from "./floor";
import { FLOOR as TIMBER } from "./timber/floor";
import { FLOOR as CROWN } from "./crown/floor";
import { FLOOR as SKY } from "./sky/floor";
import { FLOOR as HORIZON } from "./horizon/floor";
import { FLOOR as STONE } from "./stone/floor";
import { FLOOR as WAVE } from "./wave/floor";
import { FLOOR as GARDEN } from "./garden/floor";
import { EYE, roomAt, type RoomKey } from "./rooms";
import type { Walk } from "./walks";

export type Stop = { id: string; at: number };
export type Point = [number, number];

/** How much faster than the calm walk of walk.mjs the visitor goes. This one number makes all sixteen walks faster or slower (2 since the feedback of 28 December) */
const HURRY = 2;
/** the scroll in pixels for one second of walking */
export const perSecond = () => (window.innerWidth < 760 ? 72 : 110);

/**
 * A finished walk. The steps lie apart by the same time, so the same scroll is always the same calm pace.
 * They are made by v3/website-tools/world/walk.mjs from the real walls and furniture: change them there, not here.
 */
export class Track {
  readonly stops: Stop[];
  /** seconds for the whole way */
  readonly time: number;
  private readonly n: number;
  constructor(private readonly walk: Walk) {
    this.time = walk.time / HURRY;
    this.n = walk.steps.length / 5 - 1;
    this.stops = Object.entries(walk.stops).map(([id, at]) => ({ id, at }));
  }
  /** the place and the look for a part of the way, 0 to 1 */
  at(p: number, out: Pose) {
    const f = Math.min(0.999999, Math.max(0, p)) * this.n;
    const i = Math.floor(f);
    const u = f - i;
    const S = this.walk.steps;
    const v = (c: number) => {
      const get = (k: number) => S[Math.min(this.n, Math.max(0, k)) * 5 + c];
      const [a, b, d, e] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
      const [m, q] = [(d - a) / 2, (e - b) / 2];
      const [u2, u3] = [u * u, u * u * u];
      return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * d + (u3 - u2) * q;
    };
    out.x = v(0);
    out.y = v(1);
    out.z = EYE;
    out.yaw = v(2);
    out.pitch = v(3);
    out.fov = v(4);
    return out;
  }
  /** the part of the way that is closest to a place, without crossing a wall */
  nearest(x: number, y: number) {
    const room = roomAt(x, y);
    const o = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 0 };
    let [best, top] = [0, Infinity];
    for (let i = 0; i <= 500; i++) {
      this.at(i / 500, o);
      const d = Math.hypot(o.x - x, o.y - y) + (roomAt(o.x, o.y) === room ? 0 : 6);
      if (d < top) [best, top] = [i / 500, d];
    }
    return best;
  }
}

const NAMED: Partial<Record<RoomKey, string>> = { great: "great-room", gallery: "gallery", master: "master-bedroom", mbath: "master-bathroom", dress: "dressing", west: "hall", north: "hall", bed2: "bedroom-02", bed3: "bedroom-03", bed4: "bedroom-04", library: "library", cinema: "cinema", well: "wellness-room", terrace: "terrace" };
/** the name of the place where the visitor stands now, for the words on screen */
export function placeAt(x: number, y: number, before: string) {
  if (x > 0.5 && x < 6 && y > 8.9 && (y > 10 || before === "balcony" || x < 3.2)) return "balcony";
  const room = roomAt(x, y);
  // kitchen and dining room are one open space
  if (room === "dining") return y < (before === "show-kitchen" ? 3.9 : 3.5) ? "show-kitchen" : "dining-room";
  return NAMED[room] ?? before;
}

/** the best place to stand in each room */
export const ROOM_POSE: Record<string, { room: RoomKey; x: number; y: number; yaw: number; pitch: number; fov: number }> = {
  gallery: { room: "gallery", x: -1.6, y: 1.95, yaw: 96, pitch: -2, fov: 62 },
  "great-room": { room: "great", x: 1.35, y: 4.6, yaw: 128, pitch: -4, fov: 66 },
  "dining-room": { room: "dining", x: 9.3, y: 4.2, yaw: 30, pitch: -5, fov: 64 },
  "show-kitchen": { room: "dining", x: 16.4, y: 3.4, yaw: 212, pitch: -6, fov: 62 },
  "master-bedroom": { room: "master", x: -13.9, y: 5.0, yaw: 26, pitch: -4, fov: 64 },
  "master-bathroom": { room: "mbath", x: -12.3, y: 1.45, yaw: 204, pitch: -5, fov: 66 },
  dressing: { room: "dress", x: -7.0, y: 2.0, yaw: 222, pitch: -6, fov: 64 },
  "bedroom-02": { room: "bed2", x: -13.4, y: -5.15, yaw: 218, pitch: -5, fov: 66 },
  "bedroom-03": { room: "bed3", x: -7.0, y: -5.9, yaw: 236, pitch: -6, fov: 66 },
  "bedroom-04": { room: "bed4", x: 7.3, y: -5.9, yaw: -42, pitch: -6, fov: 66 },
  library: { room: "library", x: -2.95, y: -5.85, yaw: 252, pitch: -5, fov: 68 },
  cinema: { room: "cinema", x: 0.75, y: -6.2, yaw: -20, pitch: -3, fov: 68 },
  "wellness-room": { room: "well", x: 13.0, y: -4.7, yaw: -40, pitch: -5, fov: 66 },
  terrace: { room: "terrace", x: 12.9, y: 11.55, yaw: 160, pitch: -5, fov: 58 },
  balcony: { room: "great", x: 3.0, y: 9.9, yaw: 109, pitch: -2, fov: 63 },
};

// ------------------------------------------------------------------ the free floor
/** 0 = something stands here, 1 = narrow, 2 = good, 3 = plenty of room. Unpacked on first use */
const FLOORS: Record<HomeKey, typeof POOL> = { pool: POOL, timber: TIMBER, garden: GARDEN, wave: WAVE, stone: STONE, horizon: HORIZON, sky: SKY, crown: CROWN };
const open: Partial<Record<HomeKey, Uint8Array>> = {};
/** the furniture stands in other places in every interior: this says which one the visitor walks through */
let here: HomeKey = "pool";
export const walkIn = (home: HomeKey) => void (here = home);
/** the size of the grid is the same for all of them */
const FLOOR = POOL;
function grid() {
  const old = open[here];
  if (old) return old;
  const cells = (open[here] = new Uint8Array(FLOOR.w * FLOOR.h));
  let i = 0;
  for (const [, v, n] of FLOORS[here].cells.matchAll(/([a-d])([0-9A-Z]*)/g)) {
    const k = n ? parseInt(n, 36) : 1;
    cells.fill("abcd".indexOf(v), i, i + k);
    i += k;
  }
  return cells;
}
const cellOf = (x: number, y: number) => {
  const [i, j] = [Math.floor((x - FLOOR.x) / FLOOR.step), Math.floor((y - FLOOR.y) / FLOOR.step)];
  return i < 0 || j < 0 || i >= FLOOR.w || j >= FLOOR.h ? -1 : j * FLOOR.w + i;
};
const middleOf = (c: number): Point => [FLOOR.x + ((c % FLOOR.w) + 0.5) * FLOOR.step, FLOOR.y + (Math.floor(c / FLOOR.w) + 0.5) * FLOOR.step];
export const roomToStand = (x: number, y: number) => {
  const c = cellOf(x, y);
  return c < 0 ? 0 : grid()[c];
};
/** the closest place where a person can stand, in the same room if there is one */
export function standNear(x: number, y: number, far = 1.6): Point | null {
  if (roomToStand(x, y)) return [x, y];
  const [room, r] = [roomAt(x, y), Math.ceil(far / FLOOR.step)];
  let [best, top] = [null as Point | null, Infinity];
  for (let a = -r; a <= r; a++)
    for (let b = -r; b <= r; b++) {
      const [px, py] = [x + a * FLOOR.step, y + b * FLOOR.step];
      const d = Math.hypot(a, b) * FLOOR.step + (roomAt(px, py) === room ? 0 : 1);
      if (d < top && d <= far + 1 && roomToStand(px, py)) [best, top] = [[px, py], d];
    }
  return best;
}
/** true when one can walk straight from a to b */
export function clear(a: Point, b: Point, room = 1) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (FLOOR.step * 0.5));
  for (let i = 1; i < n; i++) if (roomToStand(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n) < room) return false;
  return true;
}

const PRICE = [Infinity, 2.6, 1.3, 1];
/** The way on foot from one place to another: through the doors, around the furniture, with soft corners. */
export function route(from: Point, to: Point): Point[] {
  const [a, b] = [standNear(...from) ?? from, standNear(...to) ?? to];
  const [s, e] = [cellOf(...a), cellOf(...b)];
  if (s < 0 || e < 0 || s === e) return [from, b];
  const [g, w] = [grid(), FLOOR.w];
  const cost = new Float32Array(g.length).fill(Infinity);
  const back = new Int32Array(g.length).fill(-1);
  const done = new Uint8Array(g.length);
  const heap: [number, number][] = [[0, s]];
  const push = (n: [number, number]) => {
    let i = heap.push(n) - 1;
    for (let u = (i - 1) >> 1; i && heap[u][0] > n[0]; i = u, u = (i - 1) >> 1) {
      heap[i] = heap[u];
      heap[u] = n;
    }
  };
  const pop = () => {
    const first = heap[0];
    const n = heap.pop()!;
    if (!heap.length) return first;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= heap.length) break;
      if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
      if (heap[c][0] >= n[0]) break;
      heap[i] = heap[c];
      i = c;
    }
    heap[i] = n;
    return first;
  };
  const left = (c: number) => Math.hypot((c % w) - (e % w), Math.floor(c / w) - Math.floor(e / w));
  cost[s] = 0;
  while (heap.length) {
    const c = pop()[1];
    if (c === e) break;
    if (done[c]) continue;
    done[c] = 1;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const m = c + dy * w + dx;
        if (m === c || m < 0 || m >= g.length || done[m] || !g[m]) continue;
        const q = cost[c] + Math.hypot(dx, dy) * PRICE[g[m]];
        if (q < cost[m]) {
          cost[m] = q;
          back[m] = c;
          push([q + left(m), m]);
        }
      }
  }
  if (back[e] < 0) return [from, from];
  const way: Point[] = [];
  for (let c = e; c >= 0; c = back[c]) way.unshift(middleOf(c));
  way[0] = from;
  way[way.length - 1] = b;
  // people do not walk on squares: pull the line straight, but never closer to a wall than before
  for (let k = 0; k < 160; k++)
    for (let i = 1; i < way.length - 1; i++) {
      const [x, y] = [0, 1].map((c) => way[i][c] + 0.5 * ((way[i - 1][c] + way[i + 1][c]) / 2 - way[i][c]));
      if (roomToStand(x, y) >= Math.min(2, roomToStand(...way[i]))) way[i] = [x, y];
    }
  return way;
}

/** Good places to stop, shown as rings on the floor. */
const SPOTS: Point[] = [
  // lift, gallery, great room
  [-1.55, 1.95], [-5.4, 1.95], [4, 2.12], [8.3, 2.15], [-2.2, 3.2], [1.2, 4.4], [1.4, 7.4], [2.6, 9.2], [6.8, 8.3],
  // kitchen and dining
  [10.2, 3.3], [9.4, 6.2], [14, 3.2], [17.2, 2.7],
  // terrace towards the lake and round to the garden
  [2.7, 11.6], [5, 12.2], [9.2, 12.4], [12.6, 11.3], [18.6, 8], [19.35, 3.9], [19.25, 1.7], [19.05, -2], [18.6, -5.9],
  // garden side
  [16.5, -5.5], [13.6, -4.9], [11.4, -4.5], [7.15, -4.6], [7.3, -5.9], [1.75, -4.6], [0.8, -6.4], [0.8, -8.6], [-3.4, -4.6], [-3.2, -6.4], [-5.4, -4.5], [-6.95, -4.6], [-6.95, -5.9], [-11.4, -4.6], [-13.4, -5.2], [-5.4, -1.2],
  // master suite
  [-8.4, 1.95], [-8.4, 3.6], [-11.2, 4.9], [-13.9, 5], [-11.95, 3.6], [-12.4, 1.5],
];
/** the next places to go to from here: only the ones one can walk to in a straight line */
export const nextSpots = (x: number, y: number) =>
  SPOTS.filter((p) => {
    const d = Math.hypot(p[0] - x, p[1] - y);
    return d < 8.5 && (d < 0.9 || clear([x, y], p));
  }).map(([a, b]) => ({ x: a, y: b }));
/** a few steps in one direction (radians): the best ring there, else as far as the floor is free */
export function ahead(x: number, y: number, a: number): Point | null {
  let [best, top] = [null as Point | null, 0.55];
  for (const p of nextSpots(x, y)) {
    const [dx, dy] = [p.x - x, p.y - y];
    const d = Math.hypot(dx, dy);
    if (d < 0.9 || d > 6) continue;
    const s = (dx * Math.cos(a) + dy * Math.sin(a)) / d - d * 0.035;
    if (s > top) [best, top] = [[p.x, p.y], s];
  }
  if (best) return best;
  for (let d = 2.4; d >= 0.8; d -= 0.2) {
    const p: Point = [x + Math.cos(a) * d, y + Math.sin(a) * d];
    if (roomToStand(...p) > 1 && clear([x, y], p)) return p;
  }
  return null;
}
