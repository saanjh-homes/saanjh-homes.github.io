/** Where the sun and the moon are, worked out from the visitor's place and time. No library needed. */
const RAD = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);

/** Height of the sun above the horizon in degrees, and whether it is still climbing. */
export function sunAt(date: Date, lat: number, lon: number) {
  const d = (date.getTime() - J2000) / 864e5;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const dec = Math.asin(Math.sin(e) * Math.sin(l));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  let h = (gmst * 15 + lon) * RAD - ra;
  h = Math.atan2(Math.sin(h), Math.cos(h));
  const alt = Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(h));
  return { alt: alt / RAD, rising: h < 0 };
}

/** Lit part of the Moon, 0 = new, 1 = full, and whether it is growing. */
export function moonPhase(date: Date) {
  const age = (((date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530588853 + 29.530588853) % 29.530588853;
  const p = age / 29.530588853;
  return { lit: (1 - Math.cos(p * 2 * Math.PI)) / 2, growing: p < 0.5 };
}

/** Sunrise and sunset as local hours (0 to 24), or null in the polar day or night. */
export function sunTimes(date: Date, lat: number, lon: number, offsetHours: number) {
  const local = new Date(date.getTime() + offsetHours * 36e5);
  const start = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - offsetHours * 36e5;
  const alt = (h: number) => sunAt(new Date(start + h * 36e5), lat, lon).alt + 0.833;
  let rise: number | null = null;
  let set: number | null = null;
  for (let h = 0; h < 24; h += 0.25) {
    const a = alt(h);
    const b = alt(h + 0.25);
    if (a < 0 && b >= 0) rise = h + (0.25 * -a) / (b - a);
    if (a >= 0 && b < 0) set = h + (0.25 * a) / (a - b);
  }
  return rise !== null && set !== null ? { rise, set } : null;
}

export const clock = (h: number) => {
  const m = Math.floor((((h % 24) + 24) % 24) * 60 + 1e-6);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
