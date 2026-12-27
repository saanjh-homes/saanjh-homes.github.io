import * as THREE from "three";

/** Rain and snow around the home. The drops fall outside the terrace only, so the rooms stay dry, and the walls hide them. */
export function falling(shared: Record<string, THREE.IUniform>, small: boolean) {
  const group = new THREE.Group();
  const quad = new THREE.PlaneGeometry(1, 1);
  const layer = (n: number, vert: string, frag: string) => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.abs(Math.sin(i * 78.233 + 1.7) * 43758.5453) % 1;
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
    g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, toneMapped: false, transparent: true, depthWrite: false, uniforms: { ...shared }, vertexShader: PLACE + vert, fragmentShader: `precision highp float; out vec4 o;\n${frag}` }));
    m.frustumCulled = false;
    m.renderOrder = 7; // behind the window glass
    m.visible = false;
    group.add(m);
    return m;
  };
  const rain = layer(small ? 2400 : 7000, RAIN_VERT, RAIN_FRAG);
  const snow = layer(small ? 2200 : 6000, SNOW_VERT, SNOW_FRAG);
  return {
    group,
    show(r: number, s: number) {
      rain.visible = r > 0.01;
      snow.visible = s > 0.01;
    },
  };
}

/* one drop: it lives in a box of air that goes with the visitor. Over the home and its terrace there is none */
const PLACE = /* glsl */ `in vec4 aSeed; uniform float uTime, uRain, uSnow; out vec2 vQ; out float vA;
vec3 place(vec4 s, float fall, vec3 drift) {
  vec3 box = vec3(38., 17., 38.), p = s.xyz * box + drift; p.y -= uTime * fall * (.85 + .3 * s.w);
  return mod(p - cameraPosition + box * .5, box) - box * .5 + cameraPosition;
}
float open(vec3 c) { vec2 q = pow(abs(c.xz) / vec2(23.1, 14.7), vec2(4.6)); return step(1., q.x + q.y) * smoothstep(19., 14., max(abs(c.x - cameraPosition.x), abs(c.z - cameraPosition.z))); }`;
const RAIN_VERT = /* glsl */ `out float vTone; uniform float uLampOn;
void main() {
  vec3 c = place(aSeed, 9.5, vec3(0.)), v = normalize(vec3(.07, -1., .03)); float d = distance(c, cameraPosition), len = .34 + .3 * aSeed.w;
  vec3 s = normalize(cross(v, normalize(cameraPosition - c))); vQ = position.xy * 2.;
  // against the bright sky a drop is darker, against the ground it is brighter
  vTone = mix(1.7, .60, smoothstep(-.10, .03, (c.y - cameraPosition.y) / d) * (1. - smoothstep(.36, .8, uLampOn)));
  vA = open(c) * uRain * smoothstep(.6, 2.2, d) * mix(.78, .44, smoothstep(5., 20., d)) * step(aSeed.w, .25 + uRain);
  gl_Position = projectionMatrix * viewMatrix * vec4(c + v * position.y * len + s * position.x * max(.0042, d * .0013), 1.);
}`;
const RAIN_FRAG = /* glsl */ `in vec2 vQ; in float vA, vTone; uniform vec3 uOver; uniform float uFlash, uLampOn; void main() { float a = (1. - vQ.x * vQ.x) * (1. - abs(vQ.y)) * vA; o = vec4(uOver * (vTone + uFlash * 3.) + vec3(.085, .06, .035) * uLampOn, a); }`;
const SNOW_VERT = /* glsl */ `
void main() {
  float a = aSeed.w * 40.; vec3 c = place(aSeed, .95, vec3(sin(uTime * .7 + a) * .5 + sin(uTime * .31 + a * 2.) * .9, 0., cos(uTime * .6 + a * 1.3) * .5));
  float d = distance(c, cameraPosition), r = mix(.009, .022, aSeed.w) + d * .0010; vec4 p = viewMatrix * vec4(c, 1.); p.xy += position.xy * r * 2.; vQ = position.xy * 2.;
  vA = open(c) * uSnow * smoothstep(.5, 1.8, d) * mix(.95, .55, smoothstep(6., 20., d)); gl_Position = projectionMatrix * p;
}`;
const SNOW_FRAG = /* glsl */ `in vec2 vQ; in float vA; uniform vec3 uOver; uniform float uLampOn; void main() { float a = smoothstep(1., .25, length(vQ)) * vA; o = vec4(uOver * 1.55 + vec3(.16, .11, .06) * uLampOn, a); }`;
