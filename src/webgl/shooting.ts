/** One shooting star in every ten seconds of a clear night, at a random moment (Jay, 31 December 2026). Used by the homepage picture and by the view from the homes. */
const EVERY = 10;
/** seconds from its first light to the end of its way. The long tail follows and needs the same speed to pass */
const TRAVEL = 1.25;
/** how long the tail is, as a part of the whole way */
export const TAIL = 0.74;

const all = new Set<Shooting>();

export class Shooting {
  private clock = 0;
  private at = this.pick();
  private t = -1;
  private hold = 0;
  /** the head has come so far, in parts of its way. Above 1 only the tail is left. -1 = no star */
  run = -1;

  constructor() {
    all.add(this);
  }
  /** never at the end of its ten seconds: one star is gone, with its tail, before the next one comes */
  private pick() {
    return 0.5 + Math.random() * (EVERY - 3);
  }
  /** clear = 0 to 1, how well the stars can be seen. Answers true at the moment a new star begins: then it needs a place */
  tick(dt: number, clear: number) {
    // the time runs only while the night is on the screen
    if (clear >= 0.5) this.clock += dt;
    if (this.t >= 0) {
      this.t += dt;
      this.run = this.t / TRAVEL;
      if (this.hold > 0) this.run = this.hold;
      else if (this.run > 1 + TAIL) this.t = this.run = -1;
      return false;
    }
    if (clear < 0.5) return false;
    if (this.at >= 0 && this.clock >= this.at) {
      this.at = -1;
      this.t = this.run = 0;
      return true;
    }
    if (this.clock >= EVERY) {
      this.clock %= EVERY;
      this.at = this.pick();
    }
    return false;
  }
  /** for tests: the next star comes at once. hold = it stops at this part of its way, until the next call */
  now(hold = 0) {
    this.hold = hold;
    this.t = this.run = -1;
    this.at = this.clock;
  }
  dispose() {
    all.delete(this);
  }
}

/**
 * The light of the star at one point. along = place on the way (0 to 1), off = distance from the way in points of the screen, run = how far the head is.
 * The tail gets thinner and weaker with the time since the head passed.
 */
export const SHOOTING = /* glsl */ `
vec3 shooting(float along, float off, float side, float run) {
  float behind = run - along; if (behind < -.02 || along < -.02 || along > 1.02) return vec3(0.);
  float k = clamp(1. - behind / ${TAIL.toFixed(3)}, 0., 1.) * step(0., behind), w = mix(.55, 1.25, k * k);
  // it lights up softly, is brightest shortly before its end, and goes out
  float life = smoothstep(0., .16, along) * smoothstep(1.02, .86, along), head = smoothstep(0., .12, run) * smoothstep(1.04, .92, run);
  float line = exp(-off * off / (w * w)) + .16 * exp(-off * off / (w * w * 14.));
  float r2 = off * off + side * side;
  return mix(vec3(.55, .74, 1.), vec3(1., .97, .90), k * k) * line * k * k * life * 1.15 + vec3(1., .98, .93) * head * (1.5 * exp(-r2 / 3.2) + .16 * exp(-r2 / 60.));
}
`;

if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") Object.assign(window, { shootingStar: (hold?: number) => all.forEach((s) => s.now(hold)) });
