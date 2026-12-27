/** Light and materials of the 3D tower. Colours are linear here: finish.ts makes the picture out of them. */
const COMMON = /* glsl */ `
precision highp float; precision highp sampler2DShadow;
uniform vec3 uSun, uSunCol, uSky, uBack, uEye; uniform float uNight, uTime; uniform vec4 uFade;
uniform sampler2DShadow tShadow; uniform mat4 uShadow; uniform float uShadowOn, uSoft;
uniform sampler2D tSky;
const vec3 LAMP = vec3(1., .70, .42);
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
/* the real evening around the tower: the lake and the mountains stand where the sun goes down */
vec3 sky(vec3 d, float lod) {
  vec3 s = normalize(vec3(uSun.x, 0., uSun.z)); float a = atan(dot(d, vec3(-s.z, 0., s.x)), dot(d, s));
  bool lake = abs(a) < 1.5708; float u = lake ? a / 3.14159265 + .5 : (a > 0. ? a - 3.14159265 : a + 3.14159265) / 3.14159265 + .5;
  float lat = asin(clamp(d.y, -1., 1.)) * 57.29578, v = (lat + 20.) / 56.;
  vec3 c = textureLod(tSky, vec2(clamp(u, .004, .996) * .5 + (lake ? 0. : .5), clamp(v, .01, .99)), lod).rgb; c = c * c * c * 8.;
  c = mix(c, vec3(.16, .22, .36), smoothstep(.75, 1.7, v));
  return c * mix(vec3(1.), vec3(.05, .065, .11), uNight);
}
/* light of the low sun: 0 where something stands in front of it */
float sunlight(vec3 p, vec3 n, float spread) {
  vec4 q = uShadow * vec4(p + n * .07, 1.); vec3 s = q.xyz;
  if (uShadowOn < .5 || s.x < .002 || s.x > .998 || s.y < .002 || s.y > .998 || s.z > 1.) return 1.;
  float a = hash(gl_FragCoord.xy) * 6.2832, k = 0.; vec2 r = uSoft * spread * vec2(length(vec3(uShadow[0][0], uShadow[1][0], uShadow[2][0])), length(vec3(uShadow[0][1], uShadow[1][1], uShadow[2][1])));
  for (int i = 0; i < 6; i++) { float f = sqrt((float(i) + .5) / 6.); k += texture(tShadow, vec3(s.xy + vec2(cos(a), sin(a)) * r * f, s.z - .0006)); a += 2.39996; }
  return k / 6.;
}
/* floors that are not meant step back into the evening haze, the edges of the picture run out */
vec4 leave(vec3 c, float focus, float seen, float y) {
  c = mix(uBack + c * .10, c, .04 + .96 * focus);
  float a = seen * smoothstep(uFade.x - uFade.z, uFade.x, y) * (1. - smoothstep(uFade.y, uFade.y + uFade.z, y));
  return vec4(max(c, 0.) * a, a);
}`;

const MOVE = /* glsl */ `
/* for every floor: how far it is lifted, its light, how much it is meant, how much of it stands already */
uniform vec4 uFloor[42];
vec3 lift(vec3 p, vec4 F) { p.y += F.x + (1. - F.w) * (1. - F.w) * 9.; return p; }`;

export const TOWER_VERT = /* glsl */ `
attribute vec4 aInfo; attribute float aOver; ${MOVE}
varying vec3 vP, vN; varying vec4 vI, vF; varying float vO, vY;
void main() {
  vF = uFloor[int(aInfo.y + .5)]; vY = position.y; vP = lift(position, vF); vN = normal; vI = aInfo; vO = aOver;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;

export const TOWER_FRAG = /* glsl */ `
${COMMON}
uniform sampler2D tRooms, tStone, tPave, tWood; uniform float uAtlas;
varying vec3 vP, vN; varying vec4 vI, vF; varying float vO, vY;
vec3 paint(sampler2D t, vec2 u) { return texture2D(t, u).rgb; }
/* a thin line. Far away it gets fainter and not wider */
float stripe(float x, float w) { float f = fwidth(x) + 1e-4; return (1. - smoothstep(w, w + f, abs(fract(x + .5) - .5))) * (2. * w + .25 * f) / (2. * w + f); }

