"use client";
import { useEffect, useRef } from "react";
import { hold, journey, ticks } from "@/lib/journey";
import { tour } from "@/lib/tour";
import { useWorld } from "./useWorld";

/** The 3D home behind the homepage. It stands still behind the scrolling content; the open sections look through to it. */
export function WorldLayer() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { wanted, scene, ready, flight } = journey.use((s) => s);
  // the flight starts from the homepage picture: it takes over when its own pictures are there
  const shown = ready && (scene === "floor" ? flight > 0 : !!scene);
  const webgl = tour.use((s) => s.webgl);
  useWorld({
    canvas,
    active: wanted && webgl,
    track: "lake",
    first: [],
    rest: ["great", "gallery", "dining", "terrace", "west", "dress", "master", "mbath", "north", "bed2", "bed3", "library", "cinema", "bed4", "well", "closed"],
    onReady: (w) => {
      hold.world = w;
      journey.set({ ready: true });
    },
    onFrame: (w, dt) => {
      const s = journey.get().scene;
      if (s) ticks[s]?.(w, dt);
    },
    seen: () => journey.get().scene !== null,
    ownLight: () => journey.get().scene !== null,
  });
  // a floor picked in the list: its interior moves in before the visitor reaches the walk. An open floor does that itself, during the flight
  useEffect(() => tour.subscribe(() => journey.get().scene !== "floor" && hold.world?.world.standOn(tour.get().floor)), []);
  useEffect(
    () => () => {
      hold.world = null;
      journey.set({ wanted: false, scene: null, floor: 0, flight: 0, ready: false });
    },
    [],
  );
  return <canvas ref={canvas} className={`absolute inset-0 size-full transition-opacity duration-700 ${shown ? "opacity-100" : "opacity-0"}`} />;
}
