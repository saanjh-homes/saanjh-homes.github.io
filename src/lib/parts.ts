"use client";
import { ScrollTrigger, prefersReduced } from "./gsap";
import { glideTo, setScroll, startStep } from "./scroll";

/**
 * The places where the two arrows stop: the top of every section, and inside a held section every slide, home or room.
 * A section says its own places with `data-stops="0 0.5 1"` (parts of its scroll). A walk that has its own way to get there uses `ownStops`.
 */
export type Place = { y: number; go?: () => void };
type Room = { from: number; to: number };
type Held = { from: number; length: number };

const own = new Map<string, (h: Held) => Place[]>();
/** id = the ScrollTrigger of the section */
export function ownStops(id: string, call: (h: Held) => Place[]) {
  own.set(id, call);
  return () => {
    if (own.get(id) === call) own.delete(id);
  };
}
/** while the page is held still (looking around in a home) the arrows belong to this. Answers whether it took the click */
let taker: ((dir: 1 | -1) => boolean) | null = null;
export function takeArrows(call: (dir: 1 | -1) => boolean) {
  taker = call;
  return () => {
    if (taker === call) taker = null;
  };
}

function read() {
  const [now, high] = [window.scrollY, window.innerHeight];
  const end = ScrollTrigger.maxScroll(window);
  const pins = ScrollTrigger.getAll().filter((t) => t.pin);
  const places: Place[] = [{ y: 0 }, { y: end }];
  const held: Room[] = [];
  document.querySelectorAll<HTMLElement>("#main section").forEach((el) => {
    if (el.parentElement?.closest("section") || el.role === "dialog") return;
    const pin = pins.find((t) => t.pin && el.contains(t.pin));
    const top = el.getBoundingClientRect().top + now;
    // a tall section with a still picture inside is held by the browser itself
    const stops = el.dataset.stops ?? el.querySelector<HTMLElement>("[data-stops]")?.dataset.stops;
    const from = pin ? pin.start : top - parseFloat(getComputedStyle(el).scrollMarginTop);
    const length = pin ? pin.end - pin.start : stops ? el.offsetHeight - high : 0;
    const mine = pin && own.get(String(pin.vars.id));
    if (length > 0) held.push({ from, to: from + length });
    // two pixels inside, so that a held section really holds
    if (mine) places.push(...mine({ from, length }));
    else (stops ?? "0").split(" ").forEach((s) => places.push({ y: from + length * Number(s) + (pin && s === "0" ? 2 : 0) }));
  });
  places.forEach((p) => (p.y = Math.min(end, Math.max(0, Math.round(p.y)))));
  places.sort((a, b) => a.y - b.y);
  // a short part just before the next one is seen together with it: no stop of its own
  const alone = places.filter((p, i) => !p.y || !places[i + 1] || places[i + 1].y - p.y > high * 0.5 || held.some((h) => p.y >= h.from - 1 && p.y <= h.to));
  return { places: alone, held, now, high };
}

/** where the last click is going to, so that a quick second click goes one further */
let way = { y: 0, until: 0 };
export const forgetWay = () => {
  way.until = 0;
};

/** One part of the page down (1) or up (-1). Never further than one screen of ordinary text at a time. */
export function stepPage(dir: 1 | -1) {
  if (taker?.(dir)) return;
  const { places, held, now, high } = read();
  const at = performance.now() < way.until ? way.y : now;
  const gap = high * 0.12;
  const next = dir > 0 ? places.find((p) => p.y > at + gap) : places.findLast((p) => p.y < at - gap);
  // nothing further away: the very end or the very top
  const place = next ?? places.at(dir > 0 ? -1 : 0)!;
  let y = place.y;
  const inside = (v: number) => held.find((h) => v >= h.from - 1 && v < h.to - 1);
  /** ordinary text that is longer than the screen is read in even pieces, each shorter than a screen */
  const piece = (long: number) => (long > high * 1.15 ? long / Math.ceil(long / (high * 0.95)) : long);
  if (dir > 0) {
    const base = inside(at)?.to ?? at;
    if (y > base) y = base + piece(y - base);
  } else if (inside(y) !== inside(at) || !inside(at)) {
    const base = inside(y)?.to ?? y;
    if (at - base > high * 1.15) y = at - piece(at - base);
  }
  y = Math.round(y);
  if (Math.abs(y - now) < 2) return;
  // inside a walk another room comes with a soft change of picture, as on the line with the rooms
  if (place.go && y === place.y && inside(at) && inside(at) === inside(y)) return place.go();
  startStep();
  const far = Math.abs(y - now) / high;
  // a finger's page moves by the browser: a long way at once, else it would run through every section on it
  if (prefersReduced() || (ScrollTrigger.isTouch === 1 && far > 2)) return setScroll(y);
  const seconds = Math.min(2.1, 0.85 + far * 0.2);
  way = { y, until: performance.now() + seconds * 1000 };
  glideTo(y, seconds);
}
