"use client";
import { ScrollSmoother, ScrollTrigger } from "./gsap";

let quiet = 0;
/** true while the page moves its own scroll, so that the menu bar does not react to it */
export const isQuiet = () => performance.now() - quiet < 160;

/** holds the page in place, or lets it go again */
export const lockScroll = (on: boolean) => {
  const s = ScrollSmoother.get();
  if (s) s.paused(on);
  else document.documentElement.style.overflow = on ? "hidden" : "";
};
/** the page is on its way to a link: nothing may hold it before it is there */
let trip = 0;
export const startTrip = () => {
  trip = performance.now() + 2500;
};
export const onTrip = () => performance.now() < trip;

/** until when a wheel, a finger or a key can still be moving the page */
let hand = 0;
/** notes every push. The End key means the end of the page, so it counts as a trip */
export function watchHand() {
  const push = (ms: number) => () => (hand = performance.now() + ms);
  const key = (e: KeyboardEvent) => {
    if (e.key === "End" || (e.metaKey && e.key === "ArrowDown")) startTrip();
    else if (e.key === "PageDown" || e.key === "ArrowDown" || e.key === " ") push(900)();
  };
  const [wheel, finger] = [push(700), push(4000)];
  window.addEventListener("wheel", wheel, { passive: true });
  window.addEventListener("touchmove", finger, { passive: true });
  window.addEventListener("keydown", key);
  return () => {
    window.removeEventListener("wheel", wheel);
    window.removeEventListener("touchmove", finger);
    window.removeEventListener("keydown", key);
  };
}
let loose = false;
/** The page waits at a part of a pinned section, 0 to 1, until the picture has come this far. Who drags the scroll bar, presses End or follows a link gets through. */
export function waitAt(id: string, p: number) {
  const t = ScrollTrigger.getById(id);
  if (!t) return;
  const y = Math.round(t.start + (t.end - t.start) * p);
  if (p >= 1 || window.scrollY <= y + 1) loose = false;
  else if (loose || onTrip() || performance.now() > hand) loose = true;
  else holdScroll(y);
}

/** the scroll may go to y and not further. The page itself still comes to a soft stop */
export function holdScroll(y: number) {
  quiet = performance.now();
  window.scrollTo(0, y);
}

/** puts the page at y without a visible move */
export function setScroll(y: number) {
  const s = ScrollSmoother.get();
  if (!s) return window.scrollTo(0, y);
  // sent to where it already is, the smoother waits for a scroll that never comes and swallows the next link. One pixel is enough
  const same = Math.abs(window.scrollY - y) < 1;
  if (same && Math.abs(s.scrollTop() - y) < 1) return;
  s.scrollTop(same ? y + 1 : y);
}

/** puts the scroll at a part of a pinned section, 0 to 1, without a visible move. A locked page has to be let go first. */
export function placeScroll(id: string, p: number) {
  const t = ScrollTrigger.getById(id);
  if (!t) return;
  quiet = performance.now();
  setScroll(t.start + (t.end - t.start) * p);
}
