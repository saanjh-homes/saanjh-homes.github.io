"use client";
import { journey } from "./journey";
import { createStore } from "./store";
import { clock, moonPhase, sunTimes } from "./sun";
import { browserReport } from "./openMeteo";
import { CALM, type Kind, type Report } from "./weather";
import { GROUPS, groupOf } from "@/data/floors";
import { lightAt, moodFor, partOfDay, type Mood, type SunDay } from "@/webgl/looks";
import type { LivingScene } from "@/webgl/LivingScene";

export type Mode = "live" | "day" | "fog" | "weather" | "floors";

/** What the interface shows. */
export const ui = createStore({
  report: CALM as Report,
  /** true once the first answer about the weather is there, good or bad */
  known: false,
  asking: false,
  /** the visitor said no to the exact position */
  refused: false,
  minute: "",
  sunset: false,
  panel: false,
  calm: false,
  ready: false,
  webgl: true,
  tone: "light" as "light" | "dark",
  mode: "live" as Mode,
  part: "Sunset",
  tryKind: "rain" as Kind,
  tryNight: false,
  floor: 18,
  group: 3,
});

const DEFAULT_DAY: SunDay = { rise: 7.5, set: 17.5 };
type Choice = { light: "auto" | "morning" | "afternoon" | "evening" | "night"; weather: "auto" | Kind };
/** wind that belongs to a kind of weather, km/h */
const WIND: Record<Kind, number> = { clear: 14, cloudy: 20, rain: 22, storm: 42, lightning: 30, snow: 10, fog: 6 };

/**
 * Decides what the scene shows: the visitor's real weather and hour, or what the section on screen asks for.
 * Sections write into it, the scene reads from it once per frame.
 */
class Director {
  scene: LivingScene | null = null;
  day: SunDay = DEFAULT_DAY;
  /** how far each section is scrolled, 0 to 1 */
  dayProgress = 0;
  /** hour shown now, also read by the sun path */
  hour = 17;
  /** what the visitor has picked himself, instead of his real hour and weather */
  private pick: Choice = { light: "auto", weather: "auto" };
  private hover = 0;
  private scrollFloor = 1;
  private leave = 0;

  localHour() {
    const { offset } = ui.get().report;
    const d = new Date(Date.now() + offset * 36e5);
    return d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  }

  attach(scene: LivingScene | null) {
    this.scene = scene;
    const m = moonPhase(new Date());
    scene?.setMoon(m.lit, m.growing);
  }

  setReport(report: Report) {
    this.day = sunTimes(new Date(), report.lat, report.lon, report.offset) ?? DEFAULT_DAY;
    ui.set({ report, known: true, asking: false });
    this.tick();
  }

  setMode(mode: Mode) {
    ui.set({ mode });
  }

  private showing(sunset: boolean) {
    return sunset ? this.day.set - 0.1 : this.localHour();
  }
  choose(light: Choice["light"], weather: Choice["weather"]) {
    if (this.pick.light === light && this.pick.weather === weather) return;
    this.pick = { light, weather };
    // a choice of his own ends the look at the sunset
    if (light !== "auto" || weather !== "auto") ui.set({ sunset: false });
  }
  private hourOf(light: Exclude<Choice["light"], "auto">) {
    const { rise, set } = this.day;
    return { morning: rise + (set - rise) * 0.24, afternoon: rise + (set - rise) * 0.64, evening: set - 0.12, night: set + 4 }[light];
  }

  /** One day in the scroll: a slow start, more room for the evening. Pairs of [progress, hour]. */
  private stops(): [number, number][] {
    const { rise, set } = this.day;
    const len = set - rise;
    return [
      [0, rise + Math.min(1.4, len * 0.2)],
      [0.06, rise + Math.min(1.6, len * 0.24)],
      [0.27, rise + len * 0.62],
      [0.33, rise + len * 0.68],
      [0.53, set - 0.22],
      [0.58, set - 0.08],
      [0.75, set + 0.72],
      [0.8, set + 0.88],
      [1, set + 4],
    ];
  }
  hourAt(p: number) {
    const s = this.stops();
    const i = Math.max(1, s.findIndex(([q]) => q >= p));
    const [[p0, h0], [p1, h1]] = [s[i - 1], s[i]];
    return h0 + ((h1 - h0) * (Math.min(1, Math.max(0, p)) - p0)) / (p1 - p0);
  }

  setScrollFloor(f: number) {
    this.scrollFloor = f;
    if (!this.hover) this.show(f);
  }
  setHoverFloor(f: number) {
    this.hover = f;
    this.show(f || this.scrollFloor);
  }
  setLeave(v: number) {
    this.leave = v;
  }
  private show(f: number) {
    const floor = Math.min(40, Math.max(1, Math.round(f)));
    ui.set({ floor, group: groupOf(floor) });
  }

