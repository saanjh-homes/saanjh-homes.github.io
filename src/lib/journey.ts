"use client";
import type { World } from "@/components/world/useWorld";
import { groupNo } from "@/data/floors";
import { createStore } from "./store";

export type Scene = "floor" | "walk";
/** The 3D layer of the homepage: which section uses it now, and how far it has loaded. */
export const journey = createStore({
  /** the visitor comes close to a section that needs the 3D home */
  wanted: false,
  scene: null as Scene | null,
  /** the floor the visitor has chosen, 0 = none */
  floor: 0,
  /** a floor with another interior: it takes over as soon as the loader covers the one before. 0 = none */
  next: 0,
  /** counts the loaders, so that every one starts fresh */
  loads: 0,
  /** its home is on the screen, seen from above. At first the loader still lies over it */
  open: false,
  /** the loader has gone: the words and buttons of the floor can come */
  shown: false,
  /** the loader covers everything: behind it one home may go and another one come */
  covered: false,
  ready: false,
  /** "Choose a floor" fills most of the screen */
  choosing: false,
  /** "Choose a floor" is on the way */
  near: false,
  /** the home of these five floors stands and has been drawn once from above: a click finds everything done. 0 = none */
  fit: 0,
  /** how much of that is done, 0 to 1 */
  part: 0,
  /** great room, dining and terrace stand: the walk at the end of the page can be seen */
  stands: false,
});
type Tick = (w: World, dt: number) => void;
/** the visitor has chosen a floor, and its home is not ready yet */
export const waits = (s = journey.get()) => s.scene === "floor" && !s.open && s.fit !== groupNo(s.floor);
/** every section moves the camera itself while it is on screen */
export const ticks: Partial<Record<Scene, Tick>> = {};
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") Object.assign(window, { journey });
export const hold: { world: World | null } = { world: null };
