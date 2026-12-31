import type { PlaceSpec, PlaceWorld } from "./PlaceWorld";
import { Way } from "./way";

/** The gym on the garden side of the ground floor. Its shape: v3/3d-models/scripts/gym.py, machines and lockers in gym_machines.py */
const EYE = 1.56;

export const GYM: PlaceSpec = {
  id: "gym",
  parts: ["room", "gear"],
  floors: {},
  probes: Object.fromEntries(["room", "gear"].map((k) => [k, { a: [0.4, 0.3, 1.5], min: [-9, -4.6, 0], max: [9, 4.6, 3.4] }])),
  // by day the sun comes in flat over the garden. In the evening only a last blue light is left, and the lamps
  lights: [
    { name: "sky", day: [1, 1, 1], evening: [0.13, 0.15, 0.24] },
    { name: "sun", day: [2.5, 2.3, 2.05], evening: [0, 0, 0] },
    { name: "lamps", day: [0.85, 0.85, 0.85], evening: [1.15, 1.1, 1.02] },
  ],
  view: { gain: 1 },
  wall: { y: -4.565, from: -9, to: 2.1, glass: 4.6 },
  exposure: 1.27,
  bloom: 0.14,
  seen: () => ["room", "gear"],
};

/** Along the machines at the glass to the lockers, back past the mirrors, over the oak to the evening. */
export function gymWay() {
  const w = new Way({ at: [7.5, -2.75, EYE], look: [-4.2, 1.1, 1.05], fov: 54, shift: 0 }, EYE);
  w.mark("hall").wait(1);
  w.go([[5.4, -1.5], [3.4, -0.2]], { speed: 1.7, look: [-5, 2.2, 1.1] });
  w.mark("run", 1.4).go([[1.2, 0.55], [-1.6, 0.6]], { speed: 1.7, look: [-5.6, 3.6, 1.05] });
  w.go([[-3.6, 0.6]], { speed: 1.6, look: [-7.4, 3.4, 1.05] });
  w.mark("lockers", 2.4).go([[-4.9, 0.45], [-5.5, 0.25]], { speed: 1.4, look: [-8.9, -0.95, 1.12] });
  w.go([[-5.9, 0.1]], { speed: 0.9, look: [-8.9, -0.6, 1.15] });
  w.wait(1.6);
  w.mark("strength", 2.4).go([[-5.4, 0.35], [-4.6, 0.3]], { speed: 1.3, look: [-6.2, -4.4, 1.05] });
  w.go([[-3.8, -0.1]], { speed: 1.5, look: [-3.4, -4.4, 1.2] });
  w.go([[-1.9, -0.9], [0.6, -1.1]], { speed: 1.6, look: [1.2, -4.4, 1.2] });
  w.mark("balance", 3).move("mood", 1, 8.5, 0.4).go([[2.4, -0.7], [4.2, -0.2]], { speed: 1.5, look: [8.9, 0.3, 1.5] });
  w.go([[5.9, 0.15]], { speed: 1.3, look: [8.9, 0.42, 1.45] });
  w.mark("garden", 2.6).go([[5.7, 0.55]], { speed: 0.5, look: [3.4, 14, 1.75] });
  w.wait(2.2);
  return w;
}

export function gymMoves(world: PlaceWorld, way: Way, t: number) {
  world.mood = way.value("mood", t);
}
