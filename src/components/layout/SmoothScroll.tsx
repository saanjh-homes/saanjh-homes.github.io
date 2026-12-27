"use client";
import { useEffect, type ReactNode } from "react";
import { ScrollTrigger, prefersReduced, useGSAP } from "@/lib/gsap";
import { usePath } from "@/lib/path";
import { glideTo, setScroll, startSmooth, startTrip, watchHand } from "@/lib/scroll";
import { onStand, pageStands, whenStands } from "@/lib/standing";
import { tour } from "@/lib/tour";

/** Starts soft scrolling before the sections set up their own scroll animations. */
function SmoothStart() {
  useGSAP(() => startSmooth());
  return null;
}

export function scrollToId(id: string, smooth = true) {
  const el = document.getElementById(id);
  if (!el) return false;
  // the way to a lower part is only known when that part stands
  if (!pageStands()) {
    whenStands(() => scrollToId(id, smooth));
    return true;
  }
  const t = ScrollTrigger.getById(id);
  // the visitor comes back to the floor he has chosen, not to the first one
  const { chosen, floor } = tour.get();
  const part = id === "floors" && chosen ? (floor - 1) / 39 : 0;
  const y = t ? t.start + 2 + (t.end - t.start - 4) * part : el.getBoundingClientRect().top + window.scrollY;
  startTrip();
  const far = Math.abs(y - window.scrollY) / window.innerHeight;
  // on a phone a long way would run through every section on it: there the page goes at once
  const slides = ScrollTrigger.isTouch !== 1 || far < 2;
  if (smooth && slides && !prefersReduced()) glideTo(y, Math.min(2.1, 1.2 + far * 0.06));
  else setScroll(y);
  return true;
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const path = usePath();
  useEffect(() => watchHand(), []);
  useEffect(() => {
    // new page: start at the top, then measure again once pictures and fonts have their size
    setScroll(0);
    const id = window.location.hash.slice(1);
    let alive = true;
    const measure = () => {
      if (!alive) return;
      ScrollTrigger.refresh();
      if (id) scrollToId(id, false);
    };
    // once more when the lower part of the page has come to life. Not under a moving finger: then after it
    const off = onStand(() => (id ? measure() : ScrollTrigger.refresh(true)));
    // the fonts change the height of the text: measure when they are there, and only once. A slow font does not hold anything up
    const slow = window.setTimeout(measure, 700);
    const raf = requestAnimationFrame(() => {
      if (document.fonts?.status === "loading") void document.fonts.ready.then(measure);
      else {
        window.clearTimeout(slow);
        measure();
      }
    });
    return () => {
      alive = false;
      off();
      window.clearTimeout(slow);
      cancelAnimationFrame(raf);
    };
  }, [path]);

  return (
    <>
      <SmoothStart />
      <div className="relative z-10">{children}</div>
    </>
  );
}
