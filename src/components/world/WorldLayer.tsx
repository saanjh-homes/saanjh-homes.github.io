"use client";
import { useEffect, useRef } from "react";
import { hold, journey, ticks } from "@/lib/journey";
import { director, ui } from "@/lib/director";
import { tour, tourLooks } from "@/lib/tour";
import { rehearseFloor } from "@/webgl/world/flight";
import type { RoomKey } from "@/webgl/world/rooms";
import { useWorld } from "./useWorld";

/** these rooms have to stand before the walk opens, or the visitor looks at the lake without a house around him */
const WALK: RoomKey[] = ["great", "gallery", "dining", "terrace"];

/** The 3D home behind the homepage. It stands still behind the scrolling content; the open sections look through to it. */
export function WorldLayer() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wanted = journey.use((s) => s.wanted);
  // the flight starts from the homepage picture: it takes over when its own pictures are there
  const shown = journey.use((s) => s.ready && (s.scene === "floor" ? s.flight > 0 : !!s.scene));
  const webgl = tour.use((s) => s.webgl);
  useWorld({
    canvas,
    active: wanted && webgl,
    track: "lake",
    first: [],
    rest: ["great", "gallery", "dining", "terrace", "west", "dress", "master", "mbath", "north", "bed2", "bed3", "library", "cinema", "bed4", "well", "closed"],
    onReady: (w) => {
      hold.world = w;
      const look = () => journey.set({ stands: w.world.stands(WALK) });
      w.world.onRooms = look;
      look();
      journey.set({ ready: true });
    },
    onFrame: (w, dt) => {
      const s = journey.get().scene;
      if (s) ticks[s]?.(w, dt);
    },
    seen: () => journey.get().scene !== null,
    ownLight: () => journey.get().scene !== null,
  });
  /*
   * Which home stands ready while nobody sees it. In "Choose a floor" it is the one the visitor rests on: the click then finds everything done.
   * Everywhere else it is the chosen floor, because the walk at the end of the page goes through that one.
   */
  useEffect(() => {
    let id = 0;
    let last = "";
    const think = () => {
      const s = ui.get();
      const { scene, ready } = journey.get();
      const here = s.mode === "floors";
      const floor = here ? s.floor : tour.get().floor;
      const key = scene || !ready ? "" : `${here} ${floor}`;
      if (key === last) return;
      last = key;
      window.clearTimeout(id);
      if (!key) return;
      id = window.setTimeout(() => {
        const w = hold.world?.world;
        if (!w) return;
        if (!here) return w.standOn(floor);
        const light = tourLooks("evening");
        w.setLooks(light);
        const cut = () => director.scene?.cutout() ?? { x: 0, y: 0, w: 1, h: 1 };
        void rehearseFloor(w, floor, cut, () => last === key && !journey.get().scene).catch(() => undefined);
      }, here ? 380 : 900);
    };
    const off = [ui.subscribe(think), tour.subscribe(think), journey.subscribe(think)];
    think();
    return () => {
      window.clearTimeout(id);
      last = "gone";
      off.forEach((f) => f());
    };
  }, []);
  useEffect(
    () => () => {
      hold.world = null;
      journey.set({ wanted: false, scene: null, floor: 0, flight: 0, ready: false, stands: false });
    },
    [],
  );
  return <canvas ref={canvas} className={`absolute inset-0 size-full transition-opacity duration-700 ${shown ? "opacity-100" : "opacity-0"}`} />;
}
