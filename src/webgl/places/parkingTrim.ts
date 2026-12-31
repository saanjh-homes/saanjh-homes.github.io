import * as THREE from "three";
import type { Make } from "./PlaceWorld";

type P = [number, number];
/** a rounded outline in plan metres, half length a, half width b, corner r */
const outline = (a: number, b: number, r: number, steps = 20): P[] =>
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], q) =>
    Array.from({ length: steps + 1 }, (_, i): P => {
      const t = ((q + i / steps) * Math.PI) / 2;
      return [sx * (a - r) + r * Math.cos(t), sy * (b - r) + r * Math.sin(t)];
    }),
  );
const VERT = /* glsl */ `out vec3 vN, vP; void main() { vN = normal; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
/** dark bronze: a little light from above, and one thin shine where it turns to the visitor */
const FRAG = /* glsl */ `precision highp float; in vec3 vN, vP; uniform vec3 uTone; void main() {
  vec3 n = normalize(vN), e = normalize(cameraPosition - vP); float rim = pow(1. - abs(dot(n, e)), 3.);
  outColor = vec4(uTone * (.55 + .75 * max(n.y, 0.) + .45 * max(dot(n, normalize(vec3(-.5, .35, .8))), 0.)) + vec3(.16, .105, .06) * rim * .5, 1.); }`;

/**
 * What the cut-open parking needs to be a model that can be looked at from outside: a clean bronze band round every floor, and a roof over the core and the lifts.
 * From inside none of it is seen. Measures as in v3/3d-models/scripts/parking.py.
 */
export function parkingTrim(make: Make) {
  const group = new THREE.Group();
  const tone = (r: number, g: number, b: number) => make(VERT, FRAG, { uTone: { value: new THREE.Vector3(r, g, b) } }, { side: THREE.DoubleSide });
  const [bronze, roof] = [tone(0.05, 0.034, 0.023), tone(0.03, 0.036, 0.046)];
  /** a band round an outline: outside, on top and below. `inner` = how far it reaches in, 0 = all over */
  const band = (line: P[], low: number, high: number, inner: P[] | null, m: THREE.Material) => {
    const at: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[]) => at.push(...a, ...b, ...c, ...a, ...c, ...d);
    const v = ([x, y]: P, z: number) => [x, z, -y];
    line.forEach((p, i) => {
      const q = line[(i + 1) % line.length];
      quad(v(p, low), v(q, low), v(q, high), v(p, high));
      if (inner) quad(v(p, high), v(q, high), v(inner[(i + 1) % line.length], high), v(inner[i], high));
      else at.push(...v(p, high), ...v(q, high), 0, high, 0);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, m));
  };
  const [A, B, R] = [29, 16.2, 6.6];
  const ring = (out: number) => outline(A + out, B + out, R + out);
  for (const z of [-3.72, -7.42, -11.12]) band(ring(0.36), z - 0.62, z + 0.012, ring(-0.02), bronze);
  band(ring(0.36), -0.66, -0.5, ring(0.02), bronze);
  // over the core and the two car lifts
  band(outline(18.4, 5.4, 2.2), -0.62, -0.34, null, roof);
  return group;
}
