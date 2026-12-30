import type { HomeWorld, Pose } from "./HomeWorld";
import { BACK_SHOT, HOME_SHOT, TOWER_SHOT, WAY, floorBase, groupShot, wayShot, wayTo } from "./pictures";
import { ABOVE, aboveFor } from "./rig";

const RAD = Math.PI / 180;
const ss = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const groupNo = (floor: number) => Math.floor((floor - 1) / 5) + 1;

/** where the camera of the homepage picture stands, and which part of the picture is on screen */
export type Cut = { x: number; y: number; w: number; h: number };
const TX = 18 / 13.859649;
const TY = TX / (16 / 9);
const LIFT = (0.0696272 * 36) / 13.859649;
const frameOf = (c: Cut): [number, number, number, number] => [(c.x - 0.5) * 2 * TX, (c.x + c.w - 0.5) * 2 * TX, (c.y - 0.5) * 2 * TY + LIFT, (c.y + c.h - 0.5) * 2 * TY + LIFT];
const centred = (fov: number, aspect: number): [number, number, number, number] => {
  const t = Math.tan((fov * RAD) / 2);
  return [-t * aspect, t * aspect, -t, t];
};

/** The pictures for the way to a floor: the whole view, the sharp tower, five on the way, and the terraces of these five floors */
const NAMES = (g: number, tall: boolean) => ["home", "tower", ...WAY.map((_, i) => `w${g}-${i + 1}${tall ? "p" : ""}`), `g${g}${tall ? "p" : ""}`];
/** and the view without the tower, behind all of them */
const ALL = (g: number, tall: boolean) => ["back", ...NAMES(g, tall)];
/** upright screens get their own pictures: the middle part, finer */
export const isTall = (aspect: number) => aspect < 0.78;
/** when the camera stands exactly where each of them was taken */
const WHEN = [0, 0, ...WAY.map((w) => w[0]), 0.52];
export function prepareFloor(w: HomeWorld, floor: number) {
  const g = groupNo(floor);
  const tall = isTall(w.aspect);
  const shots = [BACK_SHOT, HOME_SHOT, TOWER_SHOT, ...WAY.map((_, i) => wayShot(g, i + 1, tall)), groupShot(g, tall)];
  return Promise.all(ALL(g, tall).map((n, i) => w.picture(n, shots[i], i - 1).load));
}
/** the pictures of all other floors give their memory back: five of them have 4K, together they need as much as a whole home */
export const onlyFloor = (w: HomeWorld, floor: number) => w.forget(ALL(groupNo(floor), isTall(w.aspect)));
export const floorReady = (w: HomeWorld, floor: number) => ALL(groupNo(floor), isTall(w.aspect)).every((n) => w.has(n));

/**
 * The visitor rests on a floor: everything for its flight is loaded and drawn once where nobody sees it. The click then only has to fly.
 * go = false as soon as something else is wanted.
 */
export async function rehearseFloor(w: HomeWorld, floor: number, cut: () => Cut, go: () => boolean) {
  w.standOn(floor);
  await Promise.all([prepareFloor(w, floor), w.settle()]);
  if (!go()) return;
  onlyFloor(w, floor);
  const pose = { ...ABOVE };
  for (const t of [0.05, 0.2, 0.3, 0.42, 0.6, 1]) {
    await w.rehearse(() => {
      if (!go()) return null;
      floorFlight(w, floor, t, cut(), w.aspect, pose, aboveFor(w.aspect));
      return pose;
    });
  }
}

/**
 * The flight to a floor. t from 0 (the homepage picture) to 1 (the floor stands open, seen from above).
 * First past the garden to the terraces of these five floors, there the chosen floor turns into the real 3D home,
 * then the camera rises and the ceiling lifts off. `pass` lets the camera come up or down the last metres after a change to other terraces.
 */
export function floorFlight(w: HomeWorld, floor: number, t: number, cut: Cut, aspect: number, out: Pose, above: Pose = ABOVE, pass = { dz: 0 }) {
  const base = floorBase(floor);
  const g = groupNo(floor);
  w.standOn(floor);
  const way = wayTo(g, t);
  const b = ss(0.54, 1, t);
  const go = (from: number, k: "x" | "y" | "z" | "yaw" | "pitch") => mix(from, above[k], b);
  out.x = go(way.at[0], "x");
  out.y = go(way.at[1], "y");
  out.z = go(way.at[2] - base + pass.dz * ss(0, 0.5, t), "z") + Math.sin(Math.PI * b) * 1.5;
  out.yaw = go(way.yaw, "yaw");
  out.pitch = go(way.pitch, "pitch");
  out.fov = above.fov;
  const f0 = frameOf(cut);
  // the picture of the five floors fills the screen exactly when the camera reaches its place
  const f1 = centred((2 * Math.atan(Math.min(18 / 40 / (4 / 3), 18 / 40 / aspect) * 0.94)) / RAD, aspect);
  const f2 = centred(aspect < 1.25 ? Math.min(82, (2 * Math.atan(Math.tan((above.fov * RAD) / 2) * Math.min(1.45, 1.25 / aspect) ** 0.62)) / RAD) : above.fov, aspect);
  const e = ss(0.03, 0.55, t);
  out.frame = f0.map((v, i) => mix(mix(v, f1[i], e), f2[i], b)) as Pose["frame"];
  const real = ss(0.53, 0.68, t);
  // From picture to closer picture. Each one comes in before the camera reaches its place: seen from a little further back it is sharp and shows no gaps.
  // The one before stays underneath until the next one covers it
  const names = NAMES(g, isTall(aspect));
  // one that did not arrive is left out, and the next one comes in earlier
  let last = 0;
  const ink = WHEN.map((at, i) => {
    if (!w.drawn(names[i])) return 0;
    if (i < 2) return 1;
    const v = ss(mix(last, at, 0.25), mix(last, at, 0.8), t);
    last = at;
    return v;
  });
  const full = ink.lastIndexOf(1);
  const under = ink.findLastIndex((v, i) => v > 0 && i < full);
  w.show(real, real >= 1 ? [] : [["back", 1], ...names.map((n, i): [string, number] => [n, i >= under || (i === 0 && full < 4) ? ink[i] : 0])]);
  w.dash = 0;
  w.showAll(true);
  // the floors above melt away together with the ceiling: one looks straight into the lit rooms, never on a dark roof. Then the walls go down
  w.setCut(t < 0.5 ? 3.45 : mix(2.96, 1.5, ss(0.62, 0.95, t)), t < 0.5);
}
