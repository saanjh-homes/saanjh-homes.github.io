import { SHOOTING } from "../shooting";

/** Pale chairs by a window and stone in the low sun get more light than white can show, and would glow like lamps: above `a` the light grows ever more slowly, up to a + b. */
const CALM_PARS = /* glsl */ `
vec3 calm(vec3 c, float a, float b) { float l = dot(c, vec3(.3, .55, .15)), x = max(l - a, 0.); return x > 0. ? c * (a + b * (1. - exp(-x / b))) / l : c; }
`;
/** The light of a surface: a mix of the lights calculated in Blender, read from the light sheets of its part of the home. */
const LIGHT_PARS = /* glsl */ `${CALM_PARS}
uniform sampler2D tSky, tLamp, tSunA, tSunB;
uniform vec3 uSky, uLamp, uSunA, uSunB; uniform vec4 uRange; uniform vec3 uGain;   // gain: sky, lamps, sun
vec3 sheet(sampler2D t, vec2 u) { vec3 c = texture(t, u).rgb; return c * c * c; }
/* the pools throw turquoise light on ceilings and frames: a touch of it is real, more looks like a mistake */
vec3 pure(vec3 c) { vec2 m = c.r * vec2(1.05, 1.1); return vec3(c.r + max(c.g - m.x, 0.) * .3, mix(min(c.gb, m), c.gb, .22)); }
vec3 bakedLight(vec2 u) {
  return pure(sheet(tSky, u)) * uSky * uRange.x * uGain.x + pure(sheet(tLamp, u)) * uLamp * uRange.y * uGain.y + calm((pure(sheet(tSunA, u)) * uSunA * uRange.z + pure(sheet(tSunB, u)) * uSunB * uRange.w) * uGain.z, 1., .8);
}
`;

/** Reflections: a picture of the room, taken in its middle, corrected for the walls of the room. */
const ENV_PARS = /* glsl */ `
uniform samplerCube tEnv;
uniform vec3 uBoxMin, uBoxMax, uProbe;
uniform float uEnvOn, uEnvMax, uEnvMin;
vec3 roomReflection(vec3 p, vec3 r, float rough) {
  vec3 q = clamp(p, uBoxMin + .02, uBoxMax - .02);
  vec3 a = (uBoxMax - q) / r, b = (uBoxMin - q) / r, m = max(a, b);
  float t = min(min(m.x, m.y), m.z);
  vec3 d = q + r * t - uProbe;
  // a room with a wall mirror has a picture twice as fine: everything else reads it one step softer, so it looks as before
  float lod = clamp(rough * 1.25, 0., 1.) * uEnvMax + uEnvMin * (rough < .03 ? .5 : 1.);
  return textureLod(tEnv, d, lod).rgb * uEnvOn;
}
vec2 dfg(float rough, float nv) {   // Karis
  vec4 r = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
  float a004 = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  return vec2(-1.04, 1.04) * a004 + r.zw;
}
`;

/** furniture: the light was calculated at every point of the shape */
const DOTS_PARS = /* glsl */ `${CALM_PARS}
in vec4 _la, _lb; uniform vec3 uSky, uLamp, uSun0, uSun1, uSun2, uGain;
vec3 pure(vec3 c) { vec2 m = c.r * vec2(1.05, 1.1); return vec3(c.r + max(c.g - m.x, 0.) * .3, mix(min(c.gb, m), c.gb, .22)); }
vec3 dotLight(vec4 col) { vec4 a = _la * _la * _la, b = _lb * _lb * _lb; float e = col.a * col.a * col.a; return calm(calm(pure(a.rgb) * uSky * uGain.x, .62, .5) + pure(b.rgb) * 4. * uLamp * uGain.y + (a.a * uSun0 + b.a * uSun1 + e * uSun2) * 1.1 * uGain.z, .95, .6); }
`;

export const MAIN_VERT = /* glsl */ `
in vec4 color; in vec4 _look;
#ifdef DOTS
out vec3 vLight;
${DOTS_PARS}
#else
in vec2 uv1;
#endif
out vec2 vUv, vLm; out vec3 vP, vN; out vec3 vTint; flat out int vLayer; out vec2 vMR;
void main() {
#ifdef DOTS
  vLight = dotLight(color); vLm = vec2(0.);
#else
  vLm = uv1;
#endif
  vUv = uv * 10.; vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vTint = color.rgb * color.rgb * 2.;
  vLayer = int(_look.x * 255. + .5); vMR = _look.yz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const MAIN_FRAG = /* glsl */ `
