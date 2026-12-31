import { file } from "@/lib/file";
/** The camera of the homepage picture, for labels and for pointing at floors. Same numbers as shaders/common.ts */
const EYE = [-44, -146, 27] as const;
const FOC = 13.859649 / 36;
const LIFT = 0.0696272 / FOC;
const [CT, ST, CY, SY] = [0.98768834, 0.15643447, 0.96814764, -0.25038];
const ASPECT = 16 / 9;

/** World position in metres to a place in the picture, 0 to 1, y up. */
export function toPicture(x: number, y: number, z: number): [number, number] {
  const [dx, dy, dz] = [x - EYE[0], y - EYE[1], z - EYE[2]];
  const rx = dx * CY + dy * SY;
  const q = -dx * SY + dy * CY;
  const a = q * CT + dz * ST;
  const b = -q * ST + dz * CT;
  return [0.5 + (rx / a) * FOC, 0.5 + (b / a - LIFT) * FOC * ASPECT];
}

/** Which part of the homepage picture a screen shows: like object-fit cover, a little closer so that the view can move. a = width / height */
export function homeCut(a: number, zoom = 1) {
  const z = 1.035 * zoom;
  const w = Math.min(1, a / ASPECT) / z;
  const h = Math.min(1, ASPECT / a) / z;
  const cx = a < 1 ? 0.5158 : a < ASPECT ? 0.5 + (ASPECT - a) * 0.012 : 0.5;
  const clamp = (c: number, s: number) => Math.min(1 - s / 2, Math.max(s / 2, c));
  return { x: clamp(cx, w) - w / 2, y: clamp(0.47, h) - h / 2, w, h };
}

const FLOOR = 3.45;
/** Right-hand edge of a floor as the camera sees it. */
export const floorEdge = (floor: number) => {
  const r = floor > 35 ? 24.5 - (floor - 35) * 1.3 : 24.5;
  return toPicture(CY * r, SY * r, 8.4 + (floor - 1) * FLOOR + 1.6);
};

/** Which floor lies under a point of the picture. Reads the floor numbers of the data map once, only the part around the tower. */
export async function floorReader() {
  const img = new Image();
  img.src = file("/scene/maps_a.webp");
  await img.decode();
  const [w, h] = [img.naturalWidth, img.naturalHeight];
  const [x0, x1] = [Math.floor(w * 0.38), Math.ceil(w * 0.66)];
  const c = document.createElement("canvas");
  c.width = x1 - x0;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return () => 0;
  g.drawImage(img, -x0, 0);
  const d = g.getImageData(0, 0, c.width, h).data;
  return (px: number, py: number) => {
    const x = Math.round(px * w) - x0;
    const y = Math.round((1 - py) * h);
    if (x < 0 || x >= c.width || y < 0 || y >= h) return 0;
    return Math.round(d[(y * c.width + x) * 4 + 1] / 6);
  };
}
