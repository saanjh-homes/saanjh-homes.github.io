import type { PlaceSpec, PlaceWorld } from "./PlaceWorld";
import { Way, type Spot } from "./way";

/** The parking under the arrival court. Its shape: v3/3d-models/scripts/parking.py. The numbers here have to stay the same as there */
export const FLOORS = { l1: -3.72, l2: -7.42, l3: -11.12 };
const LEVELS = Object.entries(FLOORS);
const hall = (z: number) => ({ a: [0, 7.5, z + 1.75] as [number, number, number], b: [0, -7.5, z + 1.75] as [number, number, number], split: [0, 2.4] as [number, number], min: [-29, -16.2, z] as [number, number, number], max: [29, 16.2, z + 3.1] as [number, number, number] });
const EYE = 1.62;

export const PARKING: PlaceSpec = {
  id: "parking",
  parts: ["l1", "l2", "l3", "lid"],
  floors: FLOORS,
  probes: Object.fromEntries(LEVELS.map(([k, z]) => [k, hall(z)])),
  cars: true,
  lights: [{ name: "lamps", day: [1, 1, 1] }],
  // cut open it is a lit model on a dark ground. Before 31 December 2026 a picture of the garden stood behind it, which could never move together with the cars
  dark: true,
  outside: (p) => Math.min(1, Math.max(0, (-20 - p.y) / 36)),
  seen: (p, open, small) => {
    if (open > 0.5) return ["l1", "l2", "l3", "lid"];
    // one level fills the view. Riding down shows two, and the open shafts show the next one below
    const k = LEVELS.findIndex(([, z]) => p.z > z + 0.02);
    const i = k < 0 ? LEVELS.length - 1 : k;
    // in a lift one looks up and down its shaft
    const shaft = Math.abs(p.x) > 10 && Math.abs(p.y) < 5;
    const riding = shaft || Math.abs(p.z - LEVELS[i][1] - EYE) > 0.06;
    const list = [LEVELS[i][0]];
    if (i === 0 || (riding && i === 1)) list.push("lid");
    if ((riding || !small) && LEVELS[i + 1]) list.push(LEVELS[i + 1][0]);
    if (riding && LEVELS[i - 1]) list.push(LEVELS[i - 1][0]);
    return list;
  },
};

/** the five cars in the front row of the last level: place in the plan, how far away one stands, and the part of the circle without a column in front (degrees, 0 = from the lane, the first number is where one begins) */
export const SHOW: Record<string, { at: [number, number]; far: number; turn: [number, number, number] }> = {
  hybrid: { at: [-15.4, -13.18], far: 6.2, turn: [-30, -46, 8] },
  coupe: { at: [-4.2, -13.18], far: 6.2, turn: [-31, -44, 44] },
  suv: { at: [4.2, -13.18], far: 7, turn: [30, -44, 44] },
  track: { at: [12.6, -13.18], far: 6.2, turn: [-28, -44, 44] },
  wedge: { at: [21, -13.18], far: 6.2, turn: [29, -44, 44] },
};