precision highp float; precision highp sampler2DArray;
in vec2 vUv, vLm; in vec3 vP, vN; in vec3 vTint; flat in int vLayer; in vec2 vMR;
#ifdef DOTS
in vec3 vLight;
#endif
uniform sampler2DArray tAlb, tNor;
uniform float uCut, uFade, uMirrorOn, uRelief, uWet, uFine, uBias; uniform sampler2D tMirror; uniform vec2 uRes; uniform vec3 uCap;
${LIGHT_PARS}
${ENV_PARS}
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
/* plaster made by hand: long strokes of the trowel over a fine, calm ground */
float trowel(vec2 p) { vec2 q = mat2(.94, .34, -.34, .94) * p; return soft(q * vec2(1.1, 3.4)) * .56 + soft(mat2(.77, -.64, .64, .77) * p * vec2(3.1, 8.3) + 5.) * .29 + soft(p * 21.) * .15; }
float hash3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float soft3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  if (vP.y > uCut) discard;
  if (uFade < 1. && hash12(gl_FragCoord.xy) > uFade) discard;
  // looking into a wall that was cut open
  if (!gl_FrontFacing && uCut < 50.) { gl_FragColor = vec4(uCap, 1.); return; }
  vec4 tex = texture(tAlb, vec3(vUv, float(vLayer)), uBias);
  vec3 alb = tex.rgb * vTint;
  float metal = vMR.x, rough = vMR.y > .001 ? vMR.y : tex.a;
  // rain makes stone and wood outside darker and shining
  float wet = uWet * smoothstep(.6, .95, vN.y); alb *= 1. - .38 * wet; rough = mix(rough, .16 + .22 * tex.a, wet * .85);
  vec3 n = normalize(gl_FrontFacing ? vN : -vN), v = normalize(cameraPosition - vP);
  // relief of cloth, wood and stone, without stored tangents
  vec2 nt = (texture(tNor, vec3(vUv, float(vLayer)), uBias).rg - .5019608) * 2. * uRelief * (1. - .6 * wet);
  vec3 dpx = dFdx(vP), dpy = dFdy(vP); vec2 dux = dFdx(vUv), duy = dFdy(vUv);
  vec3 e1 = cross(dpy, n), e2 = cross(n, dpx); vec3 T = e1 * dux.x + e2 * duy.x, B = e1 * dux.y + e2 * duy.y;
  float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-14)); vec3 m = normalize(n + (T * nt.x + B * nt.y) * inv);
#ifdef DOTS
  vec3 light = max(vLight, vec3(0.));
#else
  vec3 light = bakedLight(vLm);
