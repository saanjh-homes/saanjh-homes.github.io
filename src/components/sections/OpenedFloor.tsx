"use client";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useSyncExternalStore } from "react";
import { GROUPS, floorNote, groupNo, groupOf } from "@/data/floors";
import { director } from "@/lib/director";
import { ScrollTrigger, prefersReduced } from "@/lib/gsap";
import { hold, journey, waits } from "@/lib/journey";
import { lockScroll as lock, placeScroll } from "@/lib/scroll";
import { homeLink, insideLink, pickFloor, tour, tourLooks } from "@/lib/tour";
import { PageLink } from "@/components/layout/Curtain";
import { PriceButton } from "@/components/contact/PriceButton";
import { Words } from "@/components/ui/Reveal";
import { useTick } from "@/components/world/useTick";
import { StepInside, DOOR } from "@/components/ui/StepInside";
import { fromAbove } from "@/webgl/world/fromAbove";
import { FloorLoader } from "./FloorLoader";

/** how close the camera has come since the loader went, and how far it stands from its place after a change of floor, in metres */
const way = { near: 0, up: 0, slide: 1 };
/** seconds the camera takes for the last metres */
const NEAR = 2.8;

export function openFloor(floor: number) {
  const s = journey.get();
  if (s.floor) return;
  way.near = 0;
  way.slide = 1;
  pickFloor(floor);
  lock(true);
  journey.set({ floor, next: 0, open: false, shown: false, wanted: true, scene: "floor", loads: s.loads + 1 });
}
/** the visitor stands in front of the tower again */
const closeFloor = () => {
  const { floor, next } = journey.get();
  if (!floor) return;
  journey.set({ floor: 0, next: 0, open: false, shown: false, scene: null });
  lock(false);
  // the page stands where this floor belongs, so the tower keeps the floor the visitor has just seen
  placeScroll("floors", ((next || floor) - 1) / 39);
};
/** another floor. With the same interior the camera only goes up or down, another one comes behind the loader */
const change = (floor: number) => {
  const s = journey.get();
  if (floor < 1 || floor > 40 || s.next || !s.shown) return;
  pickFloor(floor);
  director.setScrollFloor(floor);
  if (groupNo(floor) !== groupNo(s.floor)) return journey.set({ next: floor, loads: s.loads + 1 });
  hold.world?.world.dissolve();
  way.up = floor > s.floor ? -2.4 : 2.4;
  way.slide = 0;
  journey.set({ floor });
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
  const floor = journey.use((s) => s.floor);
  const webgl = tour.use((s) => s.webgl);
  const shown = journey.use((s) => s.floor > 0 && s.shown && !s.next);
  const here = useSyncExternalStore(never, () => true, () => false);

  useTick("floor", (w, dt) => {
    const s = journey.get();
    if (!s.floor) return;
    if (!s.open || s.next) {
      // the loader stands in front (FloorLoader.tsx), WorldLayer gets everything ready
      if (!s.covered) return;
      if (s.next) return journey.set({ floor: s.next, next: 0, open: false, shown: false });
      if (waits(s)) return;
      way.near = 0;
      way.slide = 1;
      w.world.setLooks(tourLooks("evening"));
      w.world.arrive();
      journey.set({ open: true });
    }
    w.world.air = 0;
    const still = prefersReduced();
    if (s.shown) way.near = still ? 1 : Math.min(1, way.near + dt / NEAR);
    way.slide = still ? 1 : Math.min(1, way.slide + dt / 1.6);
    const near = 1 - (1 - way.near) ** 3;
    w.rig.hold(fromAbove(w.world, s.floor, near, way.up * (1 - way.slide) ** 3));
  });
  // when the visitor leaves for another page, the scroll must be free again
  useEffect(
    () => () => {
      lock(false);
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
    if (!webgl && floor) closeFloor();
  }, [webgl, floor]);

  // keyboard and screen reader follow: into the opened floor, and back to the button afterwards
  const box = useRef<HTMLDivElement>(null);
  const was = useRef(0);
  useEffect(() => {
    if (shown) box.current?.focus({ preventScroll: true });
    if (was.current && !floor) document.querySelector<HTMLElement>("#floors .cta")?.focus({ preventScroll: true });
    was.current = floor;
  }, [shown, floor]);

  if (!here) return null;
  const g = GROUPS[groupOf(floor || 1)];
  return createPortal(
    <>
      <FloorLoader onBack={closeFloor} />
      {floor > 0 && (
        <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Floor ${floor}`} className="outline-none fixed inset-0 z-30 flex touch-none flex-col justify-end text-stone">
          <div aria-hidden="true" className={`scrim transition-opacity duration-700 ${shown ? "opacity-100" : "opacity-0"}`} />
          <StepInside on={shown}>
            <PageLink href={insideLink(floor)} className="cta cta-big pointer-events-auto">{DOOR}Step inside</PageLink>
          </StepInside>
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
              <div role="group" aria-label="Other floors" className="glass flex items-center rounded-full p-1">
                <button type="button" aria-label="One floor down" className="step" disabled={floor <= 1} onClick={() => change(floor - 1)}>{ARROW(true)}</button>
                <span aria-hidden="true" className="min-w-9 text-center font-display text-[20px] leading-none">{floor}</span>
                <button type="button" aria-label="One floor up" className="step" disabled={floor >= 40} onClick={() => change(floor + 1)}>{ARROW(false)}</button>
              </div>
              <PriceButton floor={floor} className="link text-[15px]" />
              <button type="button" className="ghost ml-auto max-sm:ml-0" onClick={closeFloor}>Back to the tower</button>
            </div>
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}
