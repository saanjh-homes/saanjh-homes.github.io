import { CAMERA } from "./common";

/** Rain: every drop is a thin streak at its own distance, hidden behind the tower and the trees where it should be. */
export const RAIN_VERT = /* glsl */ `
attribute vec4 aSeed; uniform vec4 uView; uniform vec2 uRes; uniform float uTime, uWind, uAmount;
varying float vA; varying vec2 vP; varying float vD; varying float vSide; varying float vLong;
${CAMERA}
void main() {
  float d = mix(5., 190., pow(aSeed.z, 1.7));
  float hgt = d * 1.35 + 10., wid = d * 2.9 + 12., v = 21. + aSeed.w * 6.;
  float lean = uWind * 6.5;
  float fall = mod(aSeed.y * hgt + uTime * v, hgt);
  vec2 cam = vec2(mod((aSeed.x) * wid + lean * uTime, wid) - wid * .5, hgt * .5 - fall + d * LIFT);
  float len = .42 + d * .012;
  vec2 dir = normalize(vec2(lean, -v));
  vec2 tip = cam + dir * len * (uv.y - .5);
  vec2 a = vec2(.5 + tip.x / d * FOC, .5 + (tip.y / d - LIFT) * FOC * ASPECT);
  vec2 clip = (a - uView.xy) / uView.zw * 2. - 1.;
  float px = clamp(13. / d, 1.25, 2.4) ; clip.x += (uv.x - .5) * px * 2. / uRes.x;
  vA = step(aSeed.w * .999, uAmount) * mix(.36, .30, smoothstep(5., 190., d)) * smoothstep(4., 12., d) * (.5 + aSeed.w * .6);
  vP = a; vD = d; vSide = uv.x; vLong = uv.y;
  gl_Position = vec4(clip, 0., 1.);
}
`;
export const RAIN_FRAG = /* glsl */ `
uniform sampler2D uMapsA; uniform vec3 uTint; varying float vA; varying vec2 vP; varying float vD; varying float vSide; varying float vLong;
${CAMERA}
void main() {
  if (vA < .003) discard;
  float occ = smoothstep(vD * .5, vD * 1.1, metres(texture2D(uMapsA, vP).r));
  gl_FragColor = vec4(uTint, vA * occ * (1. - abs(vSide * 2. - 1.) * .7) * smoothstep(0., .45, vLong) * smoothstep(1., .7, vLong));
  #include <colorspace_fragment>
}
`;

/** Snow: soft flakes that sink, swing and drift. */
export const SNOW_VERT = /* glsl */ `
attribute vec4 aSeed; uniform vec4 uView; uniform vec2 uRes; uniform float uTime, uWind, uAmount;
varying float vA; varying vec2 vP; varying float vD;
${CAMERA}
void main() {
  float d = mix(3.2, 150., pow(aSeed.z, 1.45));
  float hgt = d * 1.35 + 5., wid = d * 2.9 + 6., v = 1.0 + aSeed.w * .7;
  float t = uTime, sw = sin(t * (.5 + aSeed.w * .6) + aSeed.x * 40.) * .32 + sin(t * 1.3 + aSeed.y * 60.) * .10;
  float x = mod(aSeed.x * wid + (uWind * 3.2 + .15) * t + sw, wid) - wid * .5;
  float y = hgt * .5 - mod(aSeed.y * hgt + v * t, hgt) + d * LIFT;
  vec2 a = vec2(.5 + x / d * FOC, .5 + (y / d - LIFT) * FOC * ASPECT);
  float size = .055 * (.6 + aSeed.w * .8) / d * FOC / uView.z * uRes.x;
  float blur = smoothstep(9., 3.2, d);
  gl_PointSize = clamp(size * (1. + blur * 1.8), 1.6, 64.);
  vA = step(fract(aSeed.w * 7.13) * .999, uAmount) * mix(.92, .34, blur) * clamp(size / 1.6, .35, 1.);
  vP = a; vD = d; gl_Position = vec4((a - uView.xy) / uView.zw * 2. - 1., 0., 1.);
}
`;
export const SNOW_FRAG = /* glsl */ `
uniform sampler2D uMapsA; uniform vec3 uTint; varying float vA; varying vec2 vP; varying float vD;
${CAMERA}
void main() {
  if (vA < .003) discard;
  float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .25, r);
  float occ = smoothstep(vD * .5, vD * 1.1, metres(texture2D(uMapsA, vP).r));
  gl_FragColor = vec4(uTint, vA * a * occ);
  #include <colorspace_fragment>
}
`;
