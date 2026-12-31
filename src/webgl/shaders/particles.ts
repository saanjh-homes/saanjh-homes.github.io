import { CAMERA } from "./common";

/*
 * Rain and snow of the homepage, as fine as on the balcony at the end of the page (world/falling.ts, Jay, 31 December 2026): many small, sharp drops and flakes, most of them near,
 * each at its own distance and hidden behind the tower and the trees where it should be.
 * A drop has no colour of its own. In front of the bright sky it is darker than the sky, in front of the woods it is brighter, and after dark it catches the light of the lamps.
 * So every one looks at the picture behind it.
 */
const LIT = /* glsl */ `
uniform sampler2D uMixed; uniform float uDusk, uFlash;
float light(vec3 c) { return dot(c, vec3(.3, .5, .2)); }
/* the light of the sky, and how much of it is behind this place: 0 = something dark, 1 = the open sky */
vec4 behind(vec2 p) {
  vec3 sky = textureLod(uMixed, vec2(.5, .84), 7.).rgb; float l = light(textureLod(uMixed, clamp(p, .01, .99), 4.5).rgb);
  return vec4(sky * mix(1., .22, uDusk), smoothstep(.34, .72, l / max(light(sky), .004)));
}`;

export const RAIN_VERT = /* glsl */ `
attribute vec4 aSeed; uniform vec4 uView; uniform vec2 uRes; uniform float uTime, uWind, uAmount;
varying vec4 vC; varying vec2 vP; varying float vD; varying vec2 vQ;
${CAMERA}
${LIT}
void main() {
  float d = mix(2.4, 42., aSeed.z), scale = FOC / uView.z * uRes.x / d;   // scale = points of the screen for one metre
  float hgt = d * 1.35 + 6., wid = d * 2.9 + 8., v = 10. + aSeed.w * 3., lean = uWind * (2.6 + aSeed.w);
  float fall = mod(aSeed.y * hgt + uTime * v, hgt);
  vec2 cam = vec2(mod(aSeed.x * wid + lean * uTime, wid) - wid * .5, hgt * .5 - fall + d * LIFT);
  float len = .34 + .3 * aSeed.w + d * .006;
  vec2 dir = normalize(vec2(lean, -v)), tip = cam + dir * len * (uv.y - .5);
  vec2 a = vec2(.5 + tip.x / d * FOC, .5 + (tip.y / d - LIFT) * FOC * ASPECT);
  vec2 clip = (a - uView.xy) / uView.zw * 2. - 1.;
  clip.x += (uv.x - .5) * max(max(1.3, uRes.y * .0017), .0054 * scale) * 2. / uRes.x;
  vec4 b = behind(a); float tone = mix(1.5, mix(.42, 1.5, uDusk), b.a);
  vC = vec4(b.rgb * (tone + uFlash * 2.) + vec3(.07, .066, .062) * uDusk, step(aSeed.w * .97, uAmount) * smoothstep(2.4, 4., d) * mix(.92, .5, smoothstep(5., 42., d)));
  vP = a; vD = d; vQ = uv * 2. - 1.;
  gl_Position = vec4(clip, 0., 1.);
}
`;
export const RAIN_FRAG = /* glsl */ `
uniform sampler2D uMapsA; varying vec4 vC; varying vec2 vP; varying float vD; varying vec2 vQ;
${CAMERA}
void main() {
  if (vC.a < .003) discard;
  float occ = smoothstep(vD * .5, vD * 1.1, metres(texture2D(uMapsA, vP).r));
  gl_FragColor = vec4(vC.rgb, (1. - vQ.x * vQ.x) * (1. - abs(vQ.y)) * vC.a * occ);
  #include <colorspace_fragment>
}
`;

/** Snow: small flakes that sink, swing and drift. Only the few right in front of the eye are large, and those are soft */
export const SNOW_VERT = /* glsl */ `
attribute vec4 aSeed; uniform vec4 uView; uniform vec2 uRes; uniform float uTime, uWind, uAmount;
varying vec4 vC; varying vec2 vP; varying float vD; varying float vSoft;
${CAMERA}
${LIT}
void main() {
  float d = mix(2.6, 58., pow(aSeed.z, 1.15)), scale = FOC / uView.z * uRes.x / d;
  float hgt = d * 1.35 + 5., wid = d * 2.9 + 6., v = .85 + aSeed.w * .4, a40 = fract(aSeed.w * 13.7 + aSeed.x * 3.1) * 40., t = uTime;
  float x = mod(aSeed.x * wid + (uWind * 2.6 + .12) * t + sin(t * .7 + a40) * .5 + sin(t * .31 + a40 * 2.) * .9, wid) - wid * .5;
  float y = hgt * .5 - mod(aSeed.y * hgt + v * t + cos(t * .6 + a40 * 1.3) * .12, hgt) + d * LIFT;
  vec2 a = vec2(.5 + x / d * FOC, .5 + (y / d - LIFT) * FOC * ASPECT);
  float w = fract(aSeed.w * 7.13), r = mix(.013, .036, w * w) + d * .0013, size = 2. * r * scale, near = smoothstep(5.5, 2.6, d);
  gl_PointSize = clamp(size * (1. + near * 1.2), max(1.7, uRes.y * .0021), 40.);
  vec4 b = behind(a); float tone = mix(1.5, mix(step(.22, a40 / 40.) * .85 + .74, 2.1, uDusk), b.a);   // white, and in front of the bright sky some are a little darker than it
  vC = vec4(b.rgb * tone + vec3(.14, .125, .105) * uDusk, step(aSeed.w * .97, uAmount) * mix(1., .34, near) * mix(1., .62, smoothstep(8., 58., d)));
  vP = a; vD = d; vSoft = mix(.45, .05, near);
  gl_Position = vec4((a - uView.xy) / uView.zw * 2. - 1., 0., 1.);
}
`;
export const SNOW_FRAG = /* glsl */ `
uniform sampler2D uMapsA; varying vec4 vC; varying vec2 vP; varying float vD; varying float vSoft;
${CAMERA}
void main() {
  if (vC.a < .003) discard;
  float occ = smoothstep(vD * .5, vD * 1.1, metres(texture2D(uMapsA, vP).r));
  gl_FragColor = vec4(vC.rgb, smoothstep(1., vSoft, length(gl_PointCoord - .5) * 2.) * vC.a * occ);
  #include <colorspace_fragment>
}
`;
