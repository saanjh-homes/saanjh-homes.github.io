"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Mark } from "@/components/ui/Mark";
import { Rising } from "@/components/ui/Rising";
import { SITE } from "@/data/site";
import { arriving, beginOpening, endOpening } from "@/lib/opening";

/** on a very slow line the words do not wait for the picture any longer than this, milliseconds */
const MOST = 9000;
let before = false;

/**
 * The first thing on the homepage: dark ground, and the forty floors draw themselves exactly where the tower stands a moment later.
 * The ground goes, the lines turn into the building, and then the menu and the words come in.
 */
export function Loader() {
  const box = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const [late, setLate] = useState(false);
  /** seen once in this visit: the second time it is shorter */
  const [again] = useState(() => before);

  useLayoutEffect(() => {
    beginOpening();
    return () => document.documentElement.classList.remove("opening", "opened");
  }, []);
  useEffect(() => {
    before = true;
    const el = box.current;
    const id = window.setTimeout(() => setLate(true), MOST);
    // the page waits at its top until the loader is over
    const hold = (e: Event) => document.documentElement.classList.contains("opening") && e.cancelable && e.preventDefault();
    el?.addEventListener("wheel", hold, { passive: false });
    el?.addEventListener("touchmove", hold, { passive: false });
    return () => {
      window.clearTimeout(id);
      el?.removeEventListener("wheel", hold);
      el?.removeEventListener("touchmove", hold);
    };
  }, []);

  return (
    <div ref={box} data-lenis-prevent className="loader fixed inset-0 z-[80] max-h-[100lvh] text-stone">
      <div aria-hidden="true" className="loader-ground absolute inset-0 bg-slate" />
      <Rising at="scene" pace={again ? 1.7 : 1} progress={() => arriving.part()} done={() => arriving.done || late} onRisen={endOpening} onFloor={(n) => count.current && (count.current.textContent = String(n))} />
      <div className="loader-words absolute inset-0">
        <div aria-hidden="true" className="shell flex h-[64px] items-center gap-2.5 md:h-[74px]">
          <Mark />
          <span className="font-display text-[25px] leading-none">{SITE.name}</span>
        </div>
        <p aria-hidden="true" className="shell absolute inset-x-0 bottom-0 flex items-baseline gap-3 pb-7 md:pb-9">
          <span ref={count} className="font-display text-[clamp(4.2rem,8.4vw,8rem)] leading-[0.8] tabular-nums text-lamp">1</span>
          <span className="text-[15px] text-mist">of 40 floors</span>
        </p>
        <p role="status" className="sr-only">The page is opening</p>
      </div>
    </div>
  );
}
