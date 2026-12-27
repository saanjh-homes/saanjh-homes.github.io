import type { HomeWorld, Pose } from "./HomeWorld";
import { HOME_SHOT, floorBase, groupShot } from "./pictures";
import { ABOVE } from "./rig";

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

const beside = (g: number) => [g + 1, g - 1].filter((n) => n > 0 && n < 9);
/** gets the pictures for the way to a floor */
export function prepareFloor(w: HomeWorld, floor: number) {
  const g = groupNo(floor);
  const load = Promise.all([w.picture("home", HOME_SHOT).load, w.picture(`g${g}`, groupShot(g)).load]);
  // the floors just below and above come after that: they make the tower whole on the way
  void load.then(() => beside(g).forEach((n) => void w.picture(`g${n}`, groupShot(n)).load));
  return load;
}

/**
 * The flight to a floor. t from 0 (the homepage picture) to 1 (the floor stands open, seen from above).
 * First past the garden to the terraces of these five floors, there the chosen floor turns into the real 3D home,
 * then the camera rises and the ceiling lifts off. `pass` lets the camera come up or down the last metres after a change to other terraces.
 */
export function floorFlight(w: HomeWorld, floor: number, t: number, cut: Cut, aspect: number, out: Pose, above: Pose = ABOVE, pass = { dz: 0 }) {
  const base = floorBase(floor);
  const g = groupNo(floor);
  const near = groupShot(g);
  w.standOn(floor);
  const A = { x: -44, y: -146, z: 27 - base, yaw: 75.5, pitch: 9 };
  const B = { x: near.at[0], y: near.at[1], z: near.at[2] - base + pass.dz, yaw: near.yaw, pitch: near.kind === "flat" ? near.pitch : 0 };
  const a = ss(0, 0.56, t);
  const b = ss(0.54, 1, t);
  const go = (k: "x" | "y" | "z" | "yaw" | "pitch") => mix(mix(A[k], B[k], k === "z" ? ss(0, 0.5, t) : k === "yaw" || k === "pitch" ? ss(0.06, 0.56, t) : a), above[k], b);
  out.x = go("x");
  out.y = go("y");
  out.z = go("z") + Math.sin(Math.PI * b) * 1.5;
  out.yaw = go("yaw");
  out.pitch = go("pitch");
  out.fov = above.fov;
  const f0 = frameOf(cut);
  // the picture of the five floors fills the screen exactly when the camera reaches its place
  const f1 = centred((2 * Math.atan(Math.min(18 / 40 / (4 / 3), 18 / 40 / aspect) * 0.94)) / RAD, aspect);
  const f2 = centred(aspect < 1.25 ? Math.min(82, (2 * Math.atan(Math.tan((above.fov * RAD) / 2) * Math.min(1.45, 1.25 / aspect) ** 0.62)) / RAD) : above.fov, aspect);
  const e = ss(0.03, 0.55, t);
  out.frame = f0.map((v, i) => mix(mix(v, f1[i], e), f2[i], b)) as Pose["frame"];
  const real = ss(0.53, 0.68, t);
  const ink = ss(0.2, 0.37, t);
  if (real >= 1) w.show("home3d");
  else w.show("home", real > 0 ? "home3d" : null, real, [...beside(g), g].map((n) => `g${n}`), ink);
  // a breath of blur in the fastest part, not more
  w.dash = Math.sin(Math.PI * Math.min(1, t / 0.56)) ** 2 * 0.42;
  w.showAll(true);
  // the ceiling comes off when the home is on screen
  w.setCut(mix(3.45, 1.5, ss(0.76, 0.97, t)), t < 0.78);
}
