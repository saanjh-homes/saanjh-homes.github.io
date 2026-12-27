import * as THREE from "three";

/** Quiet life in the view: a few gulls in front of the terrace and two sailing boats far out on the lake. */
export function lifeOutside(shared: Record<string, THREE.IUniform>, small: boolean) {
  const group = new THREE.Group();
  const mat = (vertexShader: string, fragmentShader: string) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, toneMapped: false, transparent: true, depthWrite: false, uniforms: { ...shared }, vertexShader, fragmentShader });

  // ---------- gulls: body and two wings that bend, on wide slow circles
  const wing = [0, 0, 0.16, 0, 0, -0.14, 0.42, 0, 0.1, 0.42, 0, -0.16, 0.98, 0, -0.1, 1.0, 0, -0.18];
  const pos: number[] = [];
  const add = (...p: number[][]) => p.forEach((q) => pos.push(...q));
  for (const s of [1, -1]) {
    const v = (i: number) => [wing[i * 3] * s, 0, wing[i * 3 + 2]];
    add(v(0), v(1), v(2), v(1), v(3), v(2), v(2), v(3), v(4), v(3), v(5), v(4));
  }
  add([0.05, 0.01, 0.28], [-0.05, 0.01, 0.28], [0, 0.01, -0.3]);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const n = small ? 5 : 9;
  const seed = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) seed[i] = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
  g.instanceCount = n;
  const gulls = new THREE.Mesh(
    g,
    mat(
      /* glsl */ `in vec4 aSeed; uniform float uTime; out float vUp; out float vFar;
void main() {
  float r = mix(26., 60., aSeed.x), w = (aSeed.y > .5 ? 1. : -1.) * mix(.055, .085, aSeed.z), a = aSeed.w * 6.283 + uTime * w;
  vec3 c = vec3(mix(-34., 46., aSeed.y), mix(-9., 13., aSeed.z), -mix(74., 150., aSeed.x)); c += vec3(cos(a) * r, sin(uTime * .21 + aSeed.x * 9.) * 1.6, sin(a) * r * .55);
  float beat = uTime * mix(5.5, 7.5, aSeed.x) + aSeed.w * 20., glide = smoothstep(-.25, .55, sin(uTime * .33 + aSeed.z * 17.)); float flap = mix(sin(beat) * .75, .16 + sin(uTime * 1.1 + aSeed.x * 6.) * .05, glide);
  vec3 p = position; float x = abs(p.x); p.y += sin(flap) * x * 1. + flap * x * x * .35; p.x *= cos(flap * .8); vUp = p.y; p *= .78;
  vec2 d = normalize(vec2(-sin(a) * sign(w), cos(a) * .55 * sign(w))); float bank = .35 * sign(w); p.xy = mat2(cos(bank), sin(bank), -sin(bank), cos(bank)) * p.xy;
  vec3 f = vec3(d.x, 0., d.y), s = vec3(-d.y, 0., d.x); vFar = length(c); gl_Position = projectionMatrix * viewMatrix * vec4(c + s * p.x + vec3(0, 1, 0) * p.y + f * p.z, 1.);
}`,
      /* glsl */ `precision highp float; in float vUp, vFar; uniform vec3 uSky, uSun0, uSun1, uSun2, uGainOut; out vec4 o; void main() { vec3 s = uSun0 + uSun1 + uSun2; float day = clamp(dot(uSky, vec3(1.)) * 1.2, 0., 1.); o = vec4((vec3(.34, .33, .33) * uSky * .8 + s * .05 * step(0., vUp)) * uGainOut.x, .9 * day); }`,
    ),
  );
  // ---------- sailing boats
  const b: number[] = [];
  const kind: number[] = [];
  const tri = (k: number, ...p: number[][]) => p.forEach((q) => { b.push(...q); kind.push(k); });
  tri(0, [-4.6, 0.9, 0], [4.8, 1.1, 0], [3.6, -0.1, 0], [-4.6, 0.9, 0], [3.6, -0.1, 0], [-3.9, -0.1, 0]);
  tri(1, [0.1, 1.7, 0], [0.1, 13.2, 0], [-4.3, 1.9, 0]);
  tri(2, [0.45, 11.6, 0], [0.45, 1.6, 0], [4.5, 1.3, 0]);
  tri(3, [-0.35, 13.0, 0.1], [0.35, 13.0, 0.1], [0, 13.7, 0.1]);
  tri(4, [-4.4, -0.1, 0], [4.6, -0.1, 0], [0.4, -11.5, 0]);
  const bg = new THREE.InstancedBufferGeometry();
  bg.setAttribute("position", new THREE.Float32BufferAttribute(b, 3));
  bg.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1));
  bg.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array([-230, 760, 1, 2.1, 330, 1040, -1, 1.7, 70, 1500, 1, 1.3]), 4));
  bg.instanceCount = 3;
  const boats = new THREE.Mesh(
    bg,
    mat(
      /* glsl */ `in float aKind; in vec4 aAt; uniform float uTime; out float vK; out vec2 vP; out float vFar, vShow;
void main() { float way = mod(uTime * aAt.w + 90., 420.); vShow = smoothstep(0., 25., way) * smoothstep(420., 395., way); vK = aKind; vec3 p = position; p.x *= aAt.z; float roll = sin(uTime * .7 + aAt.x) * .035; p.x += p.y * roll; vP = position.xy; if (aKind > 3.5) p.x += sin(p.y * 1.9 + uTime * 1.8) * .7; vFar = aAt.y; vec3 c = vec3(aAt.x + aAt.z * (way - 90.), -112.2, -aAt.y); gl_Position = projectionMatrix * viewMatrix * vec4(c + p * 1.25, 1.); }`,
      /* glsl */ `precision highp float; in float vK, vFar, vShow; in vec2 vP; uniform vec3 uSky, uSun0, uSun1, uSun2, uGainOut; uniform float uLampOn; out vec4 o; void main() { vec3 s = uSun0 + uSun1 + uSun2; float day = clamp(dot(uSky, vec3(1.)) * .8, 0., 1.); int k = int(vK + .5); float air = exp(-vFar / 2600.);
vec3 c = k == 0 ? vec3(.10, .11, .13) * uSky : k < 3 ? vec3(.80, .78, .74) * (uSky * .85 + s * .07) : vec3(0.); float a = k < 3 ? .92 * air * max(day, .25) : 0.; if (k == 3) { c = vec3(3.2, 2.2, 1.1) * uLampOn; a = uLampOn; } if (k == 4) { c = vec3(.5, .5, .5) * uSky * .7; a = .20 * day * air * smoothstep(-11.5, 0., vP.y); } o = vec4(c * uGainOut.x, a * vShow); }`,
    ),
  );
  for (const m of [gulls, boats]) {
    m.frustumCulled = false;
    m.renderOrder = 6;
    group.add(m);
  }
  return group;
}
