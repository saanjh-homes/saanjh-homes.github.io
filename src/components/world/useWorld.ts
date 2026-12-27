"use client";
import { useEffect, useRef, type RefObject } from "react";
import { gsap, prefersReduced } from "@/lib/gsap";
import { homeOf } from "@/data/floors";
import { tour, tourLooks, tourSky } from "@/lib/tour";
import type { HomeWorld } from "@/webgl/world/HomeWorld";
import type { Rig } from "@/webgl/world/rig";
import type { RoomKey } from "@/webgl/world/rooms";

export type World = { world: HomeWorld; rig: Rig };
type Options = {
  canvas: RefObject<HTMLCanvasElement | null>;
  /** false: nothing is loaded yet */
  active: boolean;
  track: "full" | "lake";
  first: RoomKey[];
  rest: RoomKey[];
  /** called once, when the first rooms stand */
  onReady?: (w: World) => void;
  /** called before every picture */
  onFrame?: (w: World, dt: number) => void;
  /** true while a section sets the light itself, for example the evening at the end of the walk */
  ownLight?: () => boolean;
  /** is the canvas on screen at all */
  seen?: () => boolean;
};

/** phones, tablets and computers with little memory get the lighter version of everything */
export const isSmall = () => ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || window.matchMedia("(max-width: 820px), (pointer: coarse)").matches && window.innerWidth < 1100;

const canDraw = () => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ok = !!gl && gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) >= 16 && !!gl.getExtension("EXT_color_buffer_float");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
};

/** Starts the 3D home on a canvas, keeps it running while it can be seen, and cleans everything up afterwards. */
export function useWorld(o: Options) {
  const live = useRef<World | null>(null);
  const opt = useRef(o);
  useEffect(() => {
    opt.current = o;
  });
  const { active } = o;
  useEffect(() => {
    const el = opt.current.canvas.current;
    const host = el?.parentElement;
    if (!active || !el || !host) return;
    if (!canDraw()) return tour.set({ webgl: false });
    let gone = false;
    let w: World | null = null;
    let last = 0;
    const small = isSmall();
    const size = () => w?.world.resize(host.clientWidth, host.clientHeight);
    const ro = new ResizeObserver(size);
    const frame = (time: number) => {
      const dt = Math.min(0.08, Math.max(0.001, time - last));
      last = time;
      if (!w || document.hidden || opt.current.seen?.() === false) return;
      opt.current.onFrame?.(w, dt);
      const moving = w.rig.update(dt);
      if (w.world.frame(dt, moving) && moving) w.world.measure(gsap.ticker.deltaRatio(60) * 16.7);
    };
    let clock = 0;
    const looks = () => w?.world.setLooks(tourLooks(), tourSky());
    const key = () => `${tour.get().light} ${tour.get().weather}`;
    let was = key();
    const off = tour.subscribe(() => {
      if (key() === was) return;
      was = key();
      looks();
    });
    tour.set({ loading: 0.02, ready: false });
    void Promise.all([import("@/webgl/world/HomeWorld"), import("@/webgl/world/rig"), import("@/webgl/world/path"), import("@/webgl/world/ways")])
      .then(async ([{ HomeWorld }, { Rig }, { walkIn }, { wayIn }]) => {
        if (gone) return;
        const { floor } = tour.get();
        const world = new HomeWorld({ canvas: el, small, floor, looks: tourLooks(), sky: tourSky(), onLost: () => tour.set({ webgl: false, ready: false }) });
        const rig = new Rig(world, wayIn(homeOf(floor))[opt.current.track]);
        walkIn(homeOf(floor));
        // the walk and the free floor follow the furniture
        world.onHome = (home, stands) => {
          rig.setTrack(wayIn(home)[opt.current.track]);
          walkIn(home);
          if (!gone) tour.set({ moving: !stands });
        };
        rig.calm = world.calm = prefersReduced();
        w = { world, rig };
        live.current = w;
        if (process.env.NODE_ENV !== "production") Object.assign(window, { home3d: w, tour });
        size();
        ro.observe(host);
        await world.start(opt.current.first, (part) => !gone && tour.set({ loading: Math.max(0.02, part * 0.98) }));
        if (gone) return;
        opt.current.onReady?.(w);
        last = gsap.ticker.time;
        gsap.ticker.add(frame);
        tour.set({ ready: true, moving: false, loading: 1 });
        // the real time moves on
        clock = window.setInterval(() => tour.get().light === "auto" && !opt.current.ownLight?.() && looks(), 60000);
        for (const r of opt.current.rest) {
          if (gone) return;
          await world.load(r).catch(() => undefined);
        }
      })
      .catch((e) => {
        console.error("home:", e);
        if (!gone) tour.set({ webgl: false });
      });
    return () => {
      gone = true;
      off();
      clearInterval(clock);
      gsap.ticker.remove(frame);
      ro.disconnect();
      live.current = null;
      w?.world.dispose();
      tour.set({ ready: false, moving: false, loading: 0 });
    };
  }, [active]);
  return live;
}
