/**
 * The places under and around the tower (parking, gym). The same idea as the rooms of the homes (world/shaders.ts), made for halls:
 * calculated light in one sheet for each part, two reflection pictures for a long hall, a polished floor at any height, and true strength for the lamps, so that paint and stone show them.
 */
const ENV = /* glsl */ `
uniform samplerCube tEnvA, tEnvB; uniform vec3 uProbeA, uProbeB, uBoxMin, uBoxMax; uniform vec2 uSplit; uniform float uEnvOn, uEnvMax, uMood;
/* uSplit: where the second picture takes over (z of the middle, width of the change). Width 0 = both were taken at the same place, one by day and one in the evening */
float second(vec3 p) { return uSplit.y > 0. ? smoothstep(-uSplit.y, uSplit.y, p.z - uSplit.x) : uMood; }
/* the reflection comes from the wall it would hit, not from far away */
vec3 bent(vec3 p, vec3 r, vec3 probe) {
  vec3 q = clamp(p, uBoxMin + .02, uBoxMax - .02), a = (uBoxMax - q) / r, b = (uBoxMin - q) / r, m = max(a, b);
  return q + r * min(min(m.x, m.y), m.z) - probe;
}
vec3 around(vec3 p, vec3 r, float lod) {
  float k = second(p); vec3 c = vec3(0.);
  if (k < .995) c += textureLod(tEnvA, bent(p, r, uProbeA), lod).rgb * (1. - k);
  if (k > .005) c += textureLod(tEnvB, bent(p, r, uProbeB), lod).rgb * k;
  return c * uEnvOn;
}
vec3 mean(vec3 p, vec3 d, float lod) { float k = second(p); return mix(textureLod(tEnvA, d, lod).rgb, textureLod(tEnvB, d, lod).rgb, k) * uEnvOn; }
vec2 dfg(float rough, float nv) { vec4 r = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y; return vec2(-1.04, 1.04) * a + r.zw; }
`;
/** LIGHTS: 1 = only lamps (parking), 3 = sky, sun and lamps (gym) */
const SUM = /* glsl */ `uniform vec3 uLight[LIGHTS]; uniform float uTop;`;

export const MAIN_VERT = /* glsl */ `
in vec4 color; in vec4 _look; uniform float uInv[TILES];
#ifdef DOTS
in vec4 _la;
#if LIGHTS > 1
in vec4 _lb, _lc;
#endif
out vec3 vLight; ${SUM}
#else
in vec2 uv1; out vec2 vLm;
#endif
out vec2 vUv; out vec3 vP, vN; out vec3 vTint; flat out int vLayer; out vec2 vMR;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vTint = color.rgb * color.rgb * 2.; vLayer = int(_look.x * 255. + .5); vMR = _look.yz;
  vec3 a = abs(vN); vUv = _look.w > .5 ? (a.y > .7 ? w.xz : a.x > a.z ? w.zy : w.xy) * uInv[vLayer] : uv * 10.;
#ifdef DOTS
  vec3 l = _la.rgb; vLight = l * l * l * uLight[0];
#if LIGHTS > 1
  l = _lb.rgb; vLight += l * l * l * uLight[1]; l = _lc.rgb; vLight += l * l * l * uLight[2];
#endif
  vLight *= uTop;
#else
  vLm = uv1;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const MAIN_FRAG = /* glsl */ `
