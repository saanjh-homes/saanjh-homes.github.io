"use client";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useSyncExternalStore } from "react";
import { GROUPS, floorNote, groupOf } from "@/data/floors";
import { director } from "@/lib/director";
import { ScrollTrigger, prefersReduced } from "@/lib/gsap";
import { hold, journey, waits } from "@/lib/journey";
import { lockScroll as lock, placeScroll } from "@/lib/scroll";
import { homeLink, pickFloor, tour, tourLooks } from "@/lib/tour";
import { PageLink } from "@/components/layout/Curtain";
import { PriceButton } from "@/components/contact/PriceButton";
import { Words } from "@/components/ui/Reveal";
import { useTick } from "@/components/world/useTick";
import type { Pose } from "@/webgl/world/HomeWorld";
import { floorFlight, floorReady, groupNo, isTall, onlyFloor, prepareFloor } from "@/webgl/world/flight";
import { ABOVE, aboveFor } from "@/webgl/world/rig";

/** where the flight is going: 1 = open the floor, 0 = back to the tower */
const plan = { to: 0, next: 0, pictures: "", alone: "", from: 0, slide: 1 };
// tests stop the flight anywhere with this (website-tools/tests/still_flight.py)
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") Object.assign(window, { flightPlan: plan });
export function openFloor(floor: number) {
  if (journey.get().floor) return;
  plan.to = 1;
  plan.next = 0;
  pickFloor(floor);
  lock(true);
  journey.set({ floor, flight: 0, wanted: true, scene: "floor" });
}
/** the visitor stands in front of the tower again */
const leave = () => {
  const { floor } = journey.get();
  plan.to = plan.next = 0;
  journey.set({ floor: 0, flight: 0, scene: null });
  lock(false);
  // the page stands where this floor belongs, so the tower keeps the floor the visitor has just seen
  placeScroll("floors", (floor - 1) / 39);
};
const closeFloor = () => {
  // still waiting for the flight: there is no way back to fly
  if (waits()) return leave();
  plan.to = 0;
  plan.next = 0;
};
/** another floor: the ceiling goes on, the camera moves to the terraces of the next floor and that one opens */
const change = (floor: number) => {
  if (floor < 1 || floor > 40 || plan.next) return;
  plan.next = floor;
  pickFloor(floor);
  director.setScrollFloor(floor);
};

export function OpenButton({ floor }: { floor: number }) {
  const webgl = tour.use((s) => s.webgl);
  if (!webgl) return <PageLink href={homeLink(undefined, floor)} className="cta narrow:w-full wide:self-start">See a full-floor home</PageLink>;
  return <button type="button" className="cta narrow:w-full wide:self-start" onClick={() => openFloor(floor)}>Open floor {floor}</button>;
}

const ARROW = (down: boolean) => (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={down ? "rotate-180" : ""}><path d="m2 8 4-4 4 4" /></svg>
);

