"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointer } from "react";
import { MiniPlan } from "./MiniPlan";
import { WayLine } from "./WayLine";
import { Words } from "@/components/ui/Reveal";
import { Rising } from "@/components/ui/Rising";
import { ICONS, MODES, Segments } from "@/components/ui/Segments";
import { DOOR, StepInside } from "@/components/ui/StepInside";
import { SkyControl } from "@/components/world/SkyControl";
import { useWorld, type World } from "@/components/world/useWorld";
import { floorNote, homeLead, homeOf } from "@/data/floors";
import { ROOMS, placeText } from "@/data/rooms";
import { SITE } from "@/data/site";
import { BackToTower } from "./BackToTower";
import { PriceButton } from "@/components/contact/PriceButton";
import { whenAwake } from "@/lib/awake";
import { afterFirstPicture } from "@/lib/firstPicture";
import { ScrollTrigger, gsap, prefersReduced, useGSAP, measureFirst } from "@/lib/gsap";
import { ownStops, takeArrows } from "@/lib/parts";
import { useQuery } from "@/lib/query";
import { file } from "@/lib/file";
import { glide, perSecond } from "@/lib/pace";
import { lockScroll as lock, placeScroll, waitAt } from "@/lib/scroll";
import { homeLink, pickFloor, tour, type View } from "@/lib/tour";
import { ROOM_POSE, nextSpots, placeAt, type Stop } from "@/webgl/world/path";
import { EYE } from "@/webgl/world/rooms";
import { wayOf } from "@/webgl/world/ways";

/** the walk through the home of the chosen floor */
const walkNow = () => wayOf(tour.get().floor).full;
/**
 * The scroll in pixels: first the way down from above, then the walk, then a little room with the last view, so that a strong turn of the wheel does not show the end of the page too early.
 * One second of walking is always the same small piece of scroll. `at` = the scroll for a part of the walk, 0 to 1.
 */