/** From the garden into the first level, down with both car lifts, and to the lift that goes home. */
const VIEWS = {
  wide: { at: [-30, -62, 11], look: [0.4, 0, -6], fov: 33, shift: 0.02 },
  // a phone sees the model from its corner
  tall: { at: [-52, -58, 18], look: [0, -3, -6.4], fov: 41, shift: 0 },
  // a phone on its side: the words stand on the left, the model on the right
  long: { at: [-34, -60, 11], look: [-20, 0, -5], fov: 40, shift: 0 },
} satisfies Record<string, ConstructorParameters<typeof Way>[0]>;
export function parkingWay(view: keyof typeof VIEWS = "wide") {
  const [a, b, c] = [FLOORS.l1, FLOORS.l2, FLOORS.l3];
  const lane = 4.7;
  const bend = 3.7;
  const w = new Way(VIEWS[view], EYE);
  w.mark("levels").wait(1.2);
  // in between two empty places
  w.move("open", 0, 0.05, 4.55).move("light", 1, 2.4, 3).fly([-9.2, -7.9], a, 5.2, { look: [-9.2, 6, a + 1.5], fov: 60 });
  w.mark("sand", 2.6).go([[-3, -7.7]], { speed: 3.1, look: [9, -5.4, a + 1.3] });
  w.go([[8, -7.5], [16, -7.3]], { speed: lane });
  w.move("doorR0", 1, 1.5, 0.5).go([[20.6, -6.6], [21.6, -3.4], [20.6, -1.5]], { speed: bend, look: [13.4, -0.4, a + 0.8] });
  w.mark("lift").go([[14.9, -1.52]], { speed: 2.3, look: [12, -1.1, a + 1.25] });
  w.move("doorR0", 0, 1.3, 0.1).wait(0.9, [16.5, -9, a + 1]);
  w.move("platR", b - a, 4.1, 0.1).ride(b, 4.2, [40, -44, b + 0.4]);
  w.mark("moss", 5.2).move("doorR1", 1, 1.3, 0).wait(0.7, [19.5, -4, b + 1.2]);
  w.go([[20.4, -1.4], [21.7, 2], [20.4, 6.4], [16.5, 7.5]], { speed: bend });
  w.move("doorR1", 0, 1.4, -1.5).go([[6, 7.5]], { speed: lane, look: [-6, 13.2, b + 1.1] });
  w.go([[-9, 7.4]], { speed: lane, look: [-17, 11.4, b + 1.05] });
  w.move("doorL1", 1, 1.5, 1.5).go([[-16.5, 7.3], [-20.6, 6.4], [-21.6, 3.4], [-20.6, 1.5]], { speed: bend, look: [-14, 0.2, b + 0.8] });
  w.go([[-14.9, 1.52]], { speed: 2.3, look: [-12, 1.1, b + 1.25] });
  w.move("doorL1", 0, 1.3, 0.1).wait(0.8, [-16.5, 9, b + 1]);
  w.move("platL", c - b, 4.1, 0.1).ride(c, 4.2, [-42, 42, c + 0.4]);
  w.mark("lake", 6).move("doorL2", 1, 1.3, 0).wait(0.7, [-19.5, 3, c + 1.2]);
  w.go([[-20.4, 1.4], [-21.7, -2], [-20.4, -6.2], [-16.5, -7.3]], { speed: bend });
  w.move("doorL2", 0, 1.4, -1.5).go([[-9, -7.2]], { speed: 3.1, look: [-3.6, -12.6, c + 0.75] });
  w.go([[-3.2, -7.9]], { speed: 2.8, look: [1.5, -9.5, c + 1.2] });
  w.move("home", 1, 1.9, 0.5).go([[-0.7, -7.9], [0, -7.2]], { speed: 1.7, look: [0, -2.6, c + 1.32] });
  w.mark("home", 1.1).wait(2.6);
  return w;
}

/** the way for the screen as it is now: a phone may be turned at any time */
export function parkingCourse(world: PlaceWorld) {
  // only the first view differs, all of them take the same time
  const [wide, tall, long] = [parkingWay(), parkingWay("tall"), parkingWay("long")];
  return { wide, course: { time: wide.time, marks: wide.marks, at: (t: number, o: Spot) => (world.aspect < 1.1 ? tall : world.aspect > 1.95 ? long : wide).at(t, o) } };
}

/** doors, platforms and light at this second of the way */
export function parkingMoves(world: PlaceWorld, way: Way, t: number) {
  world.open = way.value("open", t, 1);
  world.light = way.value("light", t, 0.82);
  for (const id of ["platR", "platL"]) world.shift(id, 0, 0, way.value(id, t));
  // the two glass leaves of a car lift run apart in front of the glass
  for (const id of ["doorR0", "doorR1", "doorL1", "doorL2"]) {
    const k = way.value(id, t) * 1.9;
    world.shift(`${id}a`, 0, -k, 0);
    world.shift(`${id}b`, 0, k, 0);
  }
  const h = way.value("home", t) * 1.9;
  world.shift("homea", -h, 0, 0);
  world.shift("homeb", h, 0, 0);
}
