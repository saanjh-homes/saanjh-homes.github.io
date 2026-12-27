import * as THREE from "three";

const [A, B, R] = [18.6, 10.2, 7.2];
const N = 176;
/** outline of the glass line with equal steps, and its outward direction. Starts on the garden side, like in the Blender model */
function outline() {
  const raw: number[][] = [];
  const arc = (cx: number, cy: number, t0: number) => {
    for (let i = 0; i < 60; i++) {
      const t = t0 + ((Math.PI / 2) * i) / 60;
      raw.push([cx + R * Math.cos(t), cy + R * Math.sin(t), Math.cos(t), Math.sin(t)]);
    }
  };
  const line = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number) => {
    for (let i = 0; i < 60; i++) raw.push([x0 + ((x1 - x0) * i) / 60, y0 + ((y1 - y0) * i) / 60, nx, ny]);
  };
  line(-(A - R), -B, A - R, -B, 0, -1);
  arc(A - R, -(B - R), -Math.PI / 2);
  line(A, -(B - R), A, B - R, 1, 0);
  arc(A - R, B - R, 0);
  line(A - R, B, -(A - R), B, 0, 1);
  arc(-(A - R), B - R, Math.PI / 2);
  line(-A, B - R, -A, -(B - R), -1, 0);
  arc(-(A - R), -(B - R), Math.PI);
  const len = [0];
  for (let i = 1; i <= raw.length; i++) len.push(len[i - 1] + Math.hypot(raw[i % raw.length][0] - raw[i - 1][0], raw[i % raw.length][1] - raw[i - 1][1]));
  const total = len[raw.length];
  return Array.from({ length: N }, (_, k) => {
    const s = (total * k) / N;
    let i = 0;
    while (len[i + 1] < s) i++;
    return { p: raw[i], t: (s / total) * 2 * Math.PI };
  });
}
/** how far the terrace reaches out: the same waves as in the Blender model */
const reach = (t: number, f: number) => 2.7 + 1.3 * Math.sin(3 * t + f * 0.25) + 0.42 * Math.sin(5 * t - f * 0.4 + 1);