precision highp float; precision highp sampler2DArray;
in vec2 vUv; in vec3 vP, vN; in vec3 vTint; flat in int vLayer; in vec2 vMR;
uniform sampler2DArray tAlb, tNor; uniform sampler2D tMirror; uniform vec2 uRes; uniform float uMirrorOn, uFloor, uFine, uShow, uWall;
#ifdef DOTS
in vec3 vLight;
#else
in vec2 vLm; uniform sampler2D tLightA;
#if LIGHTS > 1
uniform sampler2D tLightB, tLightC;
#endif
${SUM}
vec3 sheet(sampler2D t) { vec3 c = texture(t, vLm).rgb; return c * c * c; }
#endif
${ENV}
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
float trowel(vec2 p) { vec2 q = mat2(.94, .34, -.34, .94) * p; return soft(q * vec2(1.1, 3.4)) * .56 + soft(mat2(.77, -.64, .64, .77) * p * vec2(3.1, 8.3) + 5.) * .29 + soft(p * 21.) * .15; }
void main() {
  vec4 tex = texture(tAlb, vec3(vUv, float(vLayer))); vec3 alb = tex.rgb * vTint; float metal = vMR.x, rough = vMR.y;
  vec3 n = normalize(gl_FrontFacing ? vN : -vN), v = normalize(cameraPosition - vP);
  vec2 nt = (texture(tNor, vec3(vUv, float(vLayer))).rg - .5019608) * 2.;
  vec3 dpx = dFdx(vP), dpy = dFdy(vP); vec2 dux = dFdx(vUv), duy = dFdy(vUv);
  vec3 e1 = cross(dpy, n), e2 = cross(n, dpx), T = e1 * dux.x + e2 * duy.x, B = e1 * dux.y + e2 * duy.y;
  vec3 m = normalize(n + (T * nt.x + B * nt.y) * inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-14)));
#ifdef DOTS
  vec3 light = vLight;
#else
  vec3 light = sheet(tLightA) * uLight[0];
#if LIGHTS > 1
  light += sheet(tLightB) * uLight[1] + sheet(tLightC) * uLight[2];
#endif
  light *= uTop;