const never = () => () => undefined;
/** The chosen floor, open from above, with the way inside. */
export function OpenedFloor() {
  // only what changes the words on the page: the flight itself moves on every picture and must not draw the page again
  const floor = journey.use((s) => s.floor);
  const webgl = tour.use((s) => s.webgl);
  const late = journey.use((s) => s.flight > 0.52);
  const open = journey.use((s) => s.flight > 0.93);
  const moving = tour.use((s) => s.moving);
  const here = useSyncExternalStore(never, () => true, () => false);
  const lit = useRef(false);
  const shown = floor > 0 && open;

  useTick("floor", (w, dt) => {
    const s = journey.get();
    if (!s.floor) return;
    // the loader stands in front (FlightLoader.tsx), WorldLayer gets everything ready
    if (waits(s)) return;
    if (!s.flight && !floorReady(w.world, s.floor)) return journey.set({ fit: 0, part: 0 });
    if (!lit.current) {
      lit.current = true;
      w.world.setLooks(tourLooks("evening"));
      if (!s.flight) w.world.arrive();
    }
    const key = `${plan.next || s.floor}${isTall(w.world.aspect)}`;
    if (plan.pictures !== key) {
      plan.pictures = key;
      void prepareFloor(w.world, plan.next || s.floor).catch(() => undefined);
    }
    // arrived: the pictures of the floor before are not needed any more
    if (s.flight === 1 && !plan.next && plan.alone !== key) {
      plan.alone = key;
      onlyFloor(w.world, s.floor);
      journey.set({ fit: groupNo(s.floor) });
    }
    w.world.air = 0;
    // the way up is ready before it starts. Only a change to other floors, or a turned phone, waits in front of the terraces
    void w.world.settle();
    const time = prefersReduced() ? 0.01 : 7;
    let t = s.flight;
    const goal = plan.next ? 0.5 : plan.to;
    const step = dt / time;
    const here_ = floorReady(w.world, s.floor);
    const top = !here_ ? (plan.slide < 1 || t >= 0.5 ? 0.5 : 0) : plan.slide < 1 ? 0.5 : !w.world.settled ? 0.53 : 1;
    if (t < goal) t = Math.min(goal, t + step, Math.max(t, top));
    else if (t > goal) t = Math.max(goal, t - step * 1.35);
    if (plan.next && t <= 0.5001 && floorReady(w.world, plan.next)) {
      const f = plan.next;
      plan.next = 0;
      if (groupNo(f) !== groupNo(s.floor)) {
        // into the picture of the next terraces: a soft change, while the camera comes up or down the last metres
        w.world.dissolve();
        plan.from = f > s.floor ? -2.6 : 2.6;
        plan.slide = 0;
      }
      journey.set({ floor: f });
    }
    if (plan.slide < 1) plan.slide = Math.min(1, plan.slide + dt / 2.2);
    const u = 1 - plan.slide;
    const pass = { dz: plan.from * u * u * u };
    const pose: Pose = { ...ABOVE };
    const cut = director.scene?.cutout() ?? { x: 0, y: 0, w: 1, h: 1 };
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    floorFlight(w.world, s.floor, t + (e - t) * 0.3, cut, w.world.aspect, pose, aboveFor(w.world.aspect), pass);
    w.rig.hold(pose);
    if (t !== s.flight || plan.slide < 1) {
      w.world.touch();
      journey.set({ flight: t });
    }
    if (plan.to === 0 && t <= 0.0005) {
      lit.current = false;
      leave();
    }
  });
  // when the visitor leaves for another page, the scroll must be free again
  useEffect(
    () => () => {
      lock(false);
      plan.to = plan.next = 0;
      plan.pictures = plan.alone = "";
      hold.world = null;
    },
    [],
  );
  useEffect(() => {
    if (!floor) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeFloor();
      else if (e.key === "ArrowUp") change(journey.get().floor + 1);
      else if (e.key === "ArrowDown") change(journey.get().floor - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [floor]);

  // a turned phone or a window of another size changes the length of the page: it is put back to this floor, or other sections would show through
  useEffect(() => {
    if (!floor) return;
    const back = () => placeScroll("floors", (floor - 1) / 39);
    ScrollTrigger.addEventListener("refresh", back);
    return () => ScrollTrigger.removeEventListener("refresh", back);
  }, [floor]);

  // the graphics card gave up on the way: back to the page, or it would stay locked
  useEffect(() => {
    if (!webgl && floor) leave();
  }, [webgl, floor]);

  // keyboard and screen reader follow: into the opened floor, and back to the button afterwards
  const box = useRef<HTMLDivElement>(null);
  const was = useRef(0);
  useEffect(() => {
    if (shown) box.current?.focus({ preventScroll: true });
    if (was.current && !floor) document.querySelector<HTMLElement>("#floors .cta")?.focus({ preventScroll: true });
    was.current = floor;
  }, [shown, floor]);

  if (!here || !floor) return null;
  const g = GROUPS[groupOf(floor)];
  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Floor ${floor}`} className="outline-none fixed inset-0 z-30 flex touch-none flex-col justify-end text-stone">
      {moving && late && !shown && <p role="status" className="absolute inset-x-0 top-1/2 text-center">Getting floor {floor} ready</p>}
      <div aria-hidden="true" className={`scrim transition-opacity duration-700 ${shown ? "opacity-100" : "opacity-0"}`} />
      <div inert={!shown} className={`shell relative flex flex-col gap-4 pb-5 transition-opacity duration-700 md:pb-8 ${shown ? "opacity-100" : "opacity-0"}`}>
        {shown && (
          <div aria-live="polite" className="max-w-[560px]">
            <p className="text-[14px] font-semibold text-lamp">{g.name}</p>
            <Words as="h2" text={`Floor ${floor}`} className="t-xl mt-1" />
            <Words text={g.text} delay={0.12} className="lead mt-2 max-md:hidden" />
            <p className="mt-1.5 text-[14px] text-mist">{floorNote(floor)}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <PageLink href={homeLink(undefined, floor)} className="cta">Step inside</PageLink>
          <div role="group" aria-label="Other floors" className="glass flex items-center rounded-full p-1">
            <button type="button" aria-label="One floor down" className="step" disabled={floor <= 1} onClick={() => change(floor - 1)}>{ARROW(true)}</button>
            <span aria-hidden="true" className="min-w-9 text-center font-display text-[20px] leading-none">{floor}</span>
            <button type="button" aria-label="One floor up" className="step" disabled={floor >= 40} onClick={() => change(floor + 1)}>{ARROW(false)}</button>
          </div>
          <PriceButton floor={floor} className="link text-[15px]" />
          <button type="button" className="ghost ml-auto max-sm:ml-0" onClick={closeFloor}>Back to the tower</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
