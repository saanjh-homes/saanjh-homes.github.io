import { CAMERA, NOISE } from "./common";
import { SHOOTING } from "../shooting";

/** Adds one picture to the light mix. Drawn once for every look that is partly visible. */
export const MIX_FRAG = /* glsl */ `
uniform sampler2D uMap; uniform float uWeight; varying vec2 vUv;
void main() { gl_FragColor = vec4(texture2D(uMap, vUv).rgb * uWeight, uWeight); }
`;

/** Fog between the trees, worked out along the line of sight at a smaller size. */
export const FOG_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMapsA, uMapsB, uTrail; uniform vec4 uView; uniform float uTime, uFog, uFogHeight, uSteps, uWind; varying vec2 vUv;
${CAMERA}
${NOISE}
void main() {
  vec2 p = uView.xy + vUv * uView.zw;
  if (uFog < .002) { gl_FragColor = vec4(0.); return; }
  float far = min(metres(texture2D(uMapsA, p).r), 1100.);
  vec3 r = rayAt(p); float len = length(r), sum = 0., n = uSteps, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  for (float i = 0.; i < 24.; i++) {
    if (i >= n) break;
    float a = (i + j) / n, t = 3. + (far - 3.) * a * a, dt = (far - 3.) * (2. * a) / n * len;
    vec3 w = EYE + r * t;
    if (w.y > 60.) w.z += min((w.y - 60.) * .18, 46.);     // the land falls towards the lake
    float q = max(w.z, 0.) / uFogHeight; if (q > 4.5) continue;
    vec2 u = w.xy * .021 + vec2(uTime * .035, uTime * .011) * (1. + uWind);
    sum += exp(-q * q * .55 - q * .45) * max(0., fbm(u) - .30 - .05 * q) * 4.2 * dt;
  }
  float f = 1. - exp(-sum * uFog * .022);
  gl_FragColor = vec4(f * (1. - .92 * texture2D(uTrail, vUv).r), 0., 0., 1.);
}
`;

/** Where the pointer has cleared the fog. It closes again by itself. */
export const TRAIL_FRAG = /* glsl */ `
uniform sampler2D uPrev; uniform vec2 uPointer; uniform float uOn, uFade, uGain, uRadius, uRatio; varying vec2 vUv;
void main() {
  float c = texture2D(uPrev, vUv).r * uFade;
  vec2 d = (vUv - uPointer) * vec2(uRatio, 1.);
  float q = clamp(length(d) / uRadius, 0., 1.);
  float g = (1. - q * q * (3. - 2. * q)) * uOn;
  gl_FragColor = vec4(max(c, c + (g - c) * uGain), 0., 0., 1.);
}
`;

/** The finished picture: light mix, moving plants, lake, sky, fog, chosen floors. */
export const SCENE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMixed, uMapsA, uMapsB, uFogMap, uMoon, uBolt, uTrail;
uniform vec4 uView; uniform vec2 uRes, uShift; uniform vec3 uMoonAt; // z = half the width of the moon
uniform float uTime, uWind, uDusk, uLights, uCloud, uStars, uMoonOn, uFogTone, uHaze, uFlash, uDim, uPick, uOne, uCalm, uGrain, uStir;
uniform vec4 uStar; uniform vec2 uStarRun; // where the shooting star begins, its way (upright measure), how far it is, how clear the night
uniform vec2 uFloors, uBoltAt; uniform float uBoltOn, uSharp; uniform sampler2D uTower, uNumbers;
varying vec2 vUv;
${CAMERA}
${NOISE}
${SHOOTING}
/* the sharpness level is worked out by hand: inside branches the graphics card cannot do it, which gives dotted edges */
float fine() { return max(0., log2(float(textureSize(uMixed, 0).x) * uView.z / uRes.x)); }
/* the tower comes from a picture of its own, three times finer than the rest: its place in the homepage picture is left, bottom, right, top. Numbers as in website-tools/tower_hd.py */
const vec4 TILE = vec4(.4336, .0390, .6016, .8450);
vec2 onTower(vec2 p) { return (p - TILE.xy) / (TILE.zw - TILE.xy); }
vec3 whole(vec2 p) { return textureLod(uMixed, p, fine()).rgb; }
vec3 look(vec2 p) {
  vec3 c = whole(p);
  if (uSharp > .003) {
    vec2 t = onTower(p), e = min(t, 1. - t); float k = smoothstep(0., .04, e.x) * smoothstep(0., .012, e.y) * uSharp;
    if (k > .003) c = mix(c, textureLod(uTower, t, max(0., log2(float(textureSize(uTower, 0).x) * uView.z / (TILE.z - TILE.x) / uRes.x))).rgb, k);
  }
  return c;
}
vec3 soft(vec2 p, float lod) { return textureLod(uMixed, p, lod).rgb; }
/* the sky right beside the tower moves together with it when the view tilts: otherwise its finest leaves would stay behind as dots. .25 = 148 metres */
float distant(vec2 p) { float g = texture2D(uMapsA, p).r; if (uSharp > .003) { vec2 t = onTower(p); if (min(min(t.x, t.y), min(1. - t.x, 1. - t.y)) > 0. && textureLod(uNumbers, t, 0.).r > .25) g = min(g, .25); } return g; }
/* chosen floors: floor numbers must not be blended with each other, so the choice is made on each of the four data points first */
vec2 chosen(vec2 p) {
  vec2 t = onTower(p); bool own = uSharp > .5 && min(min(t.x, t.y), min(1. - t.x, 1. - t.y)) > .02;
  vec2 sz = vec2(own ? textureSize(uNumbers, 0) : textureSize(uMapsA, 0)), u = (own ? t : p) * sz - .5, f = fract(u); ivec2 i = ivec2(floor(u)), m = ivec2(sz) - 1; vec2 s = vec2(0.);
  for (int k = 0; k < 4; k++) {
    ivec2 o = ivec2(k & 1, k >> 1); ivec2 at = clamp(i + o, ivec2(0), m); float n = floor((own ? texelFetch(uNumbers, at, 0).g : texelFetch(uMapsA, at, 0).g) * 255. / 6. + .5);
    float w = (o.x == 1 ? f.x : 1. - f.x) * (o.y == 1 ? f.y : 1. - f.y), a = step(uFloors.x - .5, n) * step(n, uFloors.y + .5) * step(.5, n);
    s += w * vec2(a, a * step(abs(n - uOne), .5));
  }
  return s;
}
void main() {
  vec2 p = uView.xy + vUv * uView.zw;

  // small change of view: near things shift more than far ones
  vec2 s = p; float g = distant(s);
  if (uShift.x != 0. || uShift.y != 0.) {
    for (int i = 0; i < 3; i++) { s = p + uShift * vec2(1., ASPECT) * FOC / max(metres(g), 34.); g = distant(s); }
  }

  // plants: slow bend with gusts, plus a small flutter in the leaves
  vec3 w = EYE + rayAt(s) * min(metres(g), 4000.);
  float ph = w.x * .11 + w.y * .07, gust = .55 + .45 * sin(uTime * .55 + ph * .35);
  float bend = (sin(ph + uTime * 1.55) * .75 + .45 + sin(w.x * .53 - w.y * .31 + w.z * .4 + uTime * 4.3) * .30) * gust * uWind * uCalm;
  // plants near the pointer answer it: the closest branches move softly and settle again
  float st = texture2D(uTrail, vUv).r * uStir * uCalm; bend += st * (sin(uTime * 5.2 + ph * 5. + w.z * .5) * .95 + sin(uTime * 8.1 + w.x * .9 - w.y * .6) * .45);
  float amp = texture2D(uMapsA, s).b;
  vec2 q = s + vec2(1., -.14) * bend * amp * .0030;
  vec4 mb = texture2D(uMapsB, q); vec4 ma = texture2D(uMapsA, q);
  float sky = step(.998, ma.r);
  // leaves at the edge of the tower are finer than the map of distances: without this the clouds would drift through them
  if (sky > .5 && uSharp > .003) { vec2 t = onTower(q); if (min(min(t.x, t.y), min(1. - t.x, 1. - t.y)) > 0. && textureLod(uNumbers, t, 0.).r > .75) sky = 0.; }

  // clouds drift: two copies of the sky move on and take turns
  vec3 c;
  if (sky > .5 && uCloud > .01) {
    float f1 = fract(uTime * .018), f2 = fract(f1 + .5); vec2 dir = vec2(.020, .002) * (.5 + uWind);
    vec2 a = q - dir * (f1 - .5), b = q - dir * (f2 - .5);
    a = texture2D(uMapsA, a).r > .998 ? a : q; b = texture2D(uMapsA, b).r > .998 ? b : q;
    c = mix(look(q), mix(whole(a), whole(b), abs(2. * f1 - 1.)), uCloud);
  } else c = look(q);

  // the lake: small waves that break the reflections
  float lake = mb.r;
  if (lake > .02) {
    float sc = 1. / max(metres(ma.r) / 1500., .25);
    vec2 u = vec2(q.x * 95., q.y * 400.) * mix(.6, 1., sc);
    float wv = vnoise(u + vec2(uTime * .55, uTime * 1.3)) + vnoise(u * 1.7 - vec2(uTime * .8, -uTime * 1.7)) - 1.;
    vec2 o = vec2(wv * .0012, wv * .0032) * lake * (.45 + uWind) * uCalm;
    vec3 m = look(q + o); float l = dot(m, vec3(.3, .5, .2));
    c = mix(c, m * (1. + wv * .16) + m * smoothstep(.25, 1., l) * smoothstep(.55, 1.1, wv) * .9, lake);
  }

  // rain, snow and storm after dark: the same picture in night light, lamps stay warm
  float lum = dot(c, vec3(.3, .5, .2)), warm = clamp((c.r - c.b * 1.12) * 4., 0., 1.);
  vec3 dark = mix(vec3(lum), c, .55) * vec3(.115, .155, .255) * mix(1., .62, sky);
  c = mix(c, dark + c * warm * mb.b * 1.25 + mb.b * vec3(1., .60, .30) * .16, uDusk);

  // evening: the lamps come on one floor after the other
  float fl = floor(ma.g * 255. / 6. + .5), near = 1. - smoothstep(.62, .66, ma.r);
  float on = fl > .5 ? smoothstep(fl / 40. * .7, fl / 40. * .7 + .30, uLights) : smoothstep(.0, .5, uLights);
  c += mb.b * mb.b * vec3(1., .58, .26) * on * .34;

  // stars and moon
  if (sky > .5) {
    vec3 r = normalize(rayAt(q)); float el = r.z;
    if (uStars > .01) {
      vec2 sp = vec2(atan(r.x, r.y), asin(el)) * 74.; vec2 id = floor(sp), f = fract(sp) - .5;
      float h = hash(id), m = pow(hash(id + 7.3), 9.); vec2 o = vec2(hash(id + 1.7), hash(id + 3.1)) - .5;
      float px = uView.z / (FOC * uRes.x) * 74. * 1.1, tw = 1. + .35 * sin(uTime * (1.2 + h * 2.2) + h * 40.) * uCalm;
      float st = smoothstep(px, px * .15, length(f - o * .8)) * step(.42, h) * (.10 + 1.6 * m) * tw * smoothstep(.10, .42, el);
      float away = smoothstep(.035, .20, distance(q * vec2(1., 1. / ASPECT), uMoonAt.xy * vec2(1., 1. / ASPECT)));
      c += st * uStars * mix(1., away, uMoonOn) * (h > .82 ? vec3(1., .86, .72) : vec3(.86, .93, 1.));
    }
    if (uStarRun.x >= 0.) {
      vec2 d = (q - uStar.xy) * vec2(1., 1. / ASPECT); float l = length(uStar.zw), pt = uRes.x / uView.z * min(1., 1500. / uRes.x + .25); vec2 n = uStar.zw / l; float a = dot(d, n);
      c += shooting(a / l, dot(d, vec2(-n.y, n.x)) * pt, (a - uStarRun.x * l) * pt, uStarRun.x) * uStarRun.y;
    }
    // the full moon. The light round it falls off without an edge, and thin clouds pass through it
    if (uMoonOn > .01) {
      vec2 d = (q - uMoonAt.xy) * vec2(1., 1. / ASPECT) / uMoonAt.z; float r2 = length(d), o = max(r2 - 1., 0.);
      float px = uView.z / (uRes.x * uMoonAt.z), disc = smoothstep(1. + px * .5, 1. - px, r2);
      float wisp = o < 16. ? smoothstep(.40, .78, fbm(vec2(d.x * .20 + d.y * .07 + uTime * .010, d.y * .62 - d.x * .10) + 3.7)) * exp(-o / 4.6) : 0.;
      vec3 air = vec3(1., .91, .76) * .20 / (1. + o * 3.6 + o * o * 3.) + vec3(.74, .85, 1.) * .040 / (1. + o * o * .085) + vec3(1., .82, .62) * .010 * exp(-(o - 2.1) * (o - 2.1) * 1.5);
      air = air * smoothstep(30., 6., o) * (1. - .22 * wisp) + vec3(.86, .93, 1.) * .042 * wisp;
      vec3 t = textureLod(uMoon, d * .5 + .5, max(0., log2(float(textureSize(uMoon, 0).x) * .5 * px))).rgb;
      c = mix(c + air * uMoonOn, pow(t, vec3(.82)) * vec3(1.16, 1.13, 1.06) * (1. - .08 * wisp) + c * .35, disc * uMoonOn);
    }
  }

  // lightning: the bolt stands over the lake, its light reaches the clouds, the tower and the garden
  if (uFlash > .002) {
    vec2 b = (q - uBoltAt) / vec2(.263, .632); float inb = step(0., b.x) * step(b.x, 1.) * step(0., b.y) * step(b.y, 1.);
    vec4 bo = texture2D(uBolt, b) * inb * step(.55, ma.r);
    float d = distance(q * vec2(1., .6), (uBoltAt + vec2(.132, .482)) * vec2(1., .6));
    c *= 1. + uFlash * mix(.55 + .9 * near, 1.6 * exp(-d * 3.2), sky); c += vec3(.62, .72, 1.) * uFlash * (exp(-d * 5.) * .16 * sky + near * .012);
    c += (bo.r * vec3(1.) * 1.7 + bo.g * vec3(.50, .62, 1.) * .8) * uBoltOn;
  }

  // haze that hides the distance and the top of the tower
  if (uHaze > .002) {
    float d = sky > .5 ? 60000. : metres(ma.r), far = 1. - exp(-max(d - 60., 0.) / 420.);
    float top = near * smoothstep(38., 150., mb.g * 160.) * .72; vec3 hc = soft(vec2(.5, .82), 8.) * 1.04;
    c = mix(c, hc, clamp(max(far * .95, top), 0., 1.) * uHaze);
  }
  vec2 ft = .8 / vec2(textureSize(uFogMap, 0));
  float fog = (texture2D(uFogMap, vUv).r * 2. + texture2D(uFogMap, vUv + ft).r + texture2D(uFogMap, vUv - ft).r + texture2D(uFogMap, vUv + ft * vec2(1., -1.)).r + texture2D(uFogMap, vUv - ft * vec2(1., -1.)).r) / 6.;
  if (fog > .002) {
    vec3 glow = soft(q, 5.) * .55 + soft(q, 6.6) * .35;
    vec3 tone = mix(vec3(.048, .064, .088) + glow * 1.35, soft(vec2(.5, .8), 7.) * .95 + glow * .10, uFogTone);
    c = mix(c, tone, min(fog, .92));
  }

  // choosing a floor: the rest steps back, the chosen floors light up
  if (uDim > .002) {
    vec2 ch = chosen(q); float a = ch.x * uPick, one = ch.y * uPick;
    // the light under the terraces is a very thin line in its map and would look like a row of beads: a soft mean of the points round it is a clean line
    float glow = 0.; vec2 px = 1. / vec2(textureSize(uMapsB, 0));
    if (a > .003) for (int y = -1; y <= 1; y++) for (int x = -2; x <= 2; x++) glow += textureLod(uMapsB, q + vec2(x, y) * px, 0.).b * (3. - abs(float(x))) * (2. - abs(float(y))) / 36.;
    vec3 lit = c * (.78 + .72 * one) + glow * vec3(1., .66, .36) * (.02 + 1.15 * one);
    c = mix(c, mix(mix(vec3(lum), c, .8) * vec3(.21, .24, .30), lit, a), uDim);
  }
  c += (hash(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * uGrain * (.25 + c);
  gl_FragColor = vec4(max(c, 0.), 1.);
  #include <colorspace_fragment>
}
`;