  /** once a second is enough for the clock */
  tick() {
    ui.set({ minute: clock(ui.get().sunset ? this.day.set : this.localHour()) });
  }

  mood(): Mood {
    const s = ui.get();
    const { report } = s;
    const wind = report.wind;
    let m: Mood;
    if (s.mode === "live") {
      const { light, weather } = this.pick;
      this.hour = light === "auto" ? this.showing(s.sunset) : this.hourOf(light);
      const sky = weather === "auto" ? report : { kind: weather, wind: WIND[weather], clouds: weather === "clear" ? 0 : 0.1, power: weather === "storm" ? 1 : 0.85 };
      m = (!s.known && light === "auto" && weather === "auto") || s.sunset ? moodFor(this.day.set - 0.12, this.day, { kind: "clear", wind, clouds: 0, power: 0 }) : moodFor(this.hour, this.day, sky);
    } else if (s.mode === "day") {
      const p = this.dayProgress;
      this.hour = this.hourAt(p);
      m = moodFor(this.hour, this.day, { kind: "clear", wind, clouds: 0.1, power: 0 });
      m.zoom = 1 + 0.06 * Math.sin(p * Math.PI);
    } else if (s.mode === "fog") {
      this.hour = this.day.set + 4;
      m = moodFor(this.hour, this.day, { kind: "clear", wind: 9, clouds: 0, power: 0 });
      m.fog = 3.4;
      m.zoom = 1.05;
    } else if (s.mode === "weather") {
      this.hour = s.tryNight ? this.day.set + 4 : this.day.rise + (this.day.set - this.day.rise) * 0.3;
      m = moodFor(this.hour, this.day, { kind: s.tryKind, wind: WIND[s.tryKind], clouds: 0.1, power: s.tryKind === "storm" ? 1 : 0.85 });
      m.zoom = 1.03;
    } else {
      this.hour = this.day.set + 0.1;
      m = moodFor(this.hour, this.day, { kind: "clear", wind: 10, clouds: 0, power: 0 });
      // during the flight to a floor the whole view is lit again
      m.dim = journey.get().floor ? 0 : 1 - this.leave;
      m.pick = 1;
      // a step closer to the tower, so that single floors are easy to point at
      m.zoom = 1 + 0.17 * (1 - this.leave * 0.4);
      const g = GROUPS[s.group];
      this.scene?.setFloors(g.from, g.to, s.floor);
    }
    ui.set({ part: partOfDay(this.hour, this.day), tone: m.looks.snow > 0.6 && m.dusk < 0.5 ? "dark" : "light" });
    return m;
  }

  /** order in which the other pictures load: the next light of the day first */
  loadOrder() {
    const now = lightAt(this.localHour(), this.day).looks;
    const day = ["morning", "afternoon", "sunset", "blue", "night"] as const;
    const i = day.reduce((a, l, k) => (now[l] > now[day[a]] ? k : a), 0);
    return [...day.slice(i), ...day.slice(0, i), "rain", "snow", "storm"] as const;
  }
}

export const director = new Director();
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") Object.assign(window, { saanjh: { director, ui } });

let waiting: AbortController | null = null;
async function ask(query: string) {
  waiting?.abort();
  const ctl = (waiting = new AbortController());
  // GitHub Pages has no server: the browser asks the weather service itself
  if (process.env.NEXT_PUBLIC_STATIC === "1") {
    const report = await browserReport(new URLSearchParams(query));
    if (!ctl.signal.aborted) director.setReport(report);
    return;
  }
  const r = await fetch(`/api/weather?${query}`, { signal: ctl.signal });
  if (!r.ok) throw new Error(String(r.status));
  director.setReport((await r.json()) as Report);
}

export async function loadWeather() {
  let tz = "";
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    // very old browser: the server answers with Geneva
  }
  try {
    await ask(`tz=${encodeURIComponent(tz)}`);
  } catch (e) {
    if ((e as Error).name !== "AbortError") director.setReport(CALM);
  }
}

/** Only runs when the visitor presses the button. The browser asks for permission first. */
export function findExactPlace() {
  if (!navigator.geolocation) return ui.set({ refused: true });
  ui.set({ asking: true, refused: false });
  navigator.geolocation.getCurrentPosition(
    (p) => ask(`lat=${p.coords.latitude.toFixed(2)}&lon=${p.coords.longitude.toFixed(2)}`).catch(() => ui.set({ asking: false })),
    () => ui.set({ asking: false, refused: true }),
    { timeout: 10000, maximumAge: 6e5 },
  );
}

export const weatherText = (r: Report, minute: string) => `${r.live ? `${r.label} ${r.city ? `in ${r.city}` : "at your location"}` : r.city ?? "Your location"}, ${minute}`;
