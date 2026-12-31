/** How much faster than a real walk the visitor goes: the walk to the lake on the homepage, the parking and the gym (2 since the feedback of 28 December) */
export const HURRY = 2;
/** The full tour of a home on /residence goes a little slower: there the visitor looks at every room (feedback of 31 December) */
export const TOUR = 1.5;
/** the scroll in pixels for one second of walking */
export const perSecond = () => (window.innerWidth < 760 ? 72 : 110);

const hold = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** A value that has a speed, like a person: it starts softly, is never faster than allowed and slows down before it arrives. */
export type Soft = { v: number; speed: number };
export function glide(s: Soft, to: number, calm: number, max: number, push: number, dt: number) {
  const w = 2 / calm;
  const x = w * dt;
  const d = hold(s.v - to, -max * calm, max * calm);
  let speed = (s.speed - w * (s.speed + w * d) * dt) / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  // getting faster takes its time, slowing down is free
  if (Math.abs(speed) > Math.abs(s.speed) || speed * s.speed < 0) speed = hold(speed, s.speed - push * dt, s.speed + push * dt);
  const next = s.v + speed * dt;
  if ((to - s.v) * (to - next) <= 0) {
    s.v = to;
    s.speed = 0;
  } else {
    s.v = next;
    s.speed = speed;
  }
  return s.v;
}

type Walk = { time: number; marks: { id: string; at: number; say: number }[] };
/** the length of a walk and its stops in seconds of the visitor. Worked out once, so the page knows it before the 3D is there */
export function timed(make: () => Walk) {
  let known: Walk | null = null;
  return () => {
    if (known) return known;
    const [w, k] = [make(), HURRY / 2];
    return (known = { time: w.time / k, marks: w.marks.map((m) => ({ id: m.id, at: m.at / k, say: m.say / k })) });
  };
}