/* one of our own rooms behind the glass. The picture was taken through a window of 7.8 x 3.03 m from 7 m away (window_rooms.py), the eye looks into it as into a box */
vec3 room(float x, float h, vec3 rd, float col, float row, float scale, float px, float blur) {
  /* the furniture stands about three metres behind the glass: the picture stands there too, the side walls are real walls */
  vec2 size = vec2(7.8, 3.03); vec3 ro = vec3(x, h / scale, 0.);
  float side = ((rd.x > 0. ? size.x : 0.) - ro.x) / (abs(rd.x) < 1e-4 ? 1e-4 : rd.x);
  vec3 q = ro + rd * min(side, 3.2 / rd.z);
  vec2 u = .5 + (q.xy / size - .5) * (7. / (7. + q.z));
  u.y = .03 + abs(u.y - .03); u.y = .97 - abs(.97 - u.y); u.x = clamp(u.x, .012, .988);
  float lod = clamp(log2(px * uAtlas / 7.8 / scale) + blur, blur, 6.);
  vec3 c = textureLod(tRooms, vec2((col + u.x) / 4., 1. - (row + 1. - u.y) / 8.), lod).rgb; c = pow(c, vec3(2.2));
  return c * (1. + 4. * smoothstep(.6, 1., dot(c, vec3(.3, .55, .15))));
}

