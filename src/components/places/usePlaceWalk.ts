"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { whenAwake } from "@/lib/awake";
import { canDraw } from "@/lib/canDraw";
import { afterFirstPicture } from "@/lib/firstPicture";
import { ScrollTrigger, gsap, prefersReduced, useGSAP, measureFirst } from "@/lib/gsap";
import { perSecond } from "@/lib/pace";
import { ownStops } from "@/lib/parts";
import { placeScroll, waitAt } from "@/lib/scroll";
import type { Guide } from "@/webgl/places/Guide";
import type { PlaceWorld } from "@/webgl/places/PlaceWorld";
import type { Stage } from "@/webgl/places/stage";
import type { Mark } from "@/webgl/places/way";

/** what the page needs from the guide, whatever it walks through */
type Leader = Pick<Guide, "progress" | "calm" | "circling" | "leash" | "walkTo" | "leap" | "settle" | "point" | "rest" | "turn" | "circle" | "leave" | "update">;
export type Built<W extends Stage = PlaceWorld> = { world: W; guide: Leader };
type Options<W extends Stage> = {
  /** id of the held section */
  id: string;
  section: RefObject<HTMLElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  /** seconds of the whole way, and its stops. Known before the 3D is there, so the page has its length from the beginning */
  time: number;
  marks: Mark[];
  build: (canvas: HTMLCanvasElement, small: boolean, onLost: () => void) => Promise<Built<W>>;
  /** called once, when the first picture stands */
  onReady?: (b: Built<W>) => void;
};
/** a little scroll after the last step, so that the end of the walk is a place and not a moment */
const REST = 0.45;
/** the page waits this long for the 3D before it lets the visitor pass */
const PATIENCE = 9000;