#endif
  if (uFine > .5) {
    vec3 an = abs(n); vec2 at = an.y > .7 ? vP.xz : an.x > an.z ? vP.zy : vP.xy;
    if (vLayer == LIME) {
      // plaster made by hand. On a ceiling the strokes are weaker, far away they melt into an even wall
      float far = smoothstep(11., 3., length(cameraPosition - vP)), lid = an.y > .7 ? .3 : 1., h = trowel(at), e = .012; vec2 g = far > .01 ? vec2(trowel(at + vec2(e, 0.)), trowel(at + vec2(0., e))) - h : vec2(0.);
      vec3 U = an.y > .7 || an.x <= an.z ? vec3(1., 0., 0.) : vec3(0., 0., 1.), V = an.y > .7 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); m = normalize(m - (U * g.x + V * g.y) * (.7 * lid * far)); alb *= 1. + (h - .5) * .1 * lid;
    } else if (metal < .5 && vLayer > 0) { float s = soft(at * .55) * .5 + soft(at * 2.1) * .3 + soft(at * 7.3) * .2 - .5; rough *= 1. + s * .5; alb *= 1. + s * .07; }   // no floor is polished evenly
  }
  // a thin round strip turns fully within one or two dots of the screen: without this it is a dotted line of lamps, most of all on a phone
  vec3 dn = dFdx(vN), dm = dFdy(vN); float al = rough * rough; rough = sqrt(sqrt(al * al + min((dot(dn, dn) + dot(dm, dm)) * .6, .3)));
  vec3 key = normalize(vec3(.35, .8, .45) + n * .6); light *= clamp(1. + 1.5 * (dot(m, key) - dot(n, key)), .35, 1.7);
  float nv = clamp(dot(m, v), .02, 1.); vec3 f0 = mix(vec3(.042), alb, metal); vec2 ab = dfg(rough, nv); vec3 r = reflect(-v, normalize(mix(n, m, .55)));
  vec3 env;
  if (metal < .5 && vMR.y > .33 && n.y > .9) {
    // oiled wood and leather, seen from above: a lamp is a long soft sheen. The steps of the relief picture must not show, they cut the light into rough patches
    r = reflect(-v, normalize(mix(n, m, .16))); vec3 up = cross(normalize(cross(r, n) + 1e-4), r); env = vec3(0.);
    for (int i = -2; i < 3; i++) { vec3 e = around(vP, normalize(r + up * float(i) * .075), min(vMR.y * 1.25 + .09, 1.) * uEnvMax); env += e / (1. + dot(e, vec3(.3, .55, .15)) * mix(.22, 2.2, smoothstep(.3, .46, vMR.y))) * (i == 0 ? .28 : abs(i) == 1 ? .22 : .14); }
    env *= uShow;
  } else {
    env = around(vP, r, clamp(rough * 1.25, 0., 1.) * uEnvMax);
    if (metal < .5) env = env / (1. + dot(env, vec3(.3, .55, .15)) * mix(.22, 2.2, smoothstep(.3, .46, rough))) * uShow;   // rough stone next to a lamp does not glitter
  }
  // dark corners see less of the room: how much light arrives here, compared with the middle of the hall
  float lum = dot(light, vec3(.3, .55, .15)), el = dot(mean(vP, vec3(0., 1., 0.), uEnvMax).rgb, vec3(.3, .55, .15)), so = clamp((lum + .15 * el) / (el * .55 + 1e-4), .1, 1.); so = max(so, metal * .95); so = max(so, step(.5, metal) * smoothstep(.17, .08, rough));
  // a polished floor is a real mirror, a little out of focus
  float shine = smoothstep(.5, .36, rough);
  if (uMirrorOn > 0. && n.y > .98 && abs(vP.y - uFloor) < .02 && shine > 0.) {
    // the picture is already soft (Streaks.ts). The grain of the stone moves it a little
    vec4 mi = texture(tMirror, gl_FragCoord.xy / uRes + nt * .006);
    shine *= uMirrorOn; env = mix(env, mi.rgb, shine * clamp(mi.a * 6., 0., 1.)); so = mix(so, max(so, .9), shine);
  }
  // a mirror on the wall shows the room itself, sharp
  if (uWall > .5 && metal > .9 && vMR.y < .02) { outColor = vec4(textureLod(tMirror, gl_FragCoord.xy / uRes, 0.).rgb * vec3(.90, .92, .915), 1.); return; }
  outColor = vec4(alb * (1. - metal) * light + env * (f0 * ab.x + ab.y) * so, 1.);
}`;

/** lamps. uCap: the picture for the eye gets a softer lamp, reflections get its true strength */
export const GLOW_VERT = /* glsl */ `
in vec4 color; in vec4 _look; out vec3 vC; void main() { float e = _look.z * _look.z * 400.; vC = color.rgb * color.rgb * e; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const GLOW_FRAG = /* glsl */ `
precision highp float; in vec3 vC; uniform float uCap, uGlow; void main() { float l = max(vC.r, max(vC.g, vC.b)) + 1e-4; outColor = vec4(vC * min(1., uCap / l) * uGlow, 1.); }`;

export const GLASS_VERT = /* glsl */ `
out vec3 vP, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const GLASS_FRAG = /* glsl */ `
precision highp float; in vec3 vP, vN; uniform sampler2D tMirror; uniform vec2 uRes, uPane; ${ENV}
void main() {
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  float nv = clamp(dot(n, v), 0., 1.), f = .055 + .945 * pow(1. - nv, 5.); vec3 e = min(around(vP, reflect(-v, n), uEnvMax * .04), vec3(16.));
  // facing the big window, its reflection is a real one: the room once more, seen from behind the glass
  if (uPane.x > 0. && abs(vP.z - uPane.y) < .2 && abs(n.z) > .9) e = mix(e, min(textureLod(tMirror, gl_FragCoord.xy / uRes, 0.).rgb, vec3(16.)), uPane.x);
  outColor = vec4(e * f, clamp(f + .035, 0., 1.));
}`;

/** the garden behind the glass: a finished picture round 200 degrees, from 38 degrees below to 40 above, by day and in the evening */
/** behind a hall that is cut open: the dark ground of the pages, a little lighter round the model */
export const DARK_FRAG = /* glsl */ `
precision highp float; in vec3 vD; void main() {
  vec3 d = normalize(vD); vec2 q = vec2(atan(d.x, -d.z) / .62, (asin(clamp(d.y, -1., 1.)) + .1) / .34); float g = exp(-dot(q, q));
  outColor = vec4(mix(vec3(.0125, .0175, .026), vec3(.040, .050, .066), g), 1.); }`;
export const VIEW_FRAG = /* glsl */ `
precision highp float; in vec3 vD; uniform sampler2D tDay, tEve; uniform float uMood, uViewGain, uTurn; uniform vec2 uAway; void main() {
  vec3 d = normalize(vD); vec2 u = vec2((atan(d.x, -d.z) * uAway.x + uTurn) / 3.4906585 + .5, (asin(clamp(d.y, -1., 1.)) * uAway.x - uAway.y + .66322512) / 1.36135682); u = clamp(u, .001, .999); vec3 c = mix(pow(texture(tDay, u).rgb, vec3(3.)), pow(texture(tEve, u).rgb, vec3(3.)), uMood) * 8.; outColor = vec4(c * uViewGain, 1.); }`;

/** the evening sky over the cut-open parking */
export const SKY_VERT = /* glsl */ `out vec3 vD; void main() { vD = position; gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.)).xyww; }`;
export const SKY_FRAG = /* glsl */ `
precision highp float; in vec3 vD; uniform vec3 uSky[4]; uniform vec3 uAt; uniform float uSkyGain;
void main() { float y = max(normalize(vD).y, 0.); vec3 c = mix(uSky[0], uSky[1], smoothstep(0., uAt.x, y)); c = mix(c, uSky[2], smoothstep(uAt.x, uAt.y, y)); c = mix(c, uSky[3], smoothstep(uAt.y, uAt.z, y)); outColor = vec4(c * uSkyGain, 1.); }`;

/** a soft shadow under a car that moves */
export const SHADE_FRAG = /* glsl */ `
precision highp float; in vec2 vU; uniform sampler2D tShade; void main() { outColor = vec4(vec3(0.), texture(tShade, vU).r * .9); }`;
export const SHADE_VERT = /* glsl */ `out vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