void main() {
  int kind = int(vI.x + .5);
  if (vF.w < .003) discard;
  vec3 N = normalize(vN), V = normalize(vP - uEye);
  float lit = vF.y; vec3 c;
  if (kind == 3 || kind == 8) {
    bool hall = kind == 8; float scale = hall ? 2.6 : 1., W = hall ? 20.28 : 8.57, H = hall ? 7.98 : 3.03, h = vI.w;
    float cell = floor(vI.z), x = fract(vI.z) * W, px = fwidth(vI.z) * W; if (px > 4.) px = .1;
    vec3 T = normalize(cross(vec3(0., 1., 0.), N)), rd = normalize(vec3(dot(V, T), V.y, max(.05, -dot(V, N))));
    float r1 = hash(vec2(cell, vI.y * 1.7)), r2 = hash(vec2(cell + 9.1, vI.y * 2.3)), pane = floor((x - .385) / 1.56);
    float in_ = clamp(hall ? mod(x, 7.8 * scale) / scale : x - .385, 0., 7.8);
    float col = floor(r2 * 3.999), row = hall ? 3. : clamp(floor((vI.y - 1.) / 5.), 0., 7.);
    c = room(in_, h, rd, hall ? mod(cell, 2.) : col, row, scale, px, hall ? 5. : 0.);
    if (hall) { vec2 q = vec2(mod(x + rd.x / rd.z * 4., 2.6) - 1.3, h + rd.y / rd.z * 4. - 5.2 - .7 * hash(vec2(floor((x + rd.x / rd.z * 4.) / 2.6), cell))); c = c * (.55 + .5 * h / H) + vec3(1., .74, .42) * (1.6 * exp(-dot(q, q) * 90.) + .10 * exp(-dot(q, q) * 3.)); }
    /* most rooms are lit, in some only one lamp, a few are asleep */
    float on = lit * (hall ? .9 : r1 < .13 ? .05 : mix(.62, 1.08, r1));
    c = c * (vec3(1., .84, .62) * on * 3.1 + uSky * .10);
    float sun = max(0., dot(N, uSun)) * sunlight(vP, N, 1.);
    /* a curtain that is half closed */
    float cw = hall ? 0. : step(.6, r1) * (.9 + 1.5 * r2), side = r2 > .5 ? in_ : 7.8 - in_, cur = 1. - smoothstep(cw - .03, cw + .03, side), fold = .5 + .5 * sin(in_ * 34. + 1.4 * sin(in_ * 9.));
    vec3 cloth = vec3(.62, .54, .44) * (LAMP * on * (.62 + .46 * fold) * (.7 + .3 * h / H) + (uSky * .30 + uSunCol * sun * .35) * (.55 + .45 * fold));
    c = mix(c, cloth, cur * .9);
    /* every pane hangs a little different, so the mountains break from pane to pane */
    vec3 G = normalize(N + T * (hash(vec2(pane + cell * 5., vI.y)) - .5) * .016 + vec3(0., (hash(vec2(pane + cell * 5., vI.y + 50.)) - .5) * .012, 0.));
    vec3 R = reflect(V, G); float fr = .055 + .945 * pow(1. - max(0., -dot(V, G)), 5.);
    c = c * (1. - fr) * .94 + sky(R, 0.) * (fr + .03) + uSunCol * sun * 26. * pow(max(0., dot(R, uSun)), 900.);
    /* the bronze frames */
    float bar = hall ? max(stripe(x / 1.45, .02), step(H - .3, h)) : max(max(stripe((x - .385) / 1.56, .021), step(H - .10, h)), step(h, .06));
    c = mix(c, vec3(.05, .036, .027) * (uSky * 1.3 + uSunCol * sun * 1.4 + LAMP * on * .35) + sky(R, 4.) * .035, bar);
  } else {
    vec3 a, glow = vec3(0.); float ao = 1., gloss = 0., rough = 5., sun = max(0., dot(N, uSun)); if (sun > 0.) sun *= sunlight(vP, N, 1.);
    if (kind == 0) {
      a = paint(tStone, vec2(vI.z / 2.6, vI.w / 1.1 + vI.y * .37)) * vec3(.62, .60, .575);
      a *= 1. - .45 * stripe(vI.z / 2.4, .004); a *= .92 + .16 * vn(vec2(vI.z * .35, vI.y * 3.));
      ao = .74 + .26 * smoothstep(-.45, .1, vI.w); gloss = .03;
      glow = LAMP * lit * (.30 * a * smoothstep(-.10, -.44, vI.w) + min(1.5, .045 / fwidth(vI.w)) * smoothstep(-.36, -.43, vI.w));
    } else if (kind == 1) {
      a = paint(tPave, vP.xz / 3.6) * vec3(.80, .755, .70);
      ao = .35 + .65 / (1. + .5 * vI.w); glow = LAMP * lit * a * (.85 * exp(-max(0., vO - vI.w) * .85));
      gloss = .05; if (vI.w > 5.5) { a *= .5; glow = vec3(0.); }
    } else if (kind == 2) {
      a = paint(tWood, vec2(vI.z / 2.2, vI.w / 2.2)) * vec3(.86, .66, .50);
      /* a thin line of light under every edge, small lamps in the wood, and the light that comes out of the rooms */
      float line = exp(-abs(vI.w - .30) * 26.); vec2 q = vec2(fract(vI.z / 2.2) - .5, 0.) * 2.2; q.y = vI.w - vO * .5; float spot = exp(-dot(q, q) * 160.), pool = exp(-dot(q, q) * 1.6);
      ao = .35 + .5 * exp(-vI.w * .6);
      glow = LAMP * lit * (line * 2.2 + spot * 5. + a * (.55 * pool + 1.15 * exp(-max(0., vO - vI.w) * .75) + .7 * exp(-max(0., vI.w - .3) * 1.4)));
      if (vI.w > 5.) glow = LAMP * lit * a * .9;
    } else if (kind == 4) { a = vec3(.33, .165, .075) * (.8 + .4 * hash(vec2(floor(vP.x * 9.) + floor(vP.z * 9.), vI.y))); ao = .7; glow = LAMP * lit * .22 * a; }
    else if (kind == 5 || kind == 11) {
      vec2 u = abs(N.x) > abs(N.z) ? vec2(vP.z, vY) : vec2(vP.x, vY); a = paint(tStone, u / vec2(2.4, 1.6) + vI.y * .21) * vec3(.60, .575, .545);
      ao = .62 + .2 * smoothstep(0., .6, vI.w) * smoothstep(3.03, 2.2, vI.w); glow = LAMP * lit * .26 * a * (.6 + .6 * smoothstep(1., 3., vI.w)); gloss = .03;
    } else if (kind == 6 || kind == 10) {
      /* water behind glass with small lamps on its floor. Moving light lines like in a real pool, the sky on the surface */
      bool top = N.y > .5; vec2 w = top ? vP.xz * 1.1 : vec2(vI.z * 1.1, vP.y * 1.6), k = w + .35 * vec2(vn(w * 1.3 + uTime * .22), vn(w * 1.3 - uTime * .19 + 5.));
      float net = pow(1. - abs(2. * vn(k * 1.9 + uTime * .06) - 1.), 7.), low = top ? .55 : clamp(vI.w, 0., 1.), lamp = exp(-pow((fract(vI.z / 2.6) - .5) * 2.6, 2.) * 1.4);
      vec3 deep = mix(vec3(.004, .055, .075), vec3(.03, .20, .21), low);
      a = vec3(.02, .05, .055); ao = .8;
      glow = deep * (.35 + lit * (1.05 + (top ? .3 : 1.5 * lamp * (1. - .7 * low)))) + vec3(.10, .34, .32) * net * (.10 + .55 * lit) * (top ? .6 : .45 + .55 * low);
      vec3 M = top || kind == 10 ? normalize(vec3(.05 * (vn(w * 3. + uTime * .6) - .5), 1., .05 * (vn(w * 3. - uTime * .5 + 9.) - .5))) : N; float f = .03 + .97 * pow(1. - abs(dot(V, M)), 5.);
      glow = glow * (1. - f) + sky(reflect(V, M), top ? 0. : 1.) * f;
      if (!top && kind == 6) { glow = mix(glow, vec3(.30, .55, .55) * (.3 + lit * .8), smoothstep(.90, .925, vI.w) * smoothstep(.955, .93, vI.w)); glow = mix(glow, uSky * .5 + LAMP * lit * .15, smoothstep(.95, .97, vI.w) + stripe(vI.z / 2.6, .005) * .5); }
    } else if (kind == 7) { a = vec3(.05, .03, .018); ao = .9; vec3 R = reflect(V, N); glow = sky(R, 3.) * vec3(.62, .40, .23) * .85 + uSunCol * sun * .35 * vec3(.62, .40, .23) + LAMP * lit * .06; }
    else if (kind == 12) { a = vec3(.075, .056, .042) * (.7 + .6 * vn(vec2(vI.z * 9., vY * 6.))); ao = .7; glow = LAMP * lit * .1 * a; }
    else if (kind == 13) { a = vec3(.66, .62, .55); ao = .7; glow = LAMP * lit * .22 * a; }
    else if (kind == 14) { a = vec3(.1); glow = vec3(1., .72, .42) * lit * 5.; }
    else {
      /* the court: large stone slabs around the tower and the fountain, then lawn */
      vec2 q = vP.xz; float r = length(q * vec2(.82, 1.)), f = length(q - vec2(0., 42.)), edge = min(r - 27., f - 17.), n1 = vn(q * .35), n2 = vn(q * 2.1), n3 = vn(q * 7.);
      vec3 slab = paint(tPave, q / 7.2) * vec3(.44, .405, .37) * (.86 + .28 * n1) * (1. - .45 * max(stripe(q.x / 2.4, .006), stripe(q.y / 1.2, .012))), lawn = mix(vec3(.030, .055, .018), vec3(.075, .105, .035), n2 * .5 + n3 * .5) * (.75 + .5 * n1);
      a = mix(slab, lawn, smoothstep(-.12, .12, edge)); a *= 1. - .5 * exp(-abs(edge) * 5.);
      gloss = .06 * (1. - smoothstep(-.1, .1, edge)); rough = 4.;
      ao = 1. - .7 * exp(-max(0., r - 10.) * .2);
      glow = LAMP * a * (lit * 1.5 * exp(-max(0., r - 11.) * .22) + .5 * exp(-max(0., f - 9.7) * .8));
      float pool = smoothstep(9.75, 9.6, f), rim = smoothstep(.0, .06, .38 - abs(f - 10.));
      a = mix(a, vec3(.30, .28, .25), rim);
      if (pool > 0.) { vec3 M = normalize(vec3(.05 * (vn(q * 1.7 + uTime * .5) - .5), 1., .05 * (vn(q * 1.7 - uTime * .45 + 7.) - .5))), R = reflect(V, M); float fr = .03 + .97 * pow(1. - abs(dot(V, M)), 5.); a = mix(a, vec3(.02, .035, .04), pool); glow = mix(glow, sky(R, 1.) * (fr + .03) + vec3(.012, .06, .07) * (.5 + lit) + vec3(.05, .22, .22) * exp(-abs(f - 9.2) * 1.6) * (.4 + lit), pool); gloss *= 1. - pool; }
    }
    /* light from the whole sky: warm from where the sun goes down, cold from above, a little from the ground */
    vec3 flat_ = normalize(vec3(uSun.x, 0., uSun.z)); vec3 amb = uSky * (.62 + .38 * N.y) + uSunCol * .11 * max(0., .35 + .65 * dot(N, flat_)) * (1. - abs(N.y)) + mix(vec3(.10, .075, .055), vec3(.004, .006, .01), uNight) * max(0., .5 - .5 * N.y);
    c = a * (uSunCol * sun + amb * ao) + glow;
    if (gloss > 0.) { vec3 R = reflect(V, N); c += sky(R, rough) * (gloss + (1. - gloss) * .35 * pow(1. - abs(dot(V, N)), 5.)) * ao; }
  }
  float seen = kind == 9 ? 1. - smoothstep(40., 86., length(vP.xz * vec2(.8, 1.))) : 1.;
  gl_FragColor = leave(c, vF.z, seen * smoothstep(0., .5, vF.w), kind == 9 ? max(vY, uFade.x) : vY);
  if (gl_FragColor.a < .004) discard;
}`;

/** the glass railing: almost nothing from the front, the sky from the side */
export const RAIL_FRAG = /* glsl */ `
${COMMON}
varying vec3 vP, vN; varying vec4 vI, vF; varying float vO, vY;
void main() {
  if (vF.w < .5) discard;
  vec3 N = normalize(vN), V = normalize(vP - uEye); if (dot(N, V) > 0.) N = -N;
  float f = .05 + .95 * pow(1. - abs(dot(V, N)), 5.), joint = 1. - smoothstep(.006, .006 + fwidth(vI.z / 1.5), abs(fract(vI.z / 1.5) - .5)), top = smoothstep(.93, 1., vI.w);
  vec3 c = sky(reflect(V, N), 0.) * (f + .02) + uSky * .012; float a = clamp(f * .8 + .05, 0., 1.);
  c = mix(c, uSky * .10, joint * .35); a = mix(a, .4, joint * .35);
  vec4 o = leave(c / a, vF.z, a * smoothstep(.5, .9, vF.w), vY);
  gl_FragColor = o;
}`;

/** only the depth, seen from the sun */
export const SHADE_VERT = /* glsl */ `
attribute vec4 aInfo; ${MOVE} varying float vS;
void main() { vec4 F = uFloor[int(aInfo.y + .5)]; vS = F.w; gl_Position = projectionMatrix * viewMatrix * vec4(lift(position, F), 1.); }`;
export const SHADE_FRAG = "precision highp float; varying float vS; void main() { if (vS < .5) discard; gl_FragColor = vec4(1.); }";

const LEAF_PLACE = /* glsl */ `
attribute vec4 aAt, aLeaf; attribute vec2 aWho; ${MOVE}
uniform float uTime, uGrow, uHang;
/* one leaf of one plant. Fewer leaves are drawn far away, then each is a little larger */
vec3 place(vec4 F, out vec3 n) {
  float a = aWho.y * 6.2832, s = sin(a), c = cos(a); mat2 r = mat2(c, -s, s, c);
  vec3 q = aLeaf.xyz, e = (position - q) * uGrow;
  if (uHang > .5) { q.xz *= .34 / max(.34, aAt.w); e *= .42 / max(.3, aAt.w); }
  q.xz = r * q.xz; e.xz = r * e.xz; n = normal; n.xz = r * n.xz;
  float w = uTime * 1.1 + aAt.x + aAt.z * .7; q.x += .03 * sin(w + q.y * 3.); e.y += .02 * sin(w * 2.1 + aLeaf.w * 40.);
  return lift(aAt.xyz + (q + e) * aAt.w * smoothstep(.55, 1., F.w), F);
}`;
export const LEAF_VERT = /* glsl */ `
${LEAF_PLACE}
varying vec3 vP, vN, vOut; varying vec4 vF; varying float vSeed, vY, vDeep, vFloor;
void main() {
  vF = uFloor[int(aWho.x + .5)]; vFloor = aWho.x; vP = place(vF, vN); vY = aAt.y; vSeed = aLeaf.w; vDeep = clamp(length(aLeaf.xyz), 0., 1.);
  float a = aWho.y * 6.2832, s = sin(a), c = cos(a); vOut = normalize(aLeaf.xyz * vec3(1., uHang > .5 ? 0. : 1., 1.) + vec3(0., .02, 0.)); vOut.xz = mat2(c, -s, s, c) * vOut.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
export const LEAF_SHADE_VERT = /* glsl */ `
${LEAF_PLACE} varying float vS;
void main() { vec4 F = uFloor[int(aWho.x + .5)]; vS = F.w; vec3 n; gl_Position = projectionMatrix * viewMatrix * vec4(place(F, n), 1.); }`;
export const LEAF_FRAG = /* glsl */ `
${COMMON}
varying vec3 vP, vN, vOut; varying vec4 vF; varying float vSeed, vY, vDeep, vFloor; uniform float uHang;
void main() {
  if (vF.w < .5) discard;
  vec3 V = normalize(vP - uEye), N = normalize(vN); if (dot(N, V) > 0.) N = -N;
  vec3 M = normalize(mix(N, vOut, .55));
  vec3 a = mix(vec3(.020, .040, .013), vec3(.070, .105, .030), vSeed * vSeed); a = mix(a, vec3(.10, .095, .03), step(.94, vSeed));
  float deep = uHang > .5 ? .8 : mix(.22, 1., vDeep * vDeep), s = sunlight(vP, vOut * 2., 2.5);
  float front = max(0., dot(M, uSun)), thru = max(0., dot(-N, uSun)) * .6 + pow(max(0., dot(V, uSun)), 4.) * .8;
  vec3 c = a * (uSunCol * s * (front * 1.15 + thru * vec3(.9, 1.1, .35)) + uSky * (.55 + .45 * M.y) * deep);
  /* warm light of the rooms behind the hedge, the sky on the wax of the leaves */
  c += a * LAMP * vF.y * (vFloor < .5 ? .15 : .55) * (.4 + .6 * vDeep);
  c += sky(reflect(V, N), 4.) * (.012 + .10 * pow(1. - abs(dot(V, N)), 4.)) * deep;
  float seen = vFloor < .5 ? 1. - smoothstep(58., 86., length(vP.xz * vec2(.86, 1.))) : 1.;
  gl_FragColor = leave(c, vF.z, seen * smoothstep(.5, .8, vF.w), vY);
  if (gl_FragColor.a < .02) discard;
}`;
