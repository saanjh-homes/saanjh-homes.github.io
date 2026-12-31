import type { HomeWorld, Pose } from "./HomeWorld";
import { aboveFor } from "./rig";

const RAD = Math.PI / 180;
/** so many metres further away stands the camera when the loader goes */
const FAR = 11;

/** The chosen floor, open, seen from above. near = how close the camera has come (0 to 1), up = metres above its place */
export function fromAbove(w: HomeWorld, floor: number, near = 1, up = 0): Pose {
  w.standOn(floor);
  w.opened();
  const a = aboveFor(w.aspect);
  const back = FAR * (1 - near);
  const flat = Math.cos(a.pitch * RAD) * back;
  return { ...a, x: a.x - Math.cos(a.yaw * RAD) * flat, y: a.y - Math.sin(a.yaw * RAD) * flat, z: a.z - Math.sin(a.pitch * RAD) * back + up };
}

/**
 * Gets the home of a floor ready: every room is loaded and the view from above is drawn once where nobody sees it. The loader then opens on a picture that runs without a stop.
 * go = false as soon as something else is wanted. tell = how much is done, for the loader. Answers true when it is ready.
 */
export async function prepareFloor(w: HomeWorld, floor: number, go: () => boolean, tell: (part: number) => void) {
  w.standOn(floor);
  const look = window.setInterval(() => go() && tell(0.9 * w.standing), 120);
  await w.settle().finally(() => window.clearInterval(look));
  for (const near of [0, 1]) {
    if (!go()) return false;
    await w.rehearse(() => (go() ? fromAbove(w, floor, near) : null));
  }
  if (!go()) return false;
  tell(1);
  return true;
}
