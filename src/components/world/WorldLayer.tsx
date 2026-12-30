"use client";
import { useEffect, useRef } from "react";
import { groupNo } from "@/data/floors";
import { hold, journey, ticks, waits } from "@/lib/journey";
import { director, ui } from "@/lib/director";
import { stillFor } from "@/lib/scroll";
import { tour, tourLooks, tourSky } from "@/lib/tour";
import { rehearseFloor } from "@/webgl/world/flight";
import { ABOVE } from "@/webgl/world/rig";
import { wayOf } from "@/webgl/world/ways";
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
    // who comes to "Choose a floor" gets the home of that floor first, not one that is thrown away a moment later
    floor: () => (journey.get().near || waits() ? ui.get().floor : tour.get().floor),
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
   * Everywhere else it is the chosen floor, because the walk at the end of the page goes through that one. It gets ready as soon as the visitor has left the floors,
   * so that nothing is left to do when he comes near the walk. Who only scrolls past the floors does not rest on one: no other home is loaded for him.
   * The very first flight gets ready before he arrives and is finished whatever he does: it has the parts that all flights need (FlightLoader.tsx shows how far it is).
   * Who clicks earlier waits for the same work, and then flies without a stop.
   */
  useEffect(() => {
    let id = 0;
    let last = "";
    let first = 0;
    let rest = 0;
    /** he rests on other floors before the first flight is ready: then this one becomes the first */
    const settles = () => {
      if (stillFor() < 380) return void (rest = window.setTimeout(settles, 120));
      if (!journey.get().choosing || journey.get().once) return;
      first = ui.get().floor;
      think();
    };
    const think = () => {
      const s = ui.get();
      const j = journey.get();
      const { scene, ready, once } = j;
      const clicked = waits(j);
      if (hold.world) hold.world.world.hurry = clicked || (j.choosing && !once);
      const comes = !once && (j.near || j.choosing);
      const here = clicked || comes || (s.mode === "floors" && j.choosing);
      if (comes && ready) first ||= hold.world?.world.floor ?? s.floor;
      window.clearTimeout(rest);
      if (comes && first && j.choosing && groupNo(first) !== groupNo(s.floor)) rest = window.setTimeout(settles, 380);
      const floor = clicked ? j.floor : comes && first ? first : here ? s.floor : tour.get().floor;
      const key = (scene && !clicked) || !ready ? "" : `${here} ${floor}`;
      if (key === last) return;
      last = key;
      window.clearTimeout(id);
      if (!key) return;
      const go = () => last === key;
      const group = groupNo(floor);
      const start = () => {
        const w = hold.world?.world;
        if (!w) return;
        // another interior moves in: the flight that was ready before is not any more
        if (journey.get().fit !== group) journey.set({ fit: 0, part: 0 });
        if (!here) {
          w.standOn(floor);
          // a flight may have left its evening behind
          w.setLooks(tourLooks(), tourSky());
          // the first look of the walk is drawn once where nobody sees it, in a moment without scrolling
          const look = () => {
            if (!go()) return;
            if (stillFor() < 300) return void (id = window.setTimeout(look, 200));
            void w.rehearse(() => (go() ? (w.inside(), { ...wayOf(floor).lake.at(0, { ...ABOVE }) }) : null));
          };
          return void Promise.all(WALK.map((k) => w.load(k))).then(look).catch(() => undefined);
        }
        if (!clicked && !comes && stillFor() < 380) return void (id = window.setTimeout(start, 120));
        const light = tourLooks("evening");
        w.setLooks(light);
        const cut = () => director.scene?.cutout() ?? { x: 0, y: 0, w: 1, h: 1 };
        const tell = (part: number) => part > journey.get().part && journey.set({ part });
        // a file that does not arrive must not hold up the visitor for ever: the flight leaves its picture out
        void rehearseFloor(w, floor, cut, go, tell).catch(go).then((all) => all && journey.set({ fit: group, part: 1, once: true }));
      };
      id = window.setTimeout(start, clicked || comes ? 0 : here ? 380 : 900);
    };
    const off = [ui.subscribe(think), tour.subscribe(think), journey.subscribe(think)];
    think();
    const warm = window.setInterval(() => {
      const { scene, ready, choosing } = journey.get();
      if (ready && !scene && !document.hidden) hold.world?.world.stayWarm(choosing);
    }, 2000);
    return () => {
      window.clearInterval(warm);
      window.clearTimeout(id);
      window.clearTimeout(rest);
      last = "gone";
      off.forEach((f) => f());
    };
  }, []);
  useEffect(
    () => () => {
      hold.world = null;
      journey.set({ wanted: false, scene: null, floor: 0, flight: 0, ready: false, stands: false, choosing: false, near: false, fit: 0, part: 0, once: false });
    },
    [],
  );
  return <canvas ref={canvas} className={`absolute inset-0 size-full transition-opacity duration-700 ${shown ? "opacity-100" : "opacity-0"}`} />;
}