/** The floors under the opened home, so that it still stands on its tower. Simple shapes in the same light. */
export function floorsBelow(shared: Record<string, THREE.IUniform>) {
  const line = outline();
  const [pos, nor, kind, uv, index]: number[][] = [[], [], [], [], []];
  /** a band round the tower between two rings */
  const band = (a: (i: number) => number[], b: (i: number) => number[], n: (i: number) => number[], k: number, f: number) => {
    const s = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const j = i % N;
      for (const [q, v] of [[a(j), 0], [b(j), 1]] as [number[], number][]) {
        pos.push(q[0], q[2], -q[1]);
        const m = n(j);
        nor.push(m[0], m[2], -m[1]);
        kind.push(k, f);
        uv.push(i / N, v);
      }
      if (i < N) index.push(s + i * 2, s + i * 2 + 1, s + i * 2 + 3, s + i * 2, s + i * 2 + 3, s + i * 2 + 2);
    }
  };
  for (let k = 1; k <= 11; k++) {
    const f = 18 - k;
    const z = -k * 3.45;
    const at = (i: number, d: number, h: number) => {
      const [x, y, nx, ny] = line[i].p;
      return [x + nx * d, y + ny * d, z + h];
    };
    const out = (i: number) => reach(line[i].t, f);
    const side = (i: number) => [line[i].p[2], line[i].p[3], 0];
    band((i) => at(i, out(i), -0.4), (i) => at(i, out(i), 0.17), side, 0, f);
    band((i) => at(i, out(i), 0.17), (i) => at(i, -0.2, 0.02), () => [0, 0, 1], 1, f);
    band((i) => at(i, 0, 0), (i) => at(i, 0, 3.05), side, 2, f);
    band((i) => at(i, 0, 3.05), (i) => at(i, reach(line[i].t, f + 1), 3.05), () => [0, 0, -1], 3, f);
    band((i) => at(i, out(i) - 0.13, 0.17), (i) => at(i, out(i) - 0.13, 1.1), side, 4, f);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 2));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: { ...shared },
    vertexShader: "in vec2 aKind; out vec2 vUv, vK; out vec3 vN, vP; void main() { vUv = uv; vK = aKind; vN = normal; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `precision highp float; in vec2 vUv, vK; in vec3 vN, vP; uniform vec3 uSky, uLamp, uSun0, uSun1, uSun2, uDir, uGainOut; out vec4 o;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  int k = int(vK.x + .5); vec3 sun = uSun0 + uSun1 + uSun2; float d = max(dot(normalize(vN), normalize(uDir)), 0.), px = fwidth(vUv.y);
  vec3 c; float open_ = k == 1 ? mix(.50, .10, smoothstep(0., .9, vUv.y)) : k == 3 ? .08 : .52;
  if (k == 4) { if (vUv.y < 1. - max(.07, px * 1.3)) discard; c = vec3(.13, .085, .055) * (uSky + sun * .12); }   // only the bronze rail, the glass is clear
  else if (k == 2) {
    float bay = vUv.x * 74., room = floor(bay / 3.); float frame = step(.94, fract(bay)); float h = hash(vec2(room, vK.y)); float lit = step(.34, h) * (.35 + .65 * hash(vec2(room, vK.y + 3.)));
    float warm = lit * mix(.35, 1., smoothstep(.0, .9, vUv.y)) * (1. - frame);
    c = uSky * vec3(.10, .12, .13) * (1. - frame * .6) + sun * d * .05 + uLamp * vec3(1.25, .78, .40) * warm * .62;
  } else {
    vec3 a = k == 1 ? vec3(.27, .24, .20) : k == 3 ? vec3(.30, .20, .12) : vec3(.50, .45, .38);
    c = a * (uSky * open_ + sun * d * .30 * (k == 1 ? step(.0, 1. - vUv.y * 1.6) : 1.));
    float edge = k == 1 ? smoothstep(.5, 1., vUv.y) : k == 3 ? 1. - smoothstep(0., .7, vUv.y) : 0.; c += a * uLamp * vec3(1., .66, .36) * edge * .30;
    // planted edges that hang over the front, and the thin line of light under every slab, as on the real tower
    float bed = smoothstep(.46, .60, vn(vec2(vUv.x * 34., vK.y * 7.3))), leaf = hash(floor(vec2(vUv.x * 2600., vUv.y * 9. + vK.y * 31.)));
    vec3 green = mix(vec3(.014, .026, .009), vec3(.040, .064, .022), leaf) * (uSky * .9 + sun * .22 + uLamp * vec3(.20, .13, .06));
    if (k == 1) c = mix(c, green, bed * smoothstep(.20, .11 - leaf * .05, vUv.y));
    if (k == 0) { float hang = vn(vec2(vUv.x * 520., vK.y * 3.)) * .8 + leaf * .25; c = mix(c, green, bed * step(1. - vUv.y, hang)); float wide = max(.12, px * 1.8); c += uLamp * vec3(1., .60, .27) * smoothstep(wide, 0., vUv.y) * 1.2 * .12 / wide * (1. - bed * .5); }   // never thinner than a pixel, else the light breaks into dashes
  }
  o = vec4(c * uGainOut.x, 1.);
}`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

/** Service rooms behind the walls (lifts, shafts, small bathrooms): from above they are one calm, closed block, as in an architect's plan. */
const CORE = [[-18.54, -14.4, -4.4, -1.6], [-14.4, -12.4, -4.4, -1.6], [-12.4, -6.2, -3.8, -1.6], [-4.6, 4.6, -3.8, 1.3], [4.6, 8, -3.8, 1.3], [8, 12.2, -3.8, -2.2]];
export function coreCap(shared: Record<string, THREE.IUniform>) {
  const pos = CORE.flatMap(([a, b, c, d]) => [a, 0, -c, b, 0, -c, b, 0, -d, a, 0, -c, b, 0, -d, a, 0, -d]);
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.ShaderMaterial({
    uniforms: { uCap: shared.uCap },
    vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform vec3 uCap; void main() { gl_FragColor = vec4(uCap * 1.35, 1.); }",
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const cap = new THREE.Mesh(g, m);
  cap.frustumCulled = false;
  return cap;
}
