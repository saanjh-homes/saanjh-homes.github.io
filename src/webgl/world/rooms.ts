/** Places of the home in plan metres: x along the lake, y towards the lake (garden = negative), z up. Same numbers as the Blender set. */
export type RoomKey = "great" | "gallery" | "dining" | "master" | "mbath" | "dress" | "west" | "north" | "bed2" | "bed3" | "bed4" | "library" | "cinema" | "well" | "closed" | "terrace";
export const EYE = 1.6;
type Box = [number, number, number, number]; // x0, x1, y0, y1
export const BOXES: Record<RoomKey, Box> = {
  great: [-6.2, 8, 2.6, 10.14], gallery: [-6.2, 8, 1.3, 2.6], dining: [8, 18.54, -2.2, 10.14], master: [-18.54, -6.2, 2.8, 10.14], mbath: [-18.54, -11.4, -1.6, 2.8], dress: [-11.4, -6.2, -1.6, 2.8], west: [-6.2, -4.6, -3.8, 1.3],
  north: [-12.4, 12.2, -5.2, -3.8], bed2: [-18.54, -12.4, -10.14, -4.4], bed3: [-12.4, -6.2, -10.14, -5.2], library: [-6.2, -0.4, -10.14, -5.2], cinema: [-0.4, 6.4, -10.14, -5.2], bed4: [6.4, 12.2, -10.14, -5.2], well: [12.2, 18.54, -10.14, -2.2],
  closed: [-4.6, 4.6, -3.8, 1.3], terrace: [-400, 400, -400, 400],
};
export const HEIGHT: Partial<Record<RoomKey, number>> = { gallery: 2.72, west: 2.72, north: 2.72 };
/** where the picture for the reflections of a room is taken */
export const PROBES: Record<RoomKey, [number, number, number]> = {
  great: [1.4, 6.0, 1.9], gallery: [0.9, 1.95, 1.7], dining: [12.4, 2.6, 1.9], master: [-12.4, 7.2, 1.9], mbath: [-14.4, 0.5, 1.9], dress: [-8.9, 1.9, 1.9], west: [-5.4, -1.2, 1.7], north: [0, -4.5, 1.7], bed2: [-14.8, -6.4, 1.9], bed3: [-8.6, -6.2, 1.9],
  library: [-2.6, -6.6, 1.9], cinema: [1.9, -6.0, 1.7], bed4: [9.4, -6.1, 1.9], well: [14.6, -5.6, 1.8], closed: [0, -1, 1.7], terrace: [6.6, 13.2, 1.7],
};
/** from a room you can only see these others: the rest is not drawn */
const SEES: Record<RoomKey, RoomKey[]> = {
  great: ["gallery", "dining", "west", "dress", "terrace"], gallery: ["great", "dining", "west", "dress", "north", "terrace"], dining: ["great", "gallery", "west", "dress", "terrace"], master: ["dress", "mbath", "gallery", "terrace"],
  mbath: ["master", "dress", "gallery", "terrace"], dress: ["master", "mbath", "gallery", "great", "west", "dining", "terrace"], west: ["gallery", "north", "great", "bed3", "terrace"], north: ["west", "bed2", "bed3", "library", "cinema", "bed4", "well", "gallery", "terrace"],
  bed2: ["north", "well", "terrace"], bed3: ["north", "west", "terrace"], library: ["north", "terrace"], cinema: ["north", "terrace"], bed4: ["north", "terrace"], well: ["north", "bed2", "dining", "terrace"], closed: [],
  terrace: ["great", "dining", "master", "gallery", "mbath", "well", "bed4", "cinema", "library", "bed3", "bed2", "west", "dress"],
};
const inBox = (b: Box, x: number, y: number) => x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3];
const outside = (x: number, y: number) => {
  const dx = Math.abs(x) - 11.4;
  const dy = Math.abs(y) - 3;
  return Math.abs(x) > 18.6 || Math.abs(y) > 10.2 || (dx > 0 && dy > 0 && Math.hypot(dx, dy) > 7.2);
};
export function roomAt(x: number, y: number): RoomKey {
  if (outside(x, y)) return "terrace";
  for (const k of Object.keys(BOXES) as RoomKey[]) if (k !== "terrace" && k !== "closed" && inBox(BOXES[k], x, y)) return k;
  // in the line of the glass, between a room and the terrace
  return outside(x * 1.015, y * 1.015) ? "terrace" : "closed";
}
export const seenFrom = (k: RoomKey) => new Set<RoomKey>([k, ...SEES[k]]);
