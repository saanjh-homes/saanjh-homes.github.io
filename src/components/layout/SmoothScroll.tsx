"use client";
import { usePath } from "@/lib/path";
import { useEffect, type ReactNode } from "react";
import { REDUCED, ScrollSmoother, ScrollTrigger, gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { setScroll, startTrip, watchHand } from "@/lib/scroll";
import { tour } from "@/lib/tour";

/** Starts smooth scrolling before the sections set up their own scroll animations. */
function SmoothStart() {
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add({ move: "(prefers-reduced-motion: no-preference)", still: REDUCED }, (c) => {
      // a phone scrolls softly by itself. With the smoother there, held sections are moved after the finger and shake: without it they are fixed to the screen
      if (c.conditions?.still || ScrollTrigger.isTouch === 1) return;
      const s = ScrollSmoother.create({ wrapper: "#smooth-wrapper", content: "#smooth-content", smooth: 1.15, smoothTouch: false, effects: false, ignoreMobileResize: true });
      return () => s.kill();
    });
  });
  return null;
}

export function scrollToId(id: string, smooth = true) {
  const el = document.getElementById(id);
  if (!el) return false;
  const s = ScrollSmoother.get();
  const t = ScrollTrigger.getById(id);
  // the visitor comes back to the floor he has chosen, not to the first one
  const { chosen, floor } = tour.get();
  const part = id === "floors" && chosen ? (floor - 1) / 39 : 0;
  const y = t ? t.start + 2 + (t.end - t.start - 4) * part : s ? s.offset(el, "top top") : el.getBoundingClientRect().top + window.scrollY;
  startTrip();
  // without the smoother a long way would run through every section on it: there the page goes at once
  const near = Math.abs(y - window.scrollY) < window.innerHeight * 2;
  if (s) s.scrollTo(y, smooth);
  else window.scrollTo({ top: y, behavior: smooth && near && !prefersReduced() ? "smooth" : "auto" });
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
    const raf = requestAnimationFrame(measure);
    document.fonts?.ready.then(() => alive && ScrollTrigger.refresh());
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [path]);

  return (
    <>
      <SmoothStart />
      <div id="smooth-wrapper" className="relative z-10">
        <div id="smooth-content">{children}</div>
      </div>
    </>
  );
}
