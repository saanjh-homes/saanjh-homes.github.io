"use client";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);
  gsap.defaults({ ease: "power3.out", duration: 0.9 });
  // the address bar of a phone changes the height while scrolling: do not measure again for that
  // SmoothScroll measures once when the page and its fonts are ready, so the events of the first load are left out
  ScrollTrigger.config({ ignoreMobileResize: true, autoRefreshEvents: "visibilitychange,resize" });
  if (process.env.NODE_ENV !== "production") Object.assign(window, { __g: { gsap, ScrollTrigger } });
}

export const REDUCED = "(prefers-reduced-motion: reduce)";
export const prefersReduced = () => typeof window !== "undefined" && window.matchMedia(REDUCED).matches;
export { gsap, useGSAP, ScrollTrigger, SplitText };
