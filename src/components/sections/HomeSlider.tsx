"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { groupOf } from "@/data/floors";
import { HOMES, factsOf, showFloor } from "@/data/homes";
import { ROOMS, planSpot, roomPicture } from "@/data/rooms";
import { ScrollTrigger, gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { placeScroll, waitAt } from "@/lib/scroll";
import { homeLink, pickFloor, tour } from "@/lib/tour";
import { PageLink } from "@/components/layout/Curtain";
import { RevealText, Words } from "@/components/ui/Reveal";
import { Swatches } from "@/components/ui/Swatches";

const LAST = HOMES.length - 1;
const TAGS = ROOMS.filter((r) => ["great-room", "dining-room", "master-bedroom", "library", "cinema", "terrace"].includes(r.id));
const N = HOMES.length;
/** how much scroll belongs to one home, in screen heights */
const EACH = () => (window.innerWidth < 760 ? 0.34 : 0.4);
/** seconds in which every home stands still before the scroll takes the next one */
const REST = 0.2;
const between = (a: number, b: number, v: number) => Math.min(b, Math.max(a, v));
const soft = (t: number) => t * t * (3 - 2 * t);
const arrow = (d: string) => <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

/**
 * The eight homes, cut open and stacked like the floors of the tower. The page stands still here while the scroll takes the lift
 * from the first home to the last, and goes on when all eight have been on screen. The buttons, the arrow keys and pulling the picture work too.
 * All eight pictures have the same outline and camera, so they really lie on top of each other.
 */
export function HomeSlider() {
  const root = useRef<HTMLElement>(null);
  const held = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  /** where the lift is, counted in homes: 1.5 = between the second and the third */
  const ride = useRef({ p: 0 });
  const pull = useRef<{ from: number; x: number; y: number; id: number; touch: boolean; moved: boolean } | null>(null);
  const floor = tour.use((s) => s.floor);
  const [at, setAt] = useState(0);
  const home = HOMES[at];
  const stands = groupOf(floor) === at ? floor : showFloor(home);

  /** puts every floor where the lift sees it: the ones above flatter, the ones below fuller, both dim */
  const draw = () => {
    const el = root.current;
    if (!el) return;
    const { p } = ride.current;
    el.querySelectorAll<HTMLElement>(".deck").forEach((deck, i) => {
      const d = i - p;
      const far = Math.abs(d);
      deck.style.visibility = far < 1.9 ? "visible" : "hidden";
      deck.style.opacity = String(far < 1 ? 1 - 0.84 * soft(far) : Math.max(0, 0.16 * (1.9 - far) / 0.9));
      deck.style.transform = `translate3d(0, ${(-d * 74).toFixed(2)}%, 0) scale(${(1 - 0.07 * Math.min(2, far)).toFixed(4)}, ${(1 - 0.07 * Math.min(2, far) - 0.26 * between(-0.4, 1.5, d)).toFixed(4)})`;
    });
    el.style.setProperty("--lift", (p / LAST).toFixed(4));
    const low = Math.floor(between(0, LAST - 1, p));
    const sign = el.querySelector(".lift-sign");
    // the sign counts the floors that pass by
    if (sign) sign.textContent = String(Math.max(1, Math.round(gsap.utils.interpolate(Number(sign.getAttribute(`data-${low}`)), Number(sign.getAttribute(`data-${low + 1}`)), p - low))));
  };

  /** the lift goes to a home, past all the ones between. Set by the part below */
  const lift = useRef<(i: number, seconds?: number) => void>(() => undefined);
  /** a home chosen by hand: the scroll goes there too, so that both never disagree */
  const jump = useRef<(i: number) => void>(() => undefined);

  useGSAP(
    () => {
      const [el, view] = [held.current, stage.current];
      if (!el || !view) return;
      const tags = el.querySelector(".tags");
      const still = prefersReduced();
      let [on, want, seen, busy] = [0, 0, -1, true];
      const next = () => {
        if (!busy && want !== on) lift.current(want);
      };
      const arrived = () => {
        seen = Math.max(seen, on);
        busy = false;
        next();
      };
      lift.current = (i, seconds) => {
        const way = Math.abs(ride.current.p - i);
        const time = seconds ?? between(0.5, 1.8, 0.5 + way * 0.2);
        gsap.killTweensOf([ride.current, arrived]);
        [on, busy] = [i, true];
        setAt(i);
        if (still) {
          ride.current.p = i;
          draw();
          return void gsap.delayedCall(0.15, arrived);
        }
        gsap.to(ride.current, { p: i, duration: time, ease: pull.current ? "power2.out" : "power2.inOut", onUpdate: draw });
        gsap.fromTo(tags, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, delay: time * 0.75, overwrite: true });
        gsap.delayedCall(time + REST, arrived);
      };
      jump.current = (i) => {
        want = i;
        lift.current(i);
      };

      // the first time it comes into view, the lift arrives at the first home
      ride.current.p = still ? 0 : -0.92;
      draw();
      gsap.set(tags, { autoAlpha: still ? 1 : 0 });
      ScrollTrigger.create({ trigger: view, start: "top 62%", once: true, onEnter: () => on === 0 && seen < 0 && lift.current(0, 1.4) });

      // a screen that lies on its side has no room for it: there the section is a usual slider
      const mm = gsap.matchMedia();
      mm.add("(min-height: 560px)", () => {
        /** everything stands in the middle of the screen. Where it does not fit, the title goes on and the picture stays with its words */
        const start = () => {
          const free = window.innerHeight - el.offsetHeight;
          return free > 24 ? `top ${Math.round(free / 2)}px` : `top+=${Math.max(0, view.offsetTop - 10)} top`;
        };
        const read = (t: ScrollTrigger) => {
          want = Math.min(LAST, Math.floor(t.progress * N + 1e-4));
        };
        const pin = ScrollTrigger.create({
          id: "homes",
          trigger: el,
          start,
          end: () => `+=${Math.round(window.innerHeight * EACH() * N)}`,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (t) => {
            read(t);
            next();
          },
          onRefresh: (t) => {
            read(t);
            // the page was opened further down: no ride for nobody
            if (!t.progress || want === on) return;
            gsap.killTweensOf([ride.current, arrived]);
            ride.current.p = on = want;
            seen = Math.max(seen, want);
            busy = false;
            draw();
            setAt(want);
            gsap.set(tags, { autoAlpha: 1 });
          },
          onLeave: () => wish.current?.progress(1),
        });
        // however hard somebody scrolls, every home comes. While the lift moves, the page may already go as far as the edge of the next home: so it never feels stuck
        const wait = () => {
          if (pin.isActive) waitAt("homes", seen >= LAST ? 1 : (seen + 1.9) / N);
        };
        gsap.ticker.add(wait);
        jump.current = (i) => {
          [want, seen] = [i, LAST];
          lift.current(i);
          if (pin.isActive) placeScroll("homes", (i + 0.4) / N);
        };
        return () => gsap.ticker.remove(wait);
      });
      return () => {
        mm.revert();
        gsap.killTweensOf([ride.current, arrived]);
      };
    },
    { scope: root },
  );

  // The walk further down follows a home that was chosen by hand, but only when the visitor stays with his choice: eight homes one after the other would be heavy to load.
  const wish = useRef<gsap.core.Tween | null>(null);
  const go = (i: number) => {
    i = between(0, LAST, i);
    jump.current(i);
    wish.current?.kill();
    wish.current = groupOf(floor) === i ? null : gsap.delayedCall(5, () => pickFloor(showFloor(HOMES[i])));
  };
  // another floor was picked somewhere else, or the page goes away: the old wish must not come through
  useEffect(() => () => void wish.current?.kill(), [floor]);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("a,button")) return;
    pull.current = { from: ride.current.p, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType === "touch", moved: false };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = pull.current;
    if (!s || s.id !== e.pointerId) return;
    // a finger pulls sideways, because up and down belongs to the page. A mouse may pull the tower down
    const way = s.touch ? (s.x - e.clientX) / 260 : (e.clientY - s.y) / 340;
    if (!s.moved && Math.abs(way) < 0.03) return;
    if (!s.moved) {
      s.moved = true;
      gsap.killTweensOf(ride.current);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    ride.current.p = between(-0.25, LAST + 0.25, s.from + way);
    draw();
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const s = pull.current;
    if (!s || s.id !== e.pointerId) return;
    if (s.moved) {
      const p = ride.current.p;
      const i = between(0, LAST, Math.abs(p - s.from) > 0.18 ? (p > s.from ? Math.ceil(p - 0.18) : Math.floor(p + 0.18)) : Math.round(s.from));
      if (i !== at) go(i);
      else gsap.to(ride.current, { p: at, duration: 0.6, onUpdate: draw });
    }
    window.setTimeout(() => (pull.current = null), 0);
  };
  const key = (e: KeyboardEvent) => {
    const way = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!way) return;
    e.preventDefault();
    e.stopPropagation();
    go(at + way);
  };

  return (
    <section ref={root} id="plan" aria-label="The eight homes, cut open" className="shell relative overflow-clip pb-20 pt-20 md:pb-24 md:pt-24">
      <div ref={held} data-stops={HOMES.map((_, i) => (i ? (i + 0.4) / N : 0)).join(" ")} className="relative grid gap-y-6 max-md:gap-y-4 lg:min-h-[min(54rem,calc(100svh-5rem))] lg:grid-rows-[auto_1fr_auto] lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)_auto] lg:items-stretch lg:gap-x-6">
        <div className="relative z-10 lg:col-start-1 lg:row-start-1">
          <RevealText as="h2" className="t-xl">One home, the whole floor</RevealText>
          <RevealText className="lead mt-4">Every floor has the same generous plan, and every five floors have their own interior. Take the lift through all eight.</RevealText>
        </div>

        <div className="relative z-10 flex flex-col items-start gap-4 max-lg:order-3 lg:col-start-1 lg:row-start-2 lg:justify-end" aria-live="polite">
          <div>
            <Words as="h3" text={home.title} className="t-lg text-lamp" />
            <p className="mt-1.5 text-[15px] text-mist">Floors {home.from} to {home.to}</p>
            <Words text={home.lead} className="mt-3 min-h-[2lh] max-w-[36ch] lg:min-h-[3lh] low:hidden" delay={0.12} />
          </div>
          <Swatches key={home.key} items={home.materials} className="swap max-w-[21rem] low:hidden" />
          <div className="mt-1 flex flex-wrap items-center gap-x-6 gap-y-2">
            <PageLink href={homeLink(undefined, stands)} className="cta">Walk through it</PageLink>
            <PageLink href={`/homes/${home.key}`} className="link">See all rooms</PageLink>
          </div>
        </div>

        <div ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className="relative -mx-[clamp(1.25rem,5vw,4.5rem)] flex h-[62vw] cursor-grab touch-pan-y select-none items-center justify-center overflow-clip [mask-image:linear-gradient(transparent,#000_22%,#000_80%,transparent)] active:cursor-grabbing max-lg:order-2 md:h-[66vw] lg:col-span-2 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mx-0 lg:-mb-6 lg:-mt-10 lg:ml-[17rem] lg:h-auto xl:ml-[18rem]">
          <div className="relative aspect-[16/9] w-[112%] shrink-0 md:w-[96%] lg:w-full">
            {HOMES.map((h, i) => (
              <div key={h.key} className="deck absolute inset-0" style={{ zIndex: i, visibility: i === at ? "visible" : "hidden" }}>
                <Image src={roomPicture("plan", h.from).image} alt={i === at ? `${h.title} with the walls cut open: one furnished home around the lifts, with a terrace on all sides` : ""} fill draggable={false} sizes="(max-width: 768px) 112vw, (max-width: 1024px) 96vw, 72vw" className="pointer-events-none object-contain" />
              </div>
            ))}
            <div className="tags absolute inset-0 z-20 max-md:hidden">
              {TAGS.map((r) => (
                <PageLink key={r.id} href={homeLink(r.id, stands)} style={planSpot(r, home.from)} className="group absolute grid min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 place-items-center">
                  <span className="glass whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors duration-500 group-hover:bg-lamp group-hover:text-ink">{r.name}</span>
                </PageLink>
              ))}
            </div>
          </div>
        </div>

        {/* the panel of the lift: standing on wide screens, lying on small ones */}
        <div role="group" aria-label="Choose a home" onKeyDown={key} className="relative z-20 max-md:mr-7 max-lg:order-2 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:flex lg:flex-col lg:items-center lg:justify-center">
          <div className="glass flex items-center gap-2 rounded-full p-1.5 lg:flex-col lg:rounded-[26px] lg:p-2">
            <button type="button" className="step shrink-0 max-lg:order-3" aria-label="One home up" disabled={at === LAST} onClick={() => go(at + 1)}>{arrow("m4.5 12.5 5.5-5.5 5.5 5.5")}</button>
            <p aria-hidden="true" className="hidden min-w-[3ch] text-center font-display text-[26px] leading-none text-lamp lg:block"><span className="lift-sign" {...Object.fromEntries(HOMES.map((h, i) => [`data-${i}`, showFloor(h)]))}>{showFloor(home)}</span></p>
            <div className="relative grid flex-1 grid-cols-8 lg:flex lg:flex-none lg:flex-col-reverse">
              {/* the shaft with the cabin */}
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-[6.25%] top-1/2 h-px bg-stone/25 lg:inset-x-auto lg:inset-y-[22px] lg:left-3 lg:h-auto lg:w-px" />
              <span aria-hidden="true" className="pointer-events-none absolute left-[calc(6.25%+var(--lift,0)*87.5%)] top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lamp shadow-[0_0_16px_2px_rgb(255_194_122/0.6)] lg:bottom-[calc(22px+var(--lift,0)*(100%-44px))] lg:left-3 lg:top-auto lg:translate-y-1/2" />
              {HOMES.map((h, i) => (
                <button key={h.key} type="button" aria-pressed={i === at} onClick={() => go(i)} className={`grid min-h-11 place-items-center text-[14px] transition-colors duration-500 lg:block lg:min-w-[7.6rem] lg:pl-8 lg:pr-3 lg:text-left ${i === at ? "font-semibold text-stone" : "text-mist hover:text-stone"}`}>
                  <span className="sr-only lg:not-sr-only">{h.name}</span>
                  <span className="sr-only">, floors {h.from} to {h.to}</span>
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-stone/45 lg:hidden" />
                </button>
              ))}
            </div>
            <button type="button" className="step shrink-0 max-lg:order-first" aria-label="One home down" disabled={at === 0} onClick={() => go(at - 1)}>{arrow("m4.5 7.5 5.5 5.5 5.5-5.5")}</button>
          </div>
        </div>

        {/* the facts stay on the screen while the lift goes through the homes (Jay, 31 December 2026), and change with them */}
        <dl className="relative z-10 grid grid-cols-2 gap-x-6 border-t border-line max-lg:order-4 md:grid-cols-4 lg:col-span-3 lg:col-start-1 lg:row-start-3 lg:gap-x-10">
          {factsOf(home).map((f) => (
            <div key={f.name} className="pt-3 md:pt-4">
              <dt className="text-[13px] text-mist md:text-[14px]">{f.name}</dt>
              <dd key={f.value + f.note} className="swap">
                <span className="block font-display text-[19px] leading-snug md:text-[22px]">{f.value}</span>
                <span className="block text-[13px] leading-snug text-mist md:text-[14px]">{f.note}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
