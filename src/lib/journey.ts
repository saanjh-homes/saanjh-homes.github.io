"use client";
import type { World } from "@/components/world/useWorld";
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
  /** great room, dining and terrace stand: the walk at the end of the page can be seen */
  stands: false,
});
type Tick = (w: World, dt: number) => void;
/** every section moves the camera itself while it is on screen */
export const ticks: Partial<Record<Scene, Tick>> = {};
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") Object.assign(window, { journey });
export const hold: { world: World | null } = { world: null };
