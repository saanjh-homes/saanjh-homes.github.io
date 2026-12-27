"use client";
import { useEffect, useRef } from "react";
import { ticks, type Scene } from "@/lib/journey";
import type { World } from "./useWorld";

/** Moves the camera of the homepage's 3D layer while the section of this scene is on screen. */
export function useTick(scene: Scene, fn: (w: World, dt: number) => void) {
  const now = useRef(fn);
  useEffect(() => {
    now.current = fn;
  });
  useEffect(() => {
    const t = (w: World, dt: number) => now.current(w, dt);
    ticks[scene] = t;
    return () => {
      if (ticks[scene] === t) delete ticks[scene];
    };
  }, [scene]);
}
