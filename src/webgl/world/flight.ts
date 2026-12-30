import { groupNo } from "@/data/floors";
import type { HomeWorld, Pose } from "./HomeWorld";
import { BACK_SHOT, HOME_SHOT, TOWER_SHOT, WAY, floorBase, groupShot, wayShot, wayTo, type Sheet } from "./pictures";
import { ABOVE, aboveFor } from "./rig";

const RAD = Math.PI / 180;
const ss = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export { groupNo };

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
  return Promise.all(ALL(g, tall).map((n, i) => w.picture(n, shots[i]).load));
}
/** the pictures of all other floors give their memory back: five of them have 4K, together they need as much as a whole home */
export const onlyFloor = (w: HomeWorld, floor: number) => w.forget(ALL(groupNo(floor), isTall(w.aspect)));
export const floorReady = (w: HomeWorld, floor: number) => ALL(groupNo(floor), isTall(w.aspect)).every((n) => w.has(n));

/**
 * The visitor rests on a floor: everything for its flight is loaded and drawn once where nobody sees it. The click then only has to fly.
 * go = false as soon as something else is wanted. tell = how much is done, for the loader. Answers true when the flight is ready.
 */
export async function rehearseFloor(w: HomeWorld, floor: number, cut: () => Cut, go: () => boolean, tell: (part: number) => void) {
  w.standOn(floor);
  const names = ALL(groupNo(floor), isTall(w.aspect));
  const look = window.setInterval(() => go() && tell(0.45 * w.standing + (0.4 * names.filter((n) => w.has(n)).length) / names.length), 120);
  await Promise.all([prepareFloor(w, floor), w.settle()]).finally(() => window.clearInterval(look));
  if (!go()) return false;
  onlyFloor(w, floor);
  const pose = { ...ABOVE };
  const steps = [0.05, 0.2, 0.3, 0.42, 0.6, 1];
  for (const [i, t] of steps.entries()) {
    await w.rehearse(() => {
      if (!go()) return null;
      floorFlight(w, floor, t, cut(), w.aspect, pose, aboveFor(w.aspect));
      return pose;
    });
    if (!go()) return false;
    tell(0.85 + (0.15 * (i + 1)) / steps.length);
  }
  return true;
}

/**
 * From picture to closer picture. The next one always lies ready below the one on screen: behind a tree the camera soon sees more than this picture knows, and the next one has it.
 * Then the one on screen melts away, before the camera reaches the place of the next: seen from a little further back a picture is sharp and shows no gaps.
 * At the bottom it stays until then, for the edges of the screen. A picture that did not arrive is left out
 */
function pile(w: HomeWorld, names: string[], t: number): Sheet[] {
  const have = names.map((name, i) => ({ name, at: WHEN[i] })).filter((p, i) => i !== 1 && w.drawn(p.name));
  if (!have.length) return [];
  /** from here on picture k is the one on screen */
  const from = (k: number) => (k ? mix(have[k - 1].at, have[k].at, 0.9) : -1);
  let k = 0;
  while (k + 1 < have.length && t >= from(k + 1)) k++;
  const [last, now, next] = [have[k - 1], have[k], have[k + 1]];
  // the first moments on screen: the one before leaves the bottom, the next one comes in below
  const settled = k ? ss(from(k), now.at, t) : 1;
  const go = next ? 1 - ss(mix(now.at, next.at, 0.45), from(k + 1), t) : 1;
  // while the next one waits it gives only its far trees: its terraces, seen from here, would be long streaks
  const near = next ? ss(mix(now.at, next.at, 0.15), mix(now.at, next.at, 0.45), t) : 0;
  const list: Sheet[] = [{ name: "back", ink: 1, at: 0 }, { name: now.name, under: 1, underAt: 3, ink: go, at: 6 }];
  if (last) list.push({ name: last.name, under: 1 - settled, underAt: 2, ink: next ? 0 : 1 - settled, at: 2 });
  if (next) list.push({ name: next.name, under: settled, underAt: 4, ink: settled, at: 5, near });
  if (!k) list.push({ name: names[1], ink: go, at: 7 });
  return list;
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
  w.show(real, real >= 1 ? [] : pile(w, NAMES(g, isTall(aspect)), t));
  w.dash = 0;
  w.showAll(true);
  // the floors above melt away together with the ceiling: one looks straight into the lit rooms, never on a dark roof. Then the walls go down
  w.setCut(t < 0.5 ? 3.45 : mix(2.96, 1.5, ss(0.62, 0.95, t)), t < 0.5);
}
