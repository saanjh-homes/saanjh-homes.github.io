import type { Kind } from "@/lib/weather";

export const LOOKS = ["morning", "afternoon", "sunset", "blue", "night", "rain", "storm", "snow"] as const;
export type Look = (typeof LOOKS)[number];
export type Weights = Record<Look, number>;

/** Everything the scene needs to know for one moment. All numbers glide, nothing jumps. */
export type Mood = {
  looks: Weights;
  /** 1 = wet and winter pictures shown in night light */
  dusk: number;
  /** evening lamps, floor after floor */
  lights: number;
  stars: number;
  moon: number;
  clouds: number;
  rain: number;
  snow: number;
  storm: number;
  fog: number;
  /** 0 = night fog lit by lamps, 1 = grey day fog */
  fogTone: number;
  haze: number;
  wind: number;
  dim: number;
  pick: number;
  zoom: number;
};

export type SunDay = { rise: number; set: number };

const ss = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const none = (): Weights => ({ morning: 0, afternoon: 0, sunset: 0, blue: 0, night: 0, rain: 0, storm: 0, snow: 0 });

/** The light for an hour of the day, between the real sunrise and sunset of the place. */
export function lightAt(hour: number, day: SunDay) {
  const { rise, set } = day;
  const mid = (rise + set) / 2;
  let h = ((hour - mid + 12) % 24 + 24) % 24 + mid - 12;
  if (h < rise - 6) h += 24;
  const len = set - rise;
  const up = ss(rise - 1.5, rise - 0.7, h); // night to blue
  const am = ss(rise - 0.35, rise + 0.7, h); // blue to morning
  const pm = ss(rise + len * 0.4, rise + len * 0.58, h); // morning to afternoon
  const go = ss(set - Math.min(1.9, len * 0.24), set - 0.35, h); // afternoon to sunset
  const bl = ss(set + 0.05, set + 0.65, h); // sunset to blue
  const ni = ss(set + 0.95, set + 1.9, h); // blue to night
  const w = none();
  if (h < mid) {
    w.night = 1 - up;
    w.blue = up * (1 - am);
    w.morning = up * am * (1 - pm);
    w.afternoon = up * am * pm;
  } else {
    w.morning = 1 - pm;
    w.afternoon = pm * (1 - go);
    w.sunset = pm * go * (1 - bl);
    w.blue = pm * go * bl * (1 - ni);
    w.night = pm * go * bl * ni;
  }
  const dark = h < mid ? 1 - ss(rise - 0.9, rise + 0.3, h) : ss(set - 0.2, set + 1.1, h);
  return { looks: w, dark, lights: h < mid ? 1 - ss(rise - 0.8, rise + 0.2, h) : ss(set - 0.5, set + 0.7, h) };
}

export const partOfDay = (hour: number, day: SunDay) => {
  const w = lightAt(hour, day).looks;
  const best = (["morning", "afternoon", "sunset", "blue", "night"] as const).reduce((a, b) => (w[b] > w[a] ? b : a));
  const mid = (day.rise + day.set) / 2;
  if (best === "blue") return ((hour - mid + 24) % 24) < 12 ? "Blue hour" : "First light";
  return { morning: "Morning", afternoon: "Afternoon", sunset: "Sunset", night: "Night" }[best];
};

export type Conditions = { kind: Kind; wind: number; clouds: number; power: number };

export function moodFor(hour: number, day: SunDay, c: Conditions, amount = 1): Mood {
  const l = lightAt(hour, day);
  const looks = { ...l.looks };
  const wet: Partial<Weights> = { cloudy: { rain: 1.14 }, rain: { rain: 1 }, storm: { storm: 1 }, lightning: { storm: 1.1 }, snow: { snow: 1 }, fog: { rain: 1.2 }, clear: {} }[c.kind];
  const w = c.kind === "clear" ? 0 : amount;
  for (const k of Object.keys(looks) as Look[]) looks[k] = looks[k] * (1 - w) + (wet[k] ?? 0) * w;
  const clear = 1 - w;
  const night = l.looks.night + l.looks.blue * 0.35;
  return {
    looks,
    dusk: l.dark * w,
    lights: l.lights * clear * (1 - l.looks.night * 0.55),
    stars: night * clear * (1 - c.clouds * 0.7),
    moon: night * clear * (1 - c.clouds * 0.5),
    clouds: 0.35 + 0.65 * w,
    rain: (c.kind === "rain" || c.kind === "storm" ? c.power : 0) * amount,
    snow: (c.kind === "snow" ? c.power : 0) * amount,
    storm: (c.kind === "storm" || c.kind === "lightning" ? 1 : 0) * amount,
    fog: Math.max(l.looks.night * 0.95 * clear, l.looks.morning * 0.10 * clear, c.kind === "fog" ? 1.1 * amount : 0, c.kind === "rain" || c.kind === "storm" ? 0.12 * amount : 0),
    fogTone: Math.max(l.looks.morning, w * (1 - l.dark * 0.85)),
    haze: c.kind === "fog" ? amount : c.kind === "snow" ? 0.10 * amount : c.kind === "rain" ? 0.16 * amount : c.kind === "storm" ? 0.10 * amount : 0,
    wind: Math.min(1, Math.max(0.12, c.wind / 45)),
    dim: 0,
    pick: 0,
    zoom: 1,
  };
}
