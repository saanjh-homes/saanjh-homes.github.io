import * as THREE from "three";
import type { Car } from "@/data/cars";

/** The paint of the five cars and what is seen through their windows. The shapes come from Blender: v3/website-tools/cars_export.py */
export type Id = Car["id"];
export type Paint = { a: string; b: string; metal: number; rough: number; flake: string; amount: number };
export const PAINT: Record<Id, Paint> = {
  coupe: { a: "#0e7a66", b: "#042824", metal: 0.74, rough: 0.25, flake: "#8cffea", amount: 0.1 },
  hybrid: { a: "#a00603", b: "#420100", metal: 0.1, rough: 0.28, flake: "#ff8a70", amount: 0.03 },
  suv: { a: "#14171c", b: "#040506", metal: 0.85, rough: 0.3, flake: "#8f9aab", amount: 0.3 },
  wedge: { a: "#8dbbda", b: "#4e86ae", metal: 0.42, rough: 0.26, flake: "#dcf1ff", amount: 0.08 },
  track: { a: "#1a5226", b: "#06160a", metal: 0.72, rough: 0.24, flake: "#b4ff8c", amount: 0.1 },
};

/** Behind the glass: the light of the hall through the windows on the other side, two seats, the dashboard and the wheel. uCabin = x of the front seats, lower and upper edge of the side windows, half width. uRear = x of the seats behind, 0 = none */
export const CABIN = /* glsl */ `
  float blob(vec2 p, vec2 c, vec2 r, float e) { return 1. - smoothstep(1. - e, 1. + e, length((p - c) / r)); }
  vec3 cabin(vec3 p, vec3 d) {
    float side = d.z > 0. ? 1. : -1., t = max(0., (side * uCabin.w - p.z) / (abs(d.z) < 1e-3 ? side * 1e-3 : d.z)); vec3 q = p + d * t;
    // the ray leaves through the other side window, or it ends in dark leather
    float out_ = smoothstep(uCabin.y - .02, uCabin.y + .05, q.y) * (1. - smoothstep(uCabin.z - .10, uCabin.z, q.y)) * (1. - smoothstep(.75, 1.05, abs(q.x - uCabin.x)));
    vec3 c = mix(vec3(.0035, .0032, .003), vec3(.036, .042, .052), out_);
    // only dark shapes in front of the light, as in a real parked car
    for (int i = 0; i < 4; i++) {
      float z = (i < 2 ? side : -side) * .38, x = i == 1 || i == 3 ? uRear : uCabin.x, k = (z - p.z) / (abs(d.z) < 1e-3 ? side * 1e-3 : d.z); if (k < 0. || x == 0.) continue;
      vec2 s = (p + d * k).xy; s.x -= x + (s.y - uCabin.y) * .30; float h = s.y - uCabin.y;
      // a sport seat in one piece: wide shoulders, a narrow round top
      float half_ = mix(.115, .06, smoothstep(.02, .17, h)), seat = (1. - smoothstep(half_ - .008, half_ + .008, abs(s.x))) * (1. - smoothstep(.205, .225, h + s.x * s.x * 8.));
      c = mix(c, vec3(.0042, .0037, .0034) * (.7 + 1.3 * smoothstep(-.1, .2, h)), seat);
      if (i == (side > 0. ? 0 : 2)) { float w = abs(length((s - vec2(-.62, -.05)) / vec2(.05, .17)) - 1.); c = mix(c, vec3(.003), 1. - smoothstep(.10, .2, w)); }
    }
    return c;
  }`;

/** where the side windows of a car are, read from the points of its glass */
export function cabinOf(root: THREE.Object3D) {
  const [x, y, z]: number[][] = [[], [], []];
  root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry;
    const mask = g?.getAttribute("_maska");
    if (!mask) return;
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i += 3) if (mask.getY(i) < -0.02 && Math.abs(p.getZ(i) * 3) > 0.45) {
      x.push(p.getX(i) * 3);
      y.push(p.getY(i) * 3);
      z.push(Math.abs(p.getZ(i) * 3));
    }
  });
  const at = (a: number[], k: number, or: number) => (a.length ? a.sort((p, q) => p - q)[Math.floor((a.length - 1) * k)] : or);
  return new THREE.Vector4(at(x, 0.03, -0.6) * 0.62 + at(x, 0.97, 1.2) * 0.38, at(y, 0.06, 0.9), at(y, 0.97, 1.25), at(z, 0.6, 0.65));
}

