import { STEPS, STOPS_AT } from "./gardenSteps";
import type { Course } from "./Guide";
import type { PictureSpec, PictureWorld } from "./PictureWorld";
import type { Spot } from "./way";

/** two sets of pictures: one for wide screens, one for upright ones, with more of the sky and the ground */
export const GARDEN: Record<"wide" | "tall", PictureSpec> = {
  wide: { dir: "step-garden/wide", keys: STEPS, hfov: 80, aspect: 4 / 3, grid: [533, 400], near: 0.9, view: [44, 60] },
  tall: { dir: "step-garden/tall", keys: STEPS, hfov: 54, aspect: 0.5, grid: [240, 480], near: 0.9, view: [44, 80] },
};

/** metres and degrees in a second, before the pace of the site */
const [WALK, TURN] = [1.55, 24];
const TICK = 1 / 30;

type Garden = Course & { /** second -> place on the way, counted in pictures */ step(t: number): number; /** and back, as a part of the whole time */ share(i: number): number };
/** The way up the garden stair. The visitor slows down where there is something to see. */
export function gardenWay(): Garden {
  const n = STEPS.length;
  const stops = Object.values(STOPS_AT) as number[];
  const when = [0];
  for (let i = 1; i < n; i++) {
    const [a, b] = [STEPS[i - 1], STEPS[i]];
    const near = Math.max(...stops.slice(1).map((s) => Math.exp(-(((i - 0.5 - s) / 2.6) ** 2))));
    when.push(when[i - 1] + Math.hypot((b[0] - a[0]) / WALK, (b[1] - a[1]) / WALK, (b[3] - a[3]) / TURN) * (1 + 0.95 * near));
  }
  const pause = 1.2;
  const time = when[n - 1] + pause;
  // even steps of time, then softly spread over their neighbours: no hard change of speed
  const raw: number[] = [];
  for (let t = 0, i = 0; t <= time + TICK; t += TICK) {
    while (i < n - 2 && when[i + 1] < t) i++;
    raw.push(Math.min(n - 1, i + (t - when[i]) / (when[i + 1] - when[i])));
  }
  const r = 24;
  const k = Array.from({ length: r * 2 + 1 }, (_, i) => Math.exp(-(((i - r) / 9) ** 2) / 2));
  const all = k.reduce((s, x) => s + x, 0);
  const soft = raw.map((_, i) => k.reduce((s, x, j) => s + x * raw[Math.min(raw.length - 1, Math.max(0, i + j - r))], 0) / all);
  // the first and the last picture are places, not moments
  const [lo, hi] = [soft[0], soft[soft.length - 1]];
  const line = soft.map((x) => ((x - lo) / (hi - lo)) * (n - 1));
  const step = (t: number) => {
    const p = Math.min(line.length - 1.0001, Math.max(0, t / TICK));
    const i = Math.floor(p);
    return line[i] + (line[i + 1] - line[i]) * (p - i);
  };
  // exactly, also between two ticks: the visitor comes to rest on a picture, not beside it
  const second = (i: number) => {
    const q = line.findIndex((x) => x >= i - 1e-6);
    return q < 1 ? 0 : (q - 1 + Math.min(1, (i - line[q - 1]) / Math.max(1e-6, line[q] - line[q - 1]))) * TICK;
  };
  const marks = Object.entries(STOPS_AT).map(([id, i], q) => ({ id, at: q ? second(i) : 0, say: q ? Math.max(0.1, second(i) - 3.6) : 0 }));
  const at = (t: number, o: Spot) => {
    const u = step(t);
    const i = Math.min(n - 2, Math.floor(u));
    const f = u - i;
    const [a, b, c, d] = [STEPS[Math.max(0, i - 1)], STEPS[i], STEPS[i + 1], STEPS[Math.min(n - 1, i + 2)]];
    const round = (j: number) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f ** 3);
    [o.x, o.y, o.z, o.yaw, o.pitch] = [0, 1, 2, 3, 4].map(round);
    o.shift = 0;
    return o;
  };
  return { time, marks, at, step, share: (i) => second(i) / time };
}
/** softly from 0 to 1 while x goes from a to b */
const ease = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
export const gardenMoves = (world: PictureWorld, way: Garden, t: number) => {
  world.at = way.step(t);
  // beside the stair the beds of flowers lie right below: the eyes go down to them, and up again for the last steps
  world.low = ease(STOPS_AT.flowers - 9, STOPS_AT.flowers - 1, world.at) * (1 - ease(STOPS_AT.fountain + 3, STOPS_AT.fountain + 12, world.at));
};
