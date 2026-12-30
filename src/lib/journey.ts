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
  /** the floor that stands open, 0 = none */
  floor: 0,
  /** 0 = tower, 1 = open floor */
  flight: 0,
  ready: false,
  /** "Choose a floor" fills most of the screen */
  choosing: false,
  /** "Choose a floor" is on the way: its first flight gets ready */
  near: false,
  /** the flight to these five floors is loaded and has been drawn once where nobody sees it: from now on a click only has to fly. 0 = to none */
  fit: 0,
  /** how much of that is done, 0 to 1 */
  part: 0,
  /** one flight has been ready already: the first loader has done its work */
  once: false,
  /** great room, dining and terrace stand: the walk at the end of the page can be seen */
  stands: false,
});
type Tick = (w: World, dt: number) => void;
/** the visitor has chosen a floor, and its flight is not ready yet */
export const waits = (s = journey.get()) => s.scene === "floor" && s.flight === 0 && s.fit !== groupNo(s.floor);
/** every section moves the camera itself while it is on screen */
export const ticks: Partial<Record<Scene, Tick>> = {};
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") Object.assign(window, { journey });
export const hold: { world: World | null } = { world: null };