/** A held section whose scroll leads through a place: loading, pace, turning the head, stops for the arrows, and tidying up. */
export function usePlaceWalk<W extends Stage = PlaceWorld>({ id, section, canvas, time, marks, build, onReady }: Options<W>) {
  const built = useRef<Built<W> | null>(null);
  const p = useRef(0);
  const loaded = useRef(0);
  const [ready, setReady] = useState(false);
  const [flat, setFlat] = useState(false);
  const [stop, setStop] = useState(marks[0].id);
  /** the visitor has left the first view: its words go */
  const [begun, setBegun] = useState(false);
  const start = useRef(build);
  const told = useRef(onReady);
  useEffect(() => {
    start.current = build;
    told.current = onReady;
  });

  const steps = useCallback(() => time * perSecond(), [time]);
  /** part of the scroll that belongs to the way */
  const share = useCallback(() => steps() / (steps() + window.innerHeight * REST), [steps]);

  useGSAP(
    (_, safe) => {
      if (flat || !section.current || !safe) return;
      const see = (s: ScrollTrigger) => void (p.current = s.progress);
      const hold = safe(() => {
        // it may come a moment after the parts below it, but it must be measured before them
        measureFirst(ScrollTrigger.create({ id, trigger: section.current, start: "top top", end: () => `+=${Math.round(steps() / share())}`, pin: true, anticipatePin: 1, invalidateOnRefresh: true, onUpdate: see, onRefresh: see }));
      });
      return afterFirstPicture(hold as () => void);
    },
    { dependencies: [flat], revertOnUpdate: true },
  );

  useEffect(() => {
    const el = canvas.current;
    const host = section.current;
    if (!el || !host || flat) return;
    let gone = false;
    let mine: Built<W> | null = null;
    let seen = true;
    let before = 0;
    let waiting = 0;
    const small = window.matchMedia("(max-width: 820px), (pointer: coarse)").matches && window.innerWidth < 1100;
    const fail = (e?: unknown) => {
      if (gone) return;
      if (e) console.error(`${id}:`, e);
      setFlat(true);
    };
    const frame = (now: number) => {
      const ms = Math.min(250, Math.max(1, now - before));
      before = now;
      if (!mine?.world.ready) {
        // the first turn of the wheel must not run past a walk that is still loading
        if (waiting && performance.now() - waiting < PATIENCE) waitAt(id, 0.002);
        return;
      }
      if (!seen || document.hidden) return;
      const { world, guide } = mine;
      const dt = Math.min(0.05, ms / 1000);
      if (!guide.circling) {
        guide.walkTo(p.current / share());
        waitAt(id, guide.progress > 0.985 && guide.leash >= 1 ? 1 : guide.leash * share());
        const back = guide.settle();
        if (back !== null) placeScroll(id, back * share());
        const t = guide.progress + 0.004;
        const here = [...marks].reverse().find((m) => m.say / time <= t) ?? marks[0];
        setStop(here.id);
        setBegun(guide.progress * time > 1.7);
      }
      const moving = guide.update(dt);
      if (world.frame(dt, moving)) world.measure(ms);
    };
    const off = whenAwake(() => {
      if (!canDraw()) return fail();
      waiting = performance.now();
      start.current(el, small, () => fail())
        .then(async (b) => {
          if (gone) return b.world.dispose();
          mine = built.current = b;
          b.guide.calm = prefersReduced();
          b.world.resize(host.clientWidth, host.clientHeight);
          if (process.env.NODE_ENV !== "production") Object.assign(window, { place: b });
          const busy = marks[1] ?? marks[0];
          await b.world.start(
            (k) => (loaded.current = k),
            () => {
              b.guide.walkTo(busy.at / time, true);
              b.guide.update(0);
            },
          );
          if (gone) return;
          b.guide.walkTo(p.current / share(), true);
          setReady(true);
          told.current?.(b);
        })
        .catch(fail);
    });
    gsap.ticker.add(tick);
    function tick() {
      frame(performance.now());
    }
    const ro = new ResizeObserver(() => mine?.world.resize(host.clientWidth, host.clientHeight));
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(host);
    return () => {
      gone = true;
      off();
      gsap.ticker.remove(tick);
      ro.disconnect();
      io.disconnect();
      built.current = null;
      mine?.world.dispose();
    };
  }, [canvas, section, id, flat, time, marks, share]);

  /** a stop of the walk, with a soft change of picture */
  const leap = useCallback(
    (to: string) => {
      const m = marks.find((q) => q.id === to);
      const b = built.current;
      if (!m) return;
      const at = Math.min(1, m.at / time + (m.at ? 0.004 : 0));
      placeScroll(id, at * share());
      b?.guide.leap(at);
    },
    [id, marks, share, time],
  );
  useEffect(() => ownStops(id, ({ from, length }) => marks.map((m) => ({ y: from + 2 + length * share() * Math.min(1, m.at / time + (m.at ? 0.004 : 0)), go: () => leap(m.id) }))), [id, leap, marks, share, time]);

  // ------------------------------------------------------------------ the head of the visitor
  const last = useRef<[number, number] | null>(null);
  const hand = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button || !built.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      last.current = [e.clientX, e.clientY];
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const g = built.current?.guide;
      if (!g) return;
      if (last.current) {
        const k = e.pointerType === "mouse" ? 0.16 : 0.24;
        g.turn((e.clientX - last.current[0]) * k, e.pointerType === "mouse" ? -(e.clientY - last.current[1]) * k * (g.circling ? -1 : 1) : 0);
        last.current = [e.clientX, e.clientY];
      } else if (e.pointerType === "mouse") g.point((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    },
    onPointerUp: () => void (last.current = null),
    onPointerCancel: () => void (last.current = null),
    onPointerLeave: () => built.current?.guide.rest(),
  };
  /** how far, counted in stops: 1.5 = half way between the second and the third */
  const progress = () => {
    const t = (built.current?.guide.progress ?? 0) * time;
    const i = marks.findLastIndex((m) => m.say <= t + 0.001);
    const end = marks[i + 1]?.say ?? time;
    return i + Math.min(1, (t - marks[i].say) / Math.max(0.1, end - marks[i].say));
  };
  return { built, ready, flat, stop, begun, leap, hand, progress, loaded: () => loaded.current };
}
