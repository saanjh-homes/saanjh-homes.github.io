import type { Weights } from "@/webgl/looks";
import { NEW_LOOK } from "./finish";

/** The five lights that were calculated in Blender: three suns, the open sky and all lamps. Every hour is a mix of them. */
export type WorldLight = {
  sun: [number, number, number][]; // morning, afternoon, evening
  sky: [number, number, number];
  lamps: number;
  /** brightness of the picture, like the exposure of a camera */
  exposure: number;
  /** how much of each view of the lake: morning, afternoon, evening, night */
  view: [number, number, number, number];
  /** how bright rooms and open air look to the eye: sky, lamps, sun */
  gain: { in: [number, number, number]; out: [number, number, number] };
  viewGain: number;
  /** direction of the sun that shows on water, metal and in the rays */
  dir: [number, number, number];
};

type Key = { sun: number; tone: [number, number, number]; sky: [number, number, number]; lamps: number; exposure: number; view: [number, number, number, number]; az: number; el: number; in: [number, number, number]; out: [number, number, number]; vg: number };

const KEYS: Record<"morning" | "afternoon" | "sunset" | "blue" | "night", Key> = {
  morning: { sun: 5.2, tone: [1, 0.8, 0.58], sky: [0.78, 0.86, 1.02], lamps: 0.1, exposure: 1, view: [1, 0, 0, 0], az: 232, el: 15, in: [19, 1.5, 1.9], out: [1.5, 1, 1], vg: 1.5 },
  afternoon: { sun: 6.4, tone: [1, 0.93, 0.82], sky: NEW_LOOK ? [1.14, 1.14, 1.2] : [1.1, 1.15, 1.25], lamps: NEW_LOOK ? 0.09 : 0.05, exposure: 1, view: [0, 1, 0, 0], az: 128, el: 26, in: NEW_LOOK ? [19.5, 1.6, 1.9] : [17, 1.5, 1.9], out: [1.3, 1, .9], vg: 1.25 },
  sunset: { sun: 4.6, tone: [1, 0.56, 0.27], sky: [0.62, 0.5, 0.58], lamps: 0.42, exposure: 1, view: [0, 0, 1, 0], az: 104, el: 6.5, in: [16, 1.9, 1.5], out: [1.5, 1.2, 1.0], vg: 1.08 },
  blue: { sun: 0, tone: [1, 0.56, 0.27], sky: [0.09, 0.13, 0.26], lamps: 0.85, exposure: 1, view: [0, 0, 0.12, 0.88], az: 100, el: 1, in: [17, 1.45, 2], out: [1.8, 1.2, 1], vg: 1.5 },
  night: { sun: 0, tone: [1, 0.56, 0.27], sky: [0.012, 0.018, 0.036], lamps: 1, exposure: 1, view: [0, 0, 0, 1], az: 43, el: 30, in: [17, 1.4, 2], out: [2, 1.2, 1], vg: 1.6 },
};
const NAMES = Object.keys(KEYS) as (keyof typeof KEYS)[];
const RAD = Math.PI / 180;

/** Weather of the visitor: clouds take the sun away and leave a soft grey light. */
export function worldLight(looks: Weights, clouds = 0): WorldLight {
  const out: WorldLight = { sun: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], sky: [0, 0, 0], lamps: 0, exposure: 0, view: [0, 0, 0, 0], gain: { in: [0, 0, 0], out: [0, 0, 0] }, viewGain: 0, dir: [0, 0, 0] };
  let sum = 0;
  for (const n of NAMES) sum += looks[n];
  if (sum < 0.001) return worldLight({ ...looks, afternoon: 1 }, 1);
  NAMES.forEach((n) => {
    const w = looks[n] / sum;
    if (w <= 0) return;
    const k = KEYS[n];
    const i = n === "morning" ? 0 : n === "afternoon" ? 1 : 2;
    for (let c = 0; c < 3; c++) {
      out.sun[i][c] += w * k.sun * k.tone[c] * (1 - clouds);
      const grey = (k.sky[0] + k.sky[1] + k.sky[2]) / 3;
      out.sky[c] += w * (k.sky[c] * (1 - clouds) + grey * 1.15 * clouds);
    }
    out.lamps += w * Math.max(k.lamps, clouds * 0.35);
    out.exposure += w * k.exposure;
    out.viewGain += w * k.vg;
    for (let c = 0; c < 3; c++) {
      out.gain.in[c] += w * k.in[c];
      out.gain.out[c] += w * k.out[c];
    }
    for (let v = 0; v < 4; v++) out.view[v] += w * k.view[v];
    // plan axes: x along the lake, y towards the lake. The browser scene turns y into -z
    out.dir[0] += w * Math.cos(k.el * RAD) * Math.cos(k.az * RAD);
    out.dir[1] += w * Math.sin(k.el * RAD);
    out.dir[2] -= w * Math.cos(k.el * RAD) * Math.sin(k.az * RAD);
  });
  return out;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** glides from one light to another, in place */
export function glideLight(a: WorldLight, b: WorldLight, t: number) {
  let moved = 0;
  const go = (x: number, y: number) => {
    const n = Math.abs(y - x) < 0.0004 ? y : mix(x, y, t);
    moved = Math.max(moved, Math.abs(n - x));
    return n;
  };
  for (let i = 0; i < 3; i++) {
    a.sky[i] = go(a.sky[i], b.sky[i]);
    a.dir[i] = go(a.dir[i], b.dir[i]);
    a.gain.in[i] = go(a.gain.in[i], b.gain.in[i]);
    a.gain.out[i] = go(a.gain.out[i], b.gain.out[i]);
    for (let c = 0; c < 3; c++) a.sun[i][c] = go(a.sun[i][c], b.sun[i][c]);
  }
  a.lamps = go(a.lamps, b.lamps);
  a.exposure = go(a.exposure, b.exposure);
  a.viewGain = go(a.viewGain, b.viewGain);
  for (let v = 0; v < 4; v++) a.view[v] = go(a.view[v], b.view[v]);
  return moved;
}
