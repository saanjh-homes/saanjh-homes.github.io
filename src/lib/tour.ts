"use client";
import { createStore } from "./store";
import { director } from "./director";
import type { Kind } from "./weather";
import { lightAt, type Weights } from "@/webgl/looks";

export type LightMode = "auto" | "morning" | "afternoon" | "evening" | "night";
export type View = "above" | "walk" | "look";
export type WeatherMode = "auto" | Kind;

/** What the 3D home shows, for every page that uses it. */
export const tour = createStore({
  /** 0 to 1 while the home loads */
  loading: 0,
  ready: false,
  /** the visitor picked a floor with another interior: its rooms are on their way */
  moving: false,
  webgl: true,
  view: "above" as View,
  /** room or place the visitor is in now */
  stop: "gallery",
  flying: false,
  light: "auto" as LightMode,
  /** auto = the real weather on the homepage, a clear sky in the home */
  weather: "auto" as WeatherMode,
  panel: true,
  /** the floor the visitor has chosen. It stays the same on every page until he picks another one */
  floor: 18,
  /** false until a floor was really picked */
  chosen: false,
});
/** the visitor picks a floor. Everything that shows a floor follows */
export const pickFloor = (floor: number) => tour.set({ floor: Math.min(40, Math.max(1, Math.round(floor))), chosen: true });
/** the way into the home of the chosen floor */
export const homeLink = (room?: string, floor = tour.get().floor) => `/residence?floor=${floor}${room ? `&room=${room}` : ""}`;
/** the same without a stop above the home: down through the open ceiling, and the walk begins */
export const insideLink = (floor: number) => `${homeLink(undefined, floor)}&inside=1`;

export const WEATHERS: [Kind, string][] = [
  ["clear", "Clear"],
  ["cloudy", "Cloudy"],
  ["rain", "Rain"],
  ["storm", "Thunderstorm"],
  ["snow", "Snow"],
  ["fog", "Fog"],
];
/** what the weather does in the 3D home: all numbers from 0 to 1 */
export type Sky = { clouds: number; rain: number; snow: number; fog: number; bolt: number };
const SKY: Record<Kind, Sky> = {
  clear: { clouds: 0, rain: 0, snow: 0, fog: 0, bolt: 0 },
  cloudy: { clouds: 0.86, rain: 0, snow: 0, fog: 0.08, bolt: 0 },
  rain: { clouds: 1, rain: 0.75, snow: 0, fog: 0.34, bolt: 0 },
  storm: { clouds: 1, rain: 1, snow: 0, fog: 0.42, bolt: 1 },
  lightning: { clouds: 1, rain: 0, snow: 0, fog: 0.2, bolt: 1 },
  snow: { clouds: 0.94, rain: 0, snow: 1, fog: 0.5, bolt: 0 },
  fog: { clouds: 0.9, rain: 0, snow: 0, fog: 1, bolt: 0 },
};
export const tourSky = (w = tour.get().weather): Sky => SKY[w === "auto" ? "clear" : w];

const only = (k: keyof Weights): Weights => ({ morning: 0, afternoon: 0, sunset: 0, blue: 0, night: 0, rain: 0, storm: 0, snow: 0, [k]: 1 });

/** The light for the time on the visitor's own device, or the one he picked. */
export function tourLooks(mode = tour.get().light): Weights {
  if (mode === "evening") return only("sunset");
  if (mode !== "auto") return only(mode);
  const d = new Date();
  return lightAt(d.getHours() + d.getMinutes() / 60, director.day).looks;
}
/** which of the four finished lights comes closest, for pictures that exist only in four versions */
export function tourPart(mode = tour.get().light): Exclude<LightMode, "auto"> {
  return partOf(tourLooks(mode));
}
/** the name that fits a light best */
export function partOf(w: Weights): Exclude<LightMode, "auto"> {
  const list = { morning: w.morning, afternoon: w.afternoon, evening: w.sunset + w.blue * 0.4, night: w.night + w.blue * 0.6 };
  return (Object.keys(list) as (keyof typeof list)[]).reduce((a, b) => (list[b] > list[a] ? b : a));
}

// the homepage picture follows the same choice
tour.subscribe(() => director.choose(tour.get().light, tour.get().weather));
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") Object.assign(window, { tour });
