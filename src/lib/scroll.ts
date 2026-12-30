"use client";
import Lenis from "lenis";
import { ScrollTrigger, gsap } from "./gsap";

/**
 * The only place that moves the page. Lenis makes the wheel and the keys soft; a phone scrolls softly by itself.
 * The page has two places: where it is (window.scrollY) and where it is going (aim). Whoever holds the page changes only the second one.
 */
let lenis: Lenis | null = null;
/** how much of the way is done in every picture. Smaller = softer */
const SOFT = 0.085;

/** starts soft scrolling. Gives back the way to stop it */
export function startSmooth() {
  // with a finger Lenis would come after the browser's own soft scroll: held sections shake there
  if (ScrollTrigger.isTouch === 1) return () => undefined;
  const l = (lenis = new Lenis({ lerp: SOFT, smoothKeyboard: true, allowNestedScroll: true }));
  const tick = (t: number) => l.raf(t * 1000);
  const measure = () => l.dimensions.resize();
  l.on("scroll", ScrollTrigger.update);
  // before everything else in the picture, so that sections and cameras read the place of this moment
  gsap.ticker.add(tick, false, true);
  ScrollTrigger.addEventListener("refresh", measure);
  window.addEventListener("scroll", stay, { passive: true });
  return () => {
    window.removeEventListener("scroll", stay);
    ScrollTrigger.removeEventListener("refresh", measure);
    gsap.ticker.remove(tick);
    l.destroy();
    if (lenis === l) lenis = null;
  };
}
/** where the page is going to */
export const aim = () => lenis?.targetScroll ?? window.scrollY;

let quiet = 0;
/** true while the page moves its own scroll, so that the menu bar does not react to it */
export const isQuiet = () => performance.now() - quiet < 160;

/** the place where the page is held, null = free */
let held: number | null = null;
/** the scroll bar can still be pulled on a held page: put it back */
const stay = () => {
  if (held !== null && Math.abs(window.scrollY - held) > 1) window.scrollTo(0, held);
};
/** who holds the page: the 3D home, the menu and the contact form can do it at the same time */
const holders = new Set<string>();
/** holds the page in place, or lets it go again once nobody else holds it */
export const lockScroll = (on: boolean, who = "tour") => {
  holders[on ? "add" : "delete"](who);
  on = holders.size > 0;
  if (on === (held !== null)) return;
  held = on ? window.scrollY : null;
  if (lenis) lenis[on ? "stop" : "start"]();
  else document.documentElement.style.overflow = on ? "hidden" : "";
};

/** the page is on its way to a link: nothing may hold it before it is there */
let trip = 0;
export const startTrip = () => {
  trip = performance.now() + 2500;
};
export const onTrip = () => performance.now() < trip;
/** a trip made with the page arrows */
let step = 0;
export const startStep = () => {
  startTrip();
  step = trip;
};
export const onStep = () => performance.now() < step;

let movedAt = -1e9;
/** how long the page has stood still, in milliseconds */
export const stillFor = () => performance.now() - movedAt;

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
  const moved = () => void (movedAt = performance.now());
  window.addEventListener("scroll", moved, { passive: true });
  window.addEventListener("wheel", wheel, { passive: true });
  window.addEventListener("touchmove", finger, { passive: true });
  window.addEventListener("keydown", key);
  return () => {
    window.removeEventListener("scroll", moved);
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
  if (p >= 1 || aim() <= y + 1) loose = false;
  else if (loose || onTrip() || performance.now() > hand) loose = true;
  else holdScroll(y);
}

/** the scroll may go to y and not further. The page itself still comes to a soft stop */
export function holdScroll(y: number) {
  quiet = performance.now();
  if (lenis) lenis.scrollTo(y, { programmatic: false, lerp: SOFT });
  else window.scrollTo(0, y);
}

/** puts the page at y without a visible move */
export function setScroll(y: number) {
  if (held !== null) held = y;
  if (!lenis || held !== null) return window.scrollTo(0, y);
  // stopping first forgets the way it was on, starting again reads the new place
  lenis.stop();
  window.scrollTo(0, y);
  lenis.start();
}

/** goes to y in one long soft movement */
export function glideTo(y: number, seconds = 1.4) {
  if (lenis) lenis.scrollTo(y, { duration: seconds, easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2) });
  else window.scrollTo({ top: y, behavior: "smooth" });
}

/** puts the scroll at a part of a pinned section, 0 to 1, without a visible move. A locked page has to be let go first. */
export function placeScroll(id: string, p: number) {
  const t = ScrollTrigger.getById(id);
  if (!t) return;
  quiet = performance.now();
  setScroll(t.start + (t.end - t.start) * p);
}
/** the same as a soft move, for buttons. So scroll and buttons never disagree */
export function glideInto(id: string, p: number) {
  const t = ScrollTrigger.getById(id);
  if (t) glideTo(t.start + (t.end - t.start) * p);
}
/** softly to an element of the page, below the menu */
export function glideToPart(id: string, below = 110) {
  const el = document.getElementById(id);
  if (el) glideTo(el.getBoundingClientRect().top + window.scrollY - below, 1.1);
}

if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") Object.assign(window, { __page: { set: setScroll, aim } });