const lane = () => {
  const down = window.innerHeight * 0.9;
  const way = walkNow().time * perSecond();
  const total = down + way + window.innerHeight * 0.6;
  return { total, down: down / total, way: way / total, at: (q: number) => (down + way * q) / total };
};
const startAt = () => walkNow().at(0, { x: 0, y: 0, z: EYE, yaw: 0, pitch: 0, fov: 60 });
const TAGS: Record<string, [number, number]> = { "great-room": [0.9, 6.4], "dining-room": [13.4, 6.2], "show-kitchen": [13.4, 0.4], "master-bedroom": [-12.4, 6.4], "master-bathroom": [-15.2, 0.6], "bedroom-02": [-15.0, -7.2], "bedroom-03": [-9.3, -7.6], "bedroom-04": [9.3, -7.6], library: [-3.3, -7.7], cinema: [3.0, -7.7], "wellness-room": [15.2, -6.4], terrace: [2.6, 12.0] };
const poseOf = (id: string) => {
  const p = ROOM_POSE[id] ?? ROOM_POSE["great-room"];
  return { x: p.x, y: p.y, z: EYE, yaw: p.yaw, pitch: p.pitch, fov: p.fov };
};
/** The home of the chosen floor in 3D: from above, on a walk that follows the scroll, or freely with the mouse. */
export function Home3D() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  /** the way down from above: v = 0 high over the home, 1 = standing in it */
  const crane = useRef({ v: 0, speed: 0 });
  const progress = useRef(0);
  /** when and in which direction the scroll moved last */
  const last = useRef({ time: 0, dir: 1 });
  const hot = useRef(-1);
  const spots = useRef<{ x: number; y: number }[]>([]);
  const seenAt = useRef({ x: 1e9, y: 0 });
  const busy = useRef(false);
  const asked = useQuery("room");
  /** from the opened floor on the homepage he has already said "Step inside" */
  const goesIn = useQuery("inside");
  const middle = useRef<HTMLDivElement>(null);
  const askedFloor = Number(useQuery("floor") ?? 0);
  const { view, stop, ready, moving, flying, panel, floor } = tour.use((s) => s);
  const now = placeText(stop, floor);
  const [risen, setRisen] = useState(false);
  // the page paints first, then the rooms come. From another page of the site they start at once
  const [awake, setAwake] = useState(false);
  const came = useRef(0);
  useEffect(() => {
    came.current = performance.now();
    return whenAwake(() => setAwake(true), 3000);
  }, []);

  // the floor comes from the address, or from the choice made before. It stays the same until the visitor picks another one
  useEffect(() => {
    if (askedFloor >= 1 && askedFloor <= 40) pickFloor(askedFloor);
  }, [askedFloor]);
  useEffect(() => {
    document.title = `Floor ${floor}, one home on the whole floor | ${SITE.name}`;
    if (live.current) live.current.world.standOn(floor);
  });

  const cut = useCallback((w: World, k: number) => {
    // while the visitor comes down, the walls grow back and the ceiling closes above him
    const high = k < 0.86;
    w.world.showAll(high);
    w.world.setCut(high ? 1.5 + Math.max(0, k - 0.4) * 3.6 : 99, !high);
  }, []);

  const live = useWorld({
    canvas,
    active: awake,
    track: "full",
    first: ["gallery", "great", "dining", "terrace", "master", "mbath", "dress", "west", "north", "bed2", "bed3", "library", "cinema", "bed4", "well", "closed"],
    rest: [],
    onReady: (w) => {
      w.world.standOn(tour.get().floor);
      const id = asked && ROOM_POSE[asked] ? asked : null;
      if (id) {
        w.rig.descend(1, poseOf(id), "look");
        cut(w, 1);
        lock(true);
        tour.set({ view: "look", stop: id, panel: false });
      } else {
        crane.current = { v: 0, speed: 0 };
        w.rig.descend(0, startAt(), "walk");
        cut(w, 0);
      }
    },
    onFrame: (w, dt) => {
      lead(w, dt);
      frame(w);
    },
    seen: () => {
      const r = root.current?.getBoundingClientRect();
      return !!r && r.bottom > 0 && r.top < window.innerHeight;
    },
  });

  useEffect(() => () => lock(false), []);
  useEffect(() => {
    tour.set({ view: "above", stop: "gallery", panel: false, flying: false });
  }, []);

  const scrollTo = useCallback((p: number) => {
    progress.current = p;
    placeScroll("home3d", p);
  }, []);
  /** once per frame: the scroll says where to go, the visitor goes there at his own calm pace. First down into the gallery, then along the walk */
  const lead = (w: World, dt: number) => {
    if (busy.current || tour.get().view === "look") return;
    const { down, way, at } = lane();
    const p = progress.current;
    const { rig } = w;
    // the page waits for the visitor, so that a strong turn of the wheel does not carry it past the rooms to the end of the page
    // on the last part of the way down it already takes a few steps, else the first turn of the wheel would be lost
    const landing = crane.current.v > 0.6 ? at(2 / walkNow().time) : down * 1.002;
    waitAt("home3d", rig.mode === "above" ? landing : rig.leash < 1 ? at(rig.leash) : 1);
    if (rig.mode === "above") {
      // nobody stays half way: when the scroll rests, the way down or up is finished
      if (p > 0.0004 && p < down && performance.now() - last.current.time > 260) scrollTo(last.current.dir > 0 ? down * 1.002 : 0);
      const want = Math.min(1, progress.current / down);
      if (rig.calm) crane.current = { v: want, speed: 0 };
      const k = rig.calm ? want : glide(crane.current, want, 1, 0.36, 0.34, dt);
      if (k > 0.9992 && p >= down) {
        rig.descend(1, startAt(), "walk");
        cut(w, 1);
        rig.walkTo(0, true);
      } else {
        rig.descend(Math.min(0.9995, k), startAt(), "walk");
        cut(w, k);
      }
      tour.set({ view: k > 0.6 ? "walk" : "above", stop: "gallery" });
      return;
    }
    rig.walkTo(p < down ? 0 : (p - down) / way);
    if (p < down && rig.mode === "walk" && rig.progress * walkNow().time < 0.05) {
      crane.current = { v: 0.9995, speed: 0 };
      rig.descend(0.9995, startAt(), "walk");
    }
    const back = p < down ? null : rig.settle();
    if (back !== null) scrollTo(at(back));
    tour.set({ view: "walk" });
  };

  useGSAP(
    (_, safe) => {
      const note = (p: number) => {
        if (Math.abs(p - progress.current) > 1e-6) last.current = { time: performance.now(), dir: p > progress.current ? 1 : -1 };
        progress.current = p;
      };
      const hold = safe?.(() => {
        measureFirst(ScrollTrigger.create({ id: "home3d", trigger: root.current, start: "top top", end: () => `+=${Math.round(lane().total)}`, pin: true, anticipatePin: 1, invalidateOnRefresh: true, onUpdate: (s) => note(s.progress), onRefresh: (s) => note(s.progress) }));
      });
      return hold && afterFirstPicture(hold as () => void);
    },
    { scope: root },
  );
  // another interior has a walk of another length: the scroll is measured again
  const home = homeOf(floor);
  const lived = useRef(home);
  useEffect(() => {
    if (lived.current === home) return;
    lived.current = home;
    ScrollTrigger.refresh();
  }, [home]);
  const address = (id: string | null) => window.history.replaceState(null, "", homeLink(id ?? undefined));

  /** goes into a room: down from above, or on foot through the doors */
  const enter = useCallback(
    (id: string) => {
      const w = live.current;
      if (!w || busy.current) return;
      const from = tour.get().view;
      lock(true);
      hot.current = -1;
      const end = poseOf(id);
      tour.set({ view: "look", stop: id, flying: true, panel: window.innerWidth > 1100 && tour.get().panel });
      address(id);
      const done = () => {
        busy.current = false;
        tour.set({ flying: false });
      };
      if (from === "above" || w.rig.mode === "above") {
        busy.current = true;
        const c = crane.current;
        gsap.to(c, {
          v: 1,
          duration: prefersReduced() ? 0.01 : 3.6 * (1 - c.v * 0.6),
          ease: "sine.inOut",
          onUpdate: () => {
            w.rig.descend(Math.min(0.9999, c.v), end, "look");
            cut(w, c.v);
          },
          onComplete: () => {
            w.rig.descend(1, end, "look");
            cut(w, 1);
            done();
          },
        });
      } else {
        w.rig.setMode("look");
        w.rig.fly(end, "look", done);
      }
    },
    [cut, live],
  );
  const rise = useCallback(() => {
    const w = live.current;
    if (!w || busy.current) return;
    busy.current = true;
    lock(true);
    address(null);
    const p = { ...w.world.pose };
    tour.set({ view: "above", flying: true });
    const c = (crane.current = { v: 1, speed: 0 });
    gsap.to(c, {
      v: 0,
      duration: prefersReduced() ? 0.01 : 3.4,
      ease: "sine.inOut",
      onUpdate: () => {
        w.rig.descend(Math.min(0.9999, c.v), p, "look");
        cut(w, c.v);
      },
      onComplete: () => {
        lock(false); // first, because a held page does not move
        scrollTo(0);
        busy.current = false;
        tour.set({ flying: false });
      },
    });
  }, [cut, live, scrollTo]);
  const walk = useCallback(() => {
    const w = live.current;
    if (!w || busy.current) return;
    const s = tour.get();
    const { down, at } = lane();
    address(null);
    lock(false);
    if (s.view === "above") return scrollTo(down * 1.002);
    if (s.view === "walk") return;
    // go on from here: the nearest point of the way
    const q = Math.min(0.999, Math.max(0.002, walkNow().nearest(w.world.pose.x, w.world.pose.y)));
    scrollTo(at(q));
    tour.set({ view: "walk" });
    w.rig.walkTo(q);
    w.rig.setMode("walk");
  }, [live, scrollTo]);
  // who came with "Step inside" does not stop above the home: as soon as it stands there, the way down begins
  const went = useRef(false);
  useEffect(() => {
    if (!goesIn || went.current || !risen || !ready || moving) return;
    const id = window.setTimeout(() => {
      went.current = true;
      walk();
    }, 500);
    return () => window.clearTimeout(id);
  }, [goesIn, risen, ready, moving, walk]);
  /** another room of the walk, picked on the line */
  const leap = (s: Stop) => {
    const w = live.current;
    if (!w || busy.current || tour.get().view !== "walk" || w.rig.mode === "above") return;
    const q = Math.min(0.999, Math.max(0.0005, s.at));
    scrollTo(lane().at(q));
    w.rig.leap(q);
    tour.set({ stop: s.id });
  };
  const look = useCallback(() => {
    const w = live.current;
    const s = tour.get();
    if (!w || busy.current || s.view === "look") return;
    if (s.view === "above") return enter("great-room");
    if (w.rig.mode === "above") return enter("gallery");
    lock(true);
    tour.set({ view: "look" });
    w.rig.setMode("look");
  }, [enter, live]);
  // the page arrows: from above into the home, then room by room. Looking around with the mouse they go to the room before and the next one
  useEffect(() => {
    const onward = (s: Stop) => {
      const w = live.current;
      // a second click while the camera still comes down: he has arrived
      if (w && !busy.current && w.rig.mode === "above") {
        w.rig.descend(1, startAt(), "walk");
        cut(w, 1);
      }
      leap(s);
    };
    const off = ownStops("home3d", ({ from, length }) => {
      const { down, at } = lane();
      const [, ...rooms] = walkNow().stops;
      return [{ y: from }, { y: from + length * down * 1.002 }, ...rooms.map((s) => ({ y: from + length * at(Math.min(0.999, s.at)), go: () => onward(s) }))];
    });
    const free = takeArrows((dir) => {
      const s = tour.get();
      if (s.view !== "look") return false;
      const ids = walkNow().stops.map((q) => q.id);
      const next = ids[ids.indexOf(s.stop) + dir];
      if (next) enter(next);
      else if (dir < 0) rise();
      else walk();
      return true;
    });
    return () => {
      off();
      free();
    };
  });
  const choose = (m: View) => (m === "walk" ? walk() : m === "look" ? look() : tour.get().view !== "above" && rise());

  const frame = (w: World) => {
    const s = tour.get();
    const el = canvas.current;
    if (!el) return;
    // names over the opened floor, never over the loader
    const on = risen && !s.moving && s.view === "above" && !s.flying ? Math.max(0, 1 - crane.current.v * 5) : 0;
    const way = middle.current;
    if (way) way.style.opacity = on > 0 && progress.current < 0.0004 ? "" : "0";
    const box = tags.current;
    if (box) {
      box.style.opacity = String(on);
      box.style.visibility = on > 0.02 ? "visible" : "hidden";
      if (on > 0.02)
        box.querySelectorAll<HTMLElement>("[data-tag]").forEach((t) => {
          const [x, y] = TAGS[t.dataset.tag!];
          const [sx, sy] = w.world.toScreen(x, y, 1.2);
          t.style.transform = `translate3d(${(sx * el.clientWidth).toFixed(1)}px, ${(sy * el.clientHeight).toFixed(1)}px, 0) translate(-50%, -50%)`;
        });
    }
    // rings on the floor
    const free = s.view === "look" && !w.rig.moving && !busy.current;
    const { x: px, y: py } = w.world.pose;
    if (free && Math.hypot(px - seenAt.current.x, py - seenAt.current.y) > 0.04) {
      seenAt.current = { x: px, y: py };
      spots.current = nextSpots(px, py);
    }
    w.world.spots(spots.current, hot.current, free ? 1 : 0);
    if (s.view === "look" && !s.flying) {
      const near = Object.entries(ROOM_POSE).reduce((a, [id, p]) => (Math.hypot(p.x - w.world.pose.x, p.y - w.world.pose.y) < a.d ? { id, d: Math.hypot(p.x - w.world.pose.x, p.y - w.world.pose.y) } : a), { id: s.stop, d: 3.4 });
      if (near.id !== s.stop) tour.set({ stop: near.id });
    } else if (s.view === "walk" && w.rig.mode === "walk") {
      const id = placeAt(w.world.pose.x, w.world.pose.y, s.stop);
      if (id !== s.stop) tour.set({ stop: id });
    }
  };

  // ------------------------------------------------------------------ mouse, touch, keys
  const drag = useRef<{ x: number; y: number; far: number } | null>(null);
  const place = (e: RPointer) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as const;
  };
  const nearest = (w: World, x: number, y: number) => {
    const el = canvas.current!;
    let [best, top] = [-1, 90];
    spots.current.forEach((p, i) => {
      const [sx, sy, z] = w.world.toScreen(p.x, p.y, 0.03);
      if (z > 1) return;
      const d = Math.hypot((sx - x) * el.clientWidth, (sy - y) * el.clientHeight);
      if (d < top && Math.hypot(p.x - w.world.pose.x, p.y - w.world.pose.y) > 0.8) [best, top] = [i, d];
    });
    return best;
  };
  const move = (e: RPointer<HTMLCanvasElement>) => {
    const w = live.current;
    if (!w) return;
    const [x, y] = place(e);
    if (tour.get().view !== "look") {
      if (e.pointerType === "mouse") w.rig.point(x * 2 - 1, y * 2 - 1);
      return;
    }
    const d = drag.current;
    if (e.pointerType === "mouse") {
      w.rig.turn(e.movementX * (d ? 0.16 : 0.085), e.movementY * (d ? 0.11 : 0.05));
      w.rig.point(x * 2 - 1, y * 2 - 1);
      hot.current = nearest(w, x, y);
      e.currentTarget.style.cursor = hot.current >= 0 ? "pointer" : "grab";
    } else if (d) w.rig.turn((e.clientX - d.x) * -0.22, (e.clientY - d.y) * -0.15);
    if (d) {
      d.far += Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y);
      [d.x, d.y] = [e.clientX, e.clientY];
    }
  };
  const down = (e: RPointer<HTMLCanvasElement>) => {
    if (tour.get().view !== "look") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, far: 0 };
  };
  const up = (e: RPointer<HTMLCanvasElement>) => {
    const w = live.current;
    const d = drag.current;
    drag.current = null;
    if (!w || !d || d.far > 9 || tour.get().view !== "look") return;
    const i = nearest(w, ...place(e));
    if (i >= 0) w.rig.goTo(spots.current[i].x, spots.current[i].y);
  };
  useEffect(() => {
    let rest = 0;
    const wheel = (e: WheelEvent) => {
      if (tour.get().view !== "look" || !root.current?.contains(e.target as Node) || (e.target as HTMLElement).closest("aside")) return;
      e.preventDefault();
      // in this mode the wheel takes a few steps, the page stays where it is
      if (Date.now() - rest < 700 || Math.abs(e.deltaY) < 12) return;
      rest = Date.now();
      live.current?.rig.step(e.deltaY < 0 ? 1 : -1);
    };
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest("input, textarea, select")) return;
      if (tour.get().view === "walk" && e.key === "Escape") return look();
      if (tour.get().view !== "look") return;
      const r = live.current?.rig;
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") r?.turn(-14, 0);
      else if (k === "arrowright" || k === "d") r?.turn(14, 0);
      else if (k === "arrowup" || k === "w") r?.step(1);
      else if (k === "arrowdown" || k === "s") r?.step(-1);
      else if (k === "escape") rise();
      else return;
      if (k.startsWith("arrow")) e.preventDefault();
    };
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
    };
  }, [live, look, rise]);

  const above = view === "above";
  const walking = view === "walk";
  return (
    <section ref={root} id="explorer" data-open-view aria-label={`Floor ${floor} in 3D`} className="h-screen-s relative min-h-[320px] overflow-hidden bg-slate">
      <canvas ref={canvas} onPointerMove={move} onPointerDown={down} onPointerUp={up} onPointerCancel={() => (drag.current = null)} onPointerLeave={() => live.current?.rig.rest()} className={`absolute inset-0 size-full transition-opacity duration-[1300ms] ${ready && risen && !moving ? "opacity-100" : "opacity-0"} ${view === "look" ? "touch-none" : "touch-pan-y"}`} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[150px] bg-gradient-to-b from-deep/60 to-transparent" />
      <div aria-hidden="true" className="scrim" />
      <div aria-hidden="true" className={`scrim-title transition-opacity duration-1000 ${above && risen ? "opacity-100" : "opacity-0"}`} />
      <div className="shell pointer-events-none absolute inset-x-0 top-4 z-[11] flex md:top-6"><BackToTower /></div>
      {/* the loader: the tower draws itself, the chosen floor is lit, and through it you come in */}
      <Rising at="centre" floor={floor} progress={() => Math.max(tour.get().loading, came.current ? Math.min(0.3, (performance.now() - came.current) / 9000) : 0)} done={ready} onRisen={() => setRisen(true)} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <noscript><img src={file("/img/rooms/pool/plan-1440.avif")} alt="The whole floor from above" className="absolute left-[4vw] top-[12svh] max-h-[76svh] w-[min(66vw,1100px)] object-contain max-md:left-0 max-md:w-full" /></noscript>
      <p role="status" className={`plain:hidden pointer-events-none absolute inset-x-0 bottom-[14%] text-center text-[15px] text-mist transition-opacity duration-500 ${risen && !moving ? "opacity-0" : "opacity-100"}`}>{risen && !moving ? "" : `Opening floor ${floor}`}</p>

      <div ref={tags} className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 max-md:hidden [@media(max-height:480px)]:hidden ${risen ? "opacity-100" : "opacity-0"}`} inert={!risen}>
        {ROOMS.map((r) => (
          <button key={r.id} type="button" data-tag={r.id} onClick={() => enter(r.id)} className="group pointer-events-auto absolute left-0 top-0 grid min-h-11 min-w-11 place-items-center">
            <span className="glass whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors duration-500 group-hover:bg-lamp group-hover:text-ink">{r.name}</span>
          </button>
        ))}
      </div>

      <StepInside on={risen && !moving && above && !flying && !goesIn} box={middle}>
        <button type="button" onClick={walk} className="cta cta-big pointer-events-auto">{DOOR}Step inside</button>
      </StepInside>

      <div className={`transition-opacity duration-1000 ${risen ? "opacity-100" : "pointer-events-none opacity-0"}`} inert={!risen}>
        {/* always in reach: the rooms, and the way out of the walk */}
        <div className={`shell pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-end gap-2 transition-transform duration-700 ease-soft md:top-6 ${panel ? "md:-translate-x-[190px]" : ""}`}>
          <button type="button" tabIndex={walking ? 0 : -1} aria-hidden={!walking} onClick={look} className={`glass pointer-events-auto flex min-h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-[opacity,transform,background-color] duration-700 ease-soft hover:bg-line/70 ${walking ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-3 opacity-0"}`}>
            {ICONS.close}Exit walk
          </button>
          <button type="button" onClick={() => tour.set({ panel: true })} tabIndex={panel ? -1 : 0} className={`glass flex min-h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-[opacity,background-color] duration-500 hover:bg-line/70 ${panel ? "opacity-0" : "pointer-events-auto opacity-100"}`}>
            {ICONS.rooms}<span className="max-sm:sr-only">Rooms</span>
          </button>
        </div>

        <div className="shell pointer-events-none absolute inset-x-0 bottom-0 flex flex-col pb-5 md:pb-8">
          <div aria-live="polite" className="max-w-[560px] md:max-w-[min(560px,46vw)]">
            {above ? (
              <>
                <Words as="h1" text={`Floor ${floor}`} className="t-xl wide:[@media(max-height:720px)]:text-[30px]" />
                <p className="lead mt-2 wide:[@media(max-height:720px)]:text-[14px] wide:[@media(max-height:720px)]:leading-snug">{homeLead(floor)}</p>
                <p className="mt-1.5 text-[14px] text-mist">{floorNote(floor)}</p>
                <PriceButton floor={floor} className="link pointer-events-auto mt-1 text-[15px]" />
              </>
            ) : (
              <>
                <p className="text-[14px] font-semibold text-lamp">Floor {floor}</p>
                <Words as="h1" text={now.name} className="t-lg mt-1" />
                <Words text={now.text} delay={0.12} className="lead mt-2" />
              </>
            )}
          </div>
          <div className={`pointer-events-auto transition-[height,margin] duration-700 ease-soft ${walking ? "mt-3 h-9" : "mt-1 h-0"}`}>
            <WayLine stops={walkNow().stops} now={stop} progress={() => live.current?.rig.progress ?? 0} onPick={leap} on={walking} />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="pointer-events-auto min-w-0"><Segments items={MODES} value={view} onPick={choose} label="How to explore" disabled={!ready} /></div>
            <SkyControl className="pointer-events-auto shrink-0" />
          </div>
        </div>
        <p className={`pointer-events-none absolute inset-x-0 top-[36px] text-center text-[14px] text-stone/90 transition-opacity duration-700 max-md:top-[76px] max-md:px-8 ${view === "look" && !flying ? "opacity-100" : "opacity-0"}`}>
          <span className="hidden [@media(hover:hover)]:inline">Move the mouse to look around. Click a ring on the floor to walk there.</span>
          <span className="[@media(hover:hover)]:hidden">Swipe to look around. Tap a ring on the floor to walk there.</span>
        </p>
      </div>

      <aside aria-label={`Rooms on floor ${floor}`} className={`max-md:plain:hidden glass glass-deep absolute bottom-3 right-3 top-[72px] z-20 flex w-[316px] max-w-[calc(100vw-1.5rem)] flex-col gap-3 rounded-[26px] px-6 pb-4 pt-5 transition-[transform,opacity] duration-700 ease-soft md:bottom-[100px] md:right-[max(1.25rem,5vw)] md:top-6 md:[@media(max-height:480px)]:bottom-3 ${panel ? "translate-x-0 opacity-100" : "translate-x-[calc(100%+6vw)] opacity-0"}`} inert={!panel}>
        <div className="flex items-center justify-between">
          <h2 className="t-md">Rooms</h2>
          <button type="button" aria-label="Close" className="-mr-2 grid size-11 place-items-center rounded-full transition-colors duration-500 hover:bg-stone/10" onClick={() => tour.set({ panel: false })}>{ICONS.close}</button>
        </div>
        {/* a phone held sideways has room for the list only */}
        <div className="[@media(max-height:480px)]:hidden"><MiniPlan room={above ? null : stop} onPick={enter} lakeUp floor={floor} /></div>
        <ul className="-mx-1 grid overflow-y-auto px-1 [scrollbar-width:thin]">
          {ROOMS.map((r) => {
            const on = !above && r.id === stop;
            return (
              <li key={r.id}>
                <button type="button" aria-pressed={on} disabled={!ready} onClick={() => enter(r.id)} className={`relative flex min-h-[min(44px,5.2vh)] [@media(max-height:480px)]:min-h-11 w-full items-center justify-between gap-2 border-b border-stone/12 text-left text-[15px] transition-[padding] duration-500 ease-soft ${on ? "pl-[18px] font-semibold" : "hover:pl-2"}`}>
                  <span aria-hidden="true" className={`absolute left-0 size-[9px] rounded-full bg-lamp transition-transform duration-500 ease-soft ${on ? "scale-100" : "scale-0"}`} />
                  <span>{r.name}</span>
                  <span className="shrink-0 text-[13px] font-normal text-mist">{r.area} m²</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-3 pt-2 text-[14px]">
          <PriceButton floor={floor} className="link text-lamp" />
        </div>
      </aside>
    </section>
  );
}
