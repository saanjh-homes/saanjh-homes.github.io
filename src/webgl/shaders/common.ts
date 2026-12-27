/** Shared by every layer: the camera of the Blender pictures and the two data maps. Keep the numbers in step with bake_site.py. */
export const CAMERA = /* glsl */ `
const vec3 EYE = vec3(-44., -146., 27.);
const float FOC = 13.859649 / 36.;      // focal length in picture widths (15.8 mm, picture 1.14 times larger)
const float LIFT = .0696272 / FOC;      // camera shift
const float CT = 0.98768834, ST = 0.15643447;   // tilt 9 degrees
const float CY = 0.96814764, SY = -0.25038000;  // turn -14.5 degrees
const float ASPECT = 16. / 9.;
/* picture position (0 to 1, y up) to a direction in the world; one step along it is one metre of depth */
vec3 rayAt(vec2 p) {
  float x = (p.x - .5) / FOC, v = (p.y - .5) / ASPECT / FOC + LIFT;
  float y = CT - v * ST, z = ST + v * CT;
  return vec3(x * CY - y * SY, x * SY + y * CY, z);
}
/* world to picture position, z = depth */
vec3 toPicture(vec3 w) {
  vec3 d = w - EYE;
  float x = d.x * CY + d.y * SY, q = -d.x * SY + d.y * CY;
  float a = q * CT + d.z * ST, b = -q * ST + d.z * CT;
  return vec3(.5 + x / a * FOC, .5 + (b / a - LIFT) * FOC * ASPECT, a);
}
float metres(float g) { return 20. * exp(g * 255. / 254. * 8.0063676); }
`;

export const NOISE = /* glsl */ `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

export const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
`;