const CAR_VERT = /* glsl */ `
out vec3 vObj, vP, vN, vEye; out float vOn;
void place() {
  mat3 r = mat3(instanceMatrix) / 3.; vec4 w = instanceMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(r * normal); vObj = position * 3.; vEye = transpose(r) * (cameraPosition - instanceMatrix[3].xyz);
#ifdef USE_INSTANCING_COLOR
  vOn = instanceColor.r;
#else
  vOn = 0.;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CAR_LIGHT = /* glsl */ `${ENV}
uniform float uLift;
/* paint or metal under clear lacquer, lit by the hall around it */
vec3 lit(vec3 col, float rough, float metal, float coat, vec3 glow) {
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  float nv = clamp(dot(n, v), .02, 1.); vec3 dn = dFdx(vN), dm = dFdy(vN); float var = min((dot(dn, dn) + dot(dm, dm)) * .5, .25), al = rough * rough; rough = sqrt(sqrt(al * al + var)); float cr = sqrt(sqrt(.0004 + var * .5));
  vec3 r = reflect(-v, n), f0 = mix(vec3(.035), col, metal); vec2 ab = dfg(rough, nv);
  float up = n.y, low = 1. - smoothstep(.10, .40, vObj.y), in_ = 1. - smoothstep(.62, .98, abs(vObj.z)), dark = 1. - low * max(smoothstep(.2, .8, abs(up)) * .9, in_ * .55);
  // sideways and down the floor and the next car take some of the light away
  float open = mix(.55, 1., smoothstep(-.5, .6, up));
  vec3 c = col * (1. - metal) * mean(vP, n, uEnvMax - 1.) * open * uLift + around(vP, r, clamp(rough * 1.25, 0., 1.) * uEnvMax) * (f0 * ab.x + ab.y) * mix(.72, 1., open);
  float fc = (.04 + .96 * pow(1. - nv, 5.)) * coat; c = c * (1. - fc) + min(around(vP, r, clamp(cr * 1.25, 0., 1.) * uEnvMax), vec3(30.)) * fc;
  return c * dark + glow;
}`;
export const SKIN_VERT = /* glsl */ `in vec4 _maska; in vec4 _maskb; out vec4 vMa, vMb; ${CAR_VERT}
void main() { vMa = _maska; vMb = _maskb; place(); }`;
/** the masks are signed distances from Blender in steps of 3 cm: below zero means inside. See CarStage for where they come from */
export const skinFrag = (cabin: string) => /* glsl */ `
precision highp float; in vec4 vMa, vMb; in vec3 vObj, vP, vN, vEye; in float vOn; uniform vec3 uPaintA, uPaintB; uniform vec4 uFlake, uCabin; uniform float uRear; uniform vec2 uPaint;
vec3 sCol; float sRough, sMetal, sCoat; ${cabin} ${CAR_LIGHT}
float cut(float v) { float w = max(fwidth(v), .035); return 1. - smoothstep(-w, w, v); }
void lay(float f, vec3 c, float r, float m, float k) { sCol = mix(sCol, c, f); sRough = mix(sRough, r, f); sMetal = mix(sMetal, m, f); sCoat = mix(sCoat, k, f); }
float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
void main() {
  float face = 1. - abs(dot(normalize(vN), normalize(cameraPosition - vP))); vec3 glow = vec3(0.); sCol = mix(uPaintA, uPaintB, pow(face, 1.6)); sRough = uPaint.x; sMetal = uPaint.y; sCoat = 1.;
  vec3 fp = vObj * 620.; float seen = 1. - smoothstep(.35, 1.1, length(fwidth(fp))); sCol = mix(sCol, uFlake.rgb, step(.86, h31(floor(fp))) * uFlake.a * 2.2 * seen + uFlake.a * .22);
#ifdef SUV
  lay(cut(vMa.x), vec3(.009), .42, 0., .15); lay(cut(vMa.z), vec3(.004), .06, 0., 1.); lay(cut(vMa.y), vec3(.005, .007, .008), .02, 0., 1.);
  float lm = cut(vMb.x), rear = step(0., vObj.x); lay(lm, mix(vec3(.010, .011, .013), vec3(.10, .003, .004), rear), .05, 0., 1.);
  float g1 = cut((abs(vMa.w) - .07)), g2 = cut((abs(vMb.y) - .07)), g3 = cut((abs(vMb.z) - .07)); lay(max(g1, max(g2, g3)), vec3(.0015), .8, 0., 0.);
#else
  lay(cut(vMa.x), vec3(.010), .38, 0., .3); lay(cut(vMa.y), vec3(.004, .006, .007), .02, 0., 1.); lay(cut(vMa.z), vec3(.72, .71, .69), .14, 1., .3); lay(cut(vMa.w), vec3(.003), .6, 0., 0.); lay(cut(vMb.x), vec3(.012, .012, .014), .05, 0., 1.);
  float ld = cut(vMb.y), tl = cut(vMb.z); lay(ld, vec3(.8), .3, 0., 0.); lay(tl, vec3(.3, .01, .01), .15, 0., 1.); glow = ld * vec3(1., .90, .76) * (.35 + 5.5 * vOn) + tl * vec3(1., .03, .015) * (.10 + 1.0 * vOn);
#endif
  float pane = cut(vMa.y); if (pane > .01) glow += cabin(vObj, normalize(vObj - vEye)) * pane;
  outColor = vec4(lit(sCol, sRough, sMetal, sCoat, glow), 1.);
}`;
export const PARTS_VERT = /* glsl */ `in vec4 color; in vec4 _look; out vec4 vLook; out vec3 vC; ${CAR_VERT}
void main() { vLook = _look; vC = color.rgb; place(); }`;
export const PARTS_FRAG = /* glsl */ `
precision highp float; in vec4 vLook; in vec3 vC; in vec3 vObj, vP, vN, vEye; in float vOn; uniform vec3 uPaintA; uniform vec2 uPaint; ${CAR_LIGHT}
void main() {
  float pt = step(.98, vLook.w); vec3 base = vC * vC, glow = base * (1. - pt) * vLook.w * 20. * mix(1., .28, step(vC.g, .45) * step(.6, vC.r)) * (.05 + .55 * vOn);
  outColor = vec4(lit(mix(base, uPaintA, pt), mix(vLook.x, uPaint.x, pt), mix(vLook.y, uPaint.y, pt), mix(vLook.z, 1., pt), glow), 1.);
}`;