#endif
  if (uFine > .5) {
    vec3 an = abs(n); vec2 at = an.y > .7 ? vP.xz : an.x > an.z ? vP.zy : vP.xy;
    if (metal > .5) {   // metal has no brush strokes, and a mirror no grain
      if (rough < .17) m = n;
    } else if (vLayer == 0 || vLayer == 13) {
      // seen from far away the strokes melt into an even wall
      float far = smoothstep(9., 2.5, length(cameraPosition - vP)), lid = an.y > .7 ? .35 : 1., h = trowel(at), e = .012;
      vec2 g = far > .01 && lid > .5 ? vec2(trowel(at + vec2(e, 0.)), trowel(at + vec2(0., e))) - h : vec2(0.);
      vec3 U = an.y > .7 || an.x <= an.z ? vec3(1., 0., 0.) : vec3(0., 0., 1.), V = an.y > .7 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
      m = normalize(m - (U * g.x + V * g.y) * (.75 * lid * far)); alb *= 1. + (h - .5) * .075 * lid; rough = clamp(rough - (h - .5) * .22 * step(.5, lid), .3, 1.);
    } else if (vLayer != 1 && vLayer != 2 && (vLayer < 11 || vLayer > 13)) rough *= 1. + (soft(at * 1.7) * .65 + soft(at * 6.3) * .35 - .5) * (n.y < -.7 ? .1 : .42) * mix(.4, 1., smoothstep(.03, .16, dot(alb, vec3(.3, .55, .15))));   // no floor is polished evenly. On dark wood a little is enough
    // thin bars far away: a rounder shine instead of glitter
    vec3 dn = dFdx(vN), dm = dFdy(vN); float al = rough * rough; rough = sqrt(sqrt(al * al + min((dot(dn, dn) + dot(dm, dm)) * .6, .3)));
  }
  // the relief also changes how much light a thread or a joint gets
  vec3 key = normalize(vec3(.35, .8, .45) + n * .6);
  light *= clamp(1. + 1.5 * (dot(m, key) - dot(n, key)), .35, 1.7);
  if (uFine > .5) {
#ifdef DOTS
    // furniture turns away from the window: the side to the room is a little darker, as in a photo
    float ea = dot(textureLod(tEnv, m, uEnvMax + uEnvMin - .6).rgb, vec3(.3, .55, .15)), eb = dot(textureLod(tEnv, -m, uEnvMax + uEnvMin - .6).rgb, vec3(.3, .55, .15));
    light *= mix(1., clamp(2. * ea / (ea + eb + 1e-4), .35, 1.6), .5);
#endif
    if ((vLayer == 1 || vLayer == 2) && metal < .5) {
      // cloth: loops of yarn from close by, and the nap that lies a little different everywhere
      float px = length(fwidth(vP)), loops = vLayer == 1 ? 95. : 210., near = smoothstep(.55, .12, px * loops);
      float nap = soft3(vP * vec3(8., 5., 8.)) * .6 + soft3(vP * 23.) * .4 - .5;
      float yarn = near > .01 ? soft3(vP * loops) * .6 + soft3(vP * loops * 2.1 + 7.) * .4 - .5 : 0.;
      nap *= vLayer == 1 ? .3 : 1.; alb *= 1. + nap * .24 + yarn * .55 * near; light *= 1. + yarn * .8 * near + nap * .16;
    }
  }
  float nv = clamp(dot(m, v), .02, 1.);
  vec3 f0 = mix(vec3(.042), alb, metal); vec2 ab = dfg(rough, nv);
  vec3 r = reflect(-v, normalize(mix(n, m, .55)));
  vec3 env = roomReflection(vP, r, rough);
  // the oiled wood of the ceiling outside is not a mirror for the pool
  if (vLayer == 7) { float g = dot(env, vec3(.3, .55, .15)); env = mix(vec3(g), env, .25) * .5; }
  // dark metal frames next to a pool showed only its colour
  env = mix(env, pure(env), metal);
  float lum = dot(light, vec3(.3, .55, .15)), el = dot(textureLod(tEnv, vec3(0., 1., 0.), uEnvMax + uEnvMin).rgb, vec3(.3, .55, .15));
  float so = clamp((lum + .15 * el) / (el * .55 + 1e-4), .12, 1.);
  // metal keeps no light of its own, so the line above takes it for a dark corner. A bronze mirror shows its room in full
  so = max(so, step(.5, metal) * smoothstep(.17, .08, rough));
  // polished floor: a real mirror image, softer the further away the thing stands from the floor. A matt floor loses it little by little, else it looks wet in places
  float shine = smoothstep(.55, .41, rough);
  if (uMirrorOn > .5 && n.y > .98 && vP.y < .03 && shine > 0.) {
    vec2 s = gl_FragCoord.xy / uRes + nt * .004; float lod = 1.2 + rough * 6.5;
    vec4 mi = textureLod(tMirror, vec2(s.x, s.y), lod) * .5 + textureLod(tMirror, s + vec2(0., .006), lod + 1.) * .5;
    env = mix(env, mi.rgb, .9 * shine * clamp(mi.a * 8., 0., 1.)); so = mix(so, max(so, .85), shine);
  }
  vec3 col = alb * (1. - metal) * light + env * (f0 * ab.x + ab.y) * so;
  // fine hairs of velvet, boucle and wool catch the light at the edge
  if (vLayer == 1 || vLayer == 2 || vLayer == 11) col += sqrt(alb) * light * pow(1. - nv, 3.) * .2 * uFine;
  gl_FragColor = vec4(col, 1.);
}`;

/** lamps, light lines and small stars in the cinema */
export const GLOW_VERT = /* glsl */ `
in vec4 color; in vec4 _look; out vec3 vC, vN; out float vE; out vec3 vP;
void main() { vC = color.rgb * color.rgb; vE = _look.z * 30.; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const GLOW_FRAG = /* glsl */ `
precision highp float; in vec3 vC, vN, vP; in float vE; uniform float uLampOn, uCut, uFade; uniform vec3 uSky;
void main() {
  if (vP.y > uCut || uFade < .5) discard;
  vec3 c = vC * (min(vE, 9.) * uLampOn * .62 + .25 * dot(uSky, vec3(.33)));
  if (vE > 1.1 && vE < 1.45) {
    // paper lantern: the bulb shines through the middle, the edge is darker and warmer, thin bamboo rings hold the paper
    vec3 n = normalize(vN); float nv = abs(dot(n, normalize(cameraPosition - vP))), y = vP.y / .027, w = fwidth(y), ring = smoothstep(.10 + w, .02, abs(fract(y) - .5)) * smoothstep(.7, .25, w);
    vec3 on = vC * mix(vec3(.62, .46, .30), vec3(1.5, 1.42, 1.26), smoothstep(.05, 1., nv)) * (1. - .16 * n.y) * .84 * uLampOn, off = vec3(.80, .77, .70) * dot(uSky, vec3(.33)) * (.30 + .13 * n.y) * mix(.75, 1., nv);
    c = (on + off) * (1. - .24 * ring);
  }
  gl_FragColor = vec4(c, 1.);
}`;

/** small leaves on the twigs in the vases */
export const TWIG_VERT = /* glsl */ `
out vec3 vP, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const TWIG_FRAG = /* glsl */ `
precision highp float; in vec3 vP, vN; uniform float uCut; uniform vec3 uSky, uLamp;
void main() {
  if (vP.y > uCut) discard;
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float up = abs(n.y), edge = pow(1. - abs(dot(n, v)), 4.);
  vec3 l = uSky * (.2 + .2 * up) + uLamp * (.05 + .07 * up);
  gl_FragColor = vec4(mix(vec3(.07, .115, .026), vec3(.13, .17, .04), up) * l + l * edge * .05, 1.); }`;

/** gas flames in the hearths: three thin sheets behind each other. u = metres along the fire, v = height, 0 to 1 */
export const FIRE_VERT = /* glsl */ `
out vec3 vP; out vec2 vUv;
void main() { vUv = uv * 10.; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const FIRE_FRAG = /* glsl */ `
precision highp float; in vec3 vP; in vec2 vUv; uniform float uTime, uCut, uFade, uLampOn;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  if (vP.y > uCut || uFade < .5) discard;
  float v = clamp(vUv.y, 0., 1.), t = uTime * .9;
  vec2 p = vec2(vUv.x * 7., v * 1.7 - t * 1.5);
  // the tips swing, the foot of the flame stands still
  p.x += (vn(vec2(vUv.x * 3.1, t * .8 - v * 1.1)) - .5) * 2.4 * v;
  float f = vn(p) * .56 + vn(p * vec2(2.1, 1.7) + vec2(3.7, -t * .9)) * .29 + vn(p * vec2(4.3, 2.9) - vec2(1.3, t * 1.6)) * .15;
  float tall = .62 + .5 * vn(vec2(vUv.x * 2.3, t * .55)), q = f + .2 - v / tall * .72;
  float a = smoothstep(.12, .42, q) * smoothstep(1., .86, v) * smoothstep(-.02, .05, v);
  vec3 c = mix(vec3(.54, .035, .003), vec3(1., .26, .02), smoothstep(.12, .3, q)); c = mix(c, vec3(1., .54, .15), smoothstep(.34, .74, q));
  // blue where the gas comes out
  c = mix(c, vec3(.08, .14, .5), smoothstep(.12, 0., v) * .55);
  gl_FragColor = vec4(c * mix(1.9, 2.5, uLampOn), a * .84);
}`;

/** window glass, glass edge of the terrace, drinking glasses, mirrors */
export const GLASS_VERT = /* glsl */ `
out vec3 vP, vN; out vec2 vUv;
void main() { vUv = uv * 10.; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const GLASS_FRAG = /* glsl */ `
precision highp float; in vec3 vP, vN; in vec2 vUv; uniform float uBase, uCut, uFade, uKind; uniform vec3 uTint;
${ENV_PARS}
void main() {
  if (vP.y > uCut || uFade < .5) discard;
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  float nv = clamp(dot(n, v), 0., 1.), f = uBase + (1. - uBase) * pow(1. - nv, 5.);
  vec3 e = roomReflection(vP, reflect(-v, n), uKind > .5 ? .02 : .05);
  gl_FragColor = uKind > .5 ? vec4(e * .86, 1.) : vec4(e * f + uTint * .02, clamp(f + .03, 0., 1.));
}`;

/** thin curtains: light falls through them */
export const SHEER_VERT = /* glsl */ `
in vec4 color; out vec2 vUv; out vec3 vP, vN, vLight; uniform float uTime, uBreeze;
${DOTS_PARS}
void main() {
  vUv = uv * 10.; vLight = dotLight(color); vec4 w = modelMatrix * vec4(position, 1.); float low = clamp(1. - w.y / 3., 0., 1.);
  float s = sin(uTime * .7 + w.x * 1.3 + w.z * 1.1) * .6 + sin(uTime * 1.13 + w.x * 2.1) * .4; w.xz += normalize(vec2(w.x * .4, w.z)) * s * .035 * low * uBreeze;
  vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const SHEER_FRAG = /* glsl */ `
precision highp float; in vec2 vUv; in vec3 vP, vN, vLight; uniform float uCut, uFade, uOut; uniform vec3 uSky, uSunA, uSunB;
void main() {
  if (vP.y > uCut || uFade < .5) discard;
  vec3 l = max(vLight, vec3(0.)), v = normalize(cameraPosition - vP); float nv = abs(dot(normalize(vN), v));
  float weave = .5 + .5 * sin(vUv.x * 900.); vec3 back = (uSky * .34 + (uSunA + uSunB) * .05) * uOut;
  gl_FragColor = vec4(vec3(.86, .81, .73) * (l * .62 + back), clamp(mix(.95, .60, nv) + weave * .02, 0., 1.)); }`;

/** the private pools on the terrace */
export const POOL_VERT = GLASS_VERT;
export const POOL_FRAG = /* glsl */ `
precision highp float; in vec3 vP, vN; in vec2 vUv; uniform float uTime, uCut, uFade, uLampOn, uOut; uniform vec3 uSky, uSunA, uSunB, uDir;
${ENV_PARS}
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float web(vec2 q, float t) { float a = abs(vn(q + t) - .5), b = abs(vn(q * 1.31 - t * 1.2 + 4.) - .5); return pow(1. - min(a, b) * 2., 5.); }
float caust(vec2 p) { float t = uTime * .3; vec2 q = p * 2.1 + vec2(vn(p * 1.3 + t), vn(p * 1.3 - t + 9.)) * 1.7; return web(q, t) * .5 + web(q * 1.9 + 3., t * 1.3) * .22 + vn(p * .9 - t * .6) * .3; }
void main() {
  if (vP.y > uCut || uFade < .5) discard;
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN); bool top = n.y > .5; vec2 p = top ? vP.xz : vec2(vP.x + vP.z, vP.y * 1.4);
  if (top) { float t = uTime * .8; n = normalize(vec3(vn(p * 3.1 + t) - .5 + (vn(p * 7. - t) - .5) * .5, 9., vn(p * 3.1 - t + 7.) - .5 + (vn(p * 7. + t + 3.) - .5) * .5)); }
  vec3 day = (uSky * .85 + (uSunA + uSunB) * .16) * uOut, deep = vec3(.075, .30, .335); float c = caust(p);
  // from the side: light comes from above and gets lost on the way down
  float down = top ? 1. : mix(.62, 1.12, smoothstep(.1, 1.15, vP.y)); c = top ? c : c * smoothstep(-.1, 1.1, vP.y);
  vec3 col = (deep * day * (.92 + c * .42) + vec3(.085, .46, .49) * uLampOn * (.62 + c * .36)) * down;
  if (top) {
    // looking into the water: the deeper the way through it, the darker and bluer. Small waves carry the sky
    float way = 1. / max(dot(v, vec3(0., 1., 0.)), .2); col *= mix(vec3(.74, .92, .96), vec3(.30, .60, .74), clamp((way - 1.) / 3.2, 0., 1.));
    n = normalize(n + vec3(vn(p * 13. + uTime * .9) - .5, 0., vn(p * 13. - uTime * .8 + 5.) - .5) * .09 + vec3(vn(p * 1.3 + uTime * .25) - .5, 0., vn(p * 1.3 - uTime * .2 + 3.) - .5) * .11);
  }
  float f = .03 + .97 * pow(1. - clamp(dot(n, v), 0., 1.), 5.); vec3 r = reflect(-v, n); r.y = abs(r.y);
  col = mix(col, roomReflection(vP, r, .03), f);
  float gl = pow(max(dot(r, normalize(uDir)), 0.), 1600.); col += (uSunA + uSunB) * gl * 1.6;
  gl_FragColor = vec4(col, 1.); }`;

/** the cinema picture */
export const SCREEN_FRAG = /* glsl */ `
precision highp float; in vec3 vP, vN; uniform sampler2D tPic; uniform vec4 uRect; uniform float uCut;
void main() { if (vP.y > uCut) discard; vec2 u = vec2((vP.z - uRect.x) / (uRect.y - uRect.x), (vP.y - uRect.z) / (uRect.w - uRect.z)); vec3 c = texture(tPic, u).rgb; gl_FragColor = vec4(c * c * 1.5, 1.); }`;

/** The weather outside: a cover of clouds behind the mountains, mist that hides what is far away, and lightning. */
export const SKY_PARS = /* glsl */ `
uniform float uClouds, uMist, uFlash; uniform vec3 uOver;
float sh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float sn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sh(i), sh(i + vec2(1, 0)), f.x), mix(sh(i + vec2(0, 1)), sh(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * sn(p); p = mat2(.8, .6, -.6, .8) * p * 2.03 + 7.1; a *= .5; } return s; }
/* the cover of clouds in the direction d */
vec3 cover(vec3 d, float t) {
  vec2 p = d.xz / (max(d.y, 0.) + .16) * 1.15 + vec2(t * .006, t * .002);
  float a = fbm(p + fbm(p * .6 + 3.) * 1.1), b = fbm(p * 2.3 - t * .008);
  float k = mix(.62, 1.24, smoothstep(.28, .78, a * .75 + b * .25));
  return uOver * mix(1.02, k, smoothstep(0., .22, d.y)) * (1. + uFlash * (1.5 + 5. * smoothstep(.45, .8, a)));
}
/* ground and water without sun */
vec3 dull(vec3 c) { float l = dot(c, vec3(.3, .58, .12)), o = dot(uOver, vec3(.3, .58, .12)); vec3 g = mix(c, vec3(l) * uOver / max(o, .0001), .42); g = g * o * 1.5 / (g + o * .62 + .0001) * .62; return mix(c, g, uClouds) * (1. + uFlash * 1.6); }
`;

/** Lake, mountains and garden around the home: look-around pictures made in Blender, one for each part of the day */
export const VIEW_VERT = /* glsl */ `
out vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`;
export const VIEW_FRAG = /* glsl */ `
precision highp float; in vec3 vD;
uniform sampler2D tLakeA, tLakeB, tTownA, tTownB; uniform float uMix, uGainA, uGainB, uTime, uShimmer, uStars; uniform vec2 uLat, uStarRun; uniform vec3 uDir, uSunCol, uStarA, uStarB; uniform sampler2D tRidge;
${SKY_PARS}
${SHOOTING}
const float PI = 3.14159265;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
vec3 dec(vec3 c) { return c * c * c * 8.; }
void below(float az, float v, float lod, float k, inout vec3 a, inout vec3 b) {
  az = mod(az + PI, 2. * PI) - PI; bool lake = abs(az) < PI * .5; vec2 q = vec2(clamp(lake ? az / PI + .5 : (az > 0. ? az - PI : az + PI) / PI + .5, .001, .999), v);
  if (lake) { a += k * dec(textureLod(tLakeA, q, lod).rgb); b += k * dec(textureLod(tLakeB, q, lod).rgb); } else { a += k * dec(textureLod(tTownA, q, lod).rgb); b += k * dec(textureLod(tTownB, q, lod).rgb); }
}
void main() {
  vec3 d = normalize(vD); float az = atan(d.x, -d.z), lat = asin(clamp(d.y, -1., 1.));   // 0 = lake
  bool lake = abs(az) < PI * .5; float x = lake ? az / PI + .5 : (az > 0. ? az - PI : az + PI) / PI + .5;
  float y = (lat - uLat.x) / (uLat.y - uLat.x);
  // slow ripples on the lake: only where the water is
  float water = lake ? smoothstep(-.012, -.03, lat) * smoothstep(-.34, -.20, lat) : 0.;
  float dist = 1. / max(.02, -lat); vec2 w = vec2(az * dist * 9., dist * 14.);
  vec2 rip = (vec2(vn(w * vec2(1.4, 3.) + uTime * .25), vn(w * vec2(1.4, 3.) - uTime * .22 + 7.)) - .5) * water * uShimmer;
  vec2 u = vec2(x + rip.x * .0011, clamp(y + rip.y * .0032, .001, .999));
  // the two halves meet at the sides: mix them there
  vec3 a, b;
  // half a step of grain: the dark sky has few steps in the file, and they would show as rings
  float g = (h(gl_FragCoord.xy) - .5) / 255.;
  if (lake) { a = dec(textureLod(tLakeA, u, 0.).rgb + g); b = dec(textureLod(tLakeB, u, 0.).rgb + g); } else { a = dec(textureLod(tTownA, u, 0.).rgb + g); b = dec(textureLod(tTownB, u, 0.).rgb + g); }
  // the picture ends below: it goes on mirrored and more and more out of focus, across both halves, so there are no stripes and no line
  float under = max(0., uLat.x - lat);
  if (under > 0.) {
    float far = smoothstep(0., .5, under), v = min(.24, under / (uLat.y - uLat.x) * .85 + .002), lod = 7. * smoothstep(0., .2, under), all = 0.; vec3 pa = vec3(0.), pb = vec3(0.);
    for (int i = -4; i <= 4; i++) { float o = float(i) * .25, k = exp(-o * o * 2.2); all += k; below(az + o * mix(.012, 1.3, far), v, lod, k, pa, pb); }
    float dim = mix(1., .46, far) * mix(1., .7 + .6 * fbm(d.xz / max(.1, -d.y) * 5.5), smoothstep(.02, .2, under)); a = pa / all * dim; b = pb / all * dim;
  }
  vec3 c = mix(a * uGainA, b * uGainB, uMix);
  // light dances on the water below the sun
  float sa = abs(atan(uDir.x, -uDir.z) - az); float gl = vn(w * vec2(2.2, 7.) + vec2(uTime * .6, -uTime * .4)) * vn(w * vec2(3.1, 9.) - uTime * .5);
  c += uSunCol * water * exp(-sa * sa * 26.) * smoothstep(.36, .62, gl) * .9 * uShimmer;
  // where the open sky begins, above the mountains
  float ridge = texture(tRidge, vec2(x, lake ? .25 : .75)).r * .24435, sky = smoothstep(ridge - .004, ridge + .005, lat);
  // the full moon outshines the stars round it (its place in the picture lake-night)
  float shy = smoothstep(.9990, .972, dot(d, vec3(.7041, .2890, -.6486)));
  if (uStars > .01 && lat > .0) { vec2 s = vec2(az * 60. * cos(lat), lat * 60.), i = floor(s); float r = h(i); vec2 o = vec2(h(i + 3.1), h(i + 7.7)) * .7 + .15; float k = smoothstep(.09 * r, 0., length(fract(s) - o)) * step(.80, r); c += vec3(.8, .88, 1.) * k * (.6 + .4 * sin(uTime * (1. + r * 2.) + r * 40.)) * uStars * shy * sky * (1. - uClouds) * smoothstep(.02, .25, lat); }
  // a shooting star: its way is a straight line between two places in the sky
  float dot1 = length(fwidth(d)) * .7;
  if (uStarRun.x >= 0. && lat > 0.) {
    float l = acos(clamp(dot(uStarA, uStarB), -1., 1.)); vec3 n = normalize(cross(uStarA, uStarB)), t = cross(n, uStarA); float off = asin(clamp(dot(d, n), -1., 1.)), al = atan(dot(d, t), dot(d, uStarA));
    c += shooting(al / l, off / dot1, (al - uStarRun.x * l) / dot1, uStarRun.x) * uStarRun.y * sky * (1. - uClouds);
  }
  if (uClouds > .002 || uMist > .002) {
    vec3 mist = uOver * (.94 + .3 * uFlash), over = mix(cover(d, uTime), mist, clamp(uMist * 1.05 - .1, 0., 1.) * smoothstep(.55, .02, lat));
    // no moon and no sun, so no bright way of light on the water
    c = mix(c, min(c, uOver * 1.5), max(water, sky) * uClouds);
    vec3 land = dull(c);
    // the water shows the grey of the sky
    land = mix(land, uOver * (.42 + .30 * vn(w * vec2(1.1, 5.) + uTime * .12)), water * uClouds * .72);
    // far things go first: the mountains, then the far shore, then the hills
    float far = smoothstep(-.46, -.015, lat), hide = clamp(uMist * (.30 + .95 * far) * far * 1.25, 0., 1.);
    vec3 o = mix(land, mist, hide);
    // low clouds hang on the tops of the mountains
    float hang = smoothstep(ridge * .35, ridge + .01, lat) * smoothstep(.30, .72, fbm(vec2(az * 7. + uTime * .012, lat * 22.))) * min(1., uMist * 2.2); o = mix(o, over, hang * .9);
    o = mix(o, over, sky);
    c = mix(c, o, uClouds);
  }
  gl_FragColor = vec4(c, 1.); }`;

/** plants: whole leaves cut out of one picture, the light of the place, a little wind */
export const LEAF_VERT = /* glsl */ `
in vec4 color; in vec4 _look; in vec4 aLight; in vec2 aMore;
uniform vec3 uSky, uLamp, uSun0, uSun1, uSun2; uniform vec3 uGainIn, uGainOut; uniform float uTime, uBreeze;
out vec2 vUv; out vec3 vN, vP, vL, vS, vTint; out float vPlain, vLeaf;
void main() {
  vUv = uv * 100.; vPlain = _look.y; vLeaf = _look.z; vTint = color.rgb * color.rgb * 2.;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); float hi = _look.x, id = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][2];
  float s = sin(uTime * 1.1 + id + w.y * 1.8) * .6 + sin(uTime * 2.3 + id * 2. + w.x * 3.) * .4; w.xz += vec2(s, s * .6) * hi * hi * (.012 + .05 * uBreeze * aMore.y); w.y += sin(uTime * 3.1 + w.x * 9. + w.z * 7.) * .004 * hi * (1. + 2. * aMore.y);
  vec3 g = mix(uGainIn, uGainOut, aMore.y);
  vL = uSky * aLight.x * g.x + uLamp * aLight.y * g.y; vS = (uSun0 * aLight.z + uSun1 * aLight.w + uSun2 * aMore.x) * g.z;
  vP = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const LEAF_FRAG = /* glsl */ `
precision highp float; in vec2 vUv; in vec3 vN, vP, vL, vS, vTint; in float vPlain, vLeaf; uniform sampler2D tLeaf; uniform float uCut; uniform vec3 uDir;
void main() {
  if (vP.y > uCut) discard;
  vec4 t = vPlain > .5 ? vec4(vTint, 1.) : texture(tLeaf, vUv) * vec4(vTint, 1.); float a = t.a; if (vPlain < .5) { a = (a - .5) / max(fwidth(a), .0001) + .5; if (a < .5) discard; }
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP); if (!gl_FrontFacing) n = mix(n, -n, .5); vec3 d = normalize(uDir);
  float up = .62 + .38 * n.y, su = clamp(dot(n, d) * .6 + .55, 0., 1.3), thru = pow(clamp(dot(-v, d), 0., 1.), 3.) * vLeaf;
  vec3 c = t.rgb * (vL * up * 1.5 + vS * su * 1.25) + t.rgb * vec3(1.3, 1.5, .5) * vS * thru * 1.6;
  float f = pow(1. - clamp(dot(n, v), 0., 1.), 4.); c += (vL + vS * .4) * (.012 + .045 * f) * vec3(.92, 1., .86) * vLeaf;
  gl_FragColor = vec4(c, 1.);
}`;
