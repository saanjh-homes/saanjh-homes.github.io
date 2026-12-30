"use client";
import { getImageProps } from "next/image";
import { useRef, useState } from "react";
import { PLACES, type Place } from "@/data/places";
import { ScrollTrigger, gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { aim, holdScroll, onTrip, placeScroll } from "@/lib/scroll";
import { PageLink } from "@/components/layout/Curtain";
import { Film } from "@/components/ui/Film";
import { Words } from "@/components/ui/Reveal";
import { Steps } from "@/components/ui/Steps";

const N = PLACES.length;
/** how much scroll belongs to one slide, in screen heights */
const EACH = () => (window.innerWidth < 760 ? 0.8 : 1);
/** seconds for the change from one slide to the next, and the rest after it */
const CHANGE = 1.25;
const REST = 0.3;

/** One picture for wide screens and one for upright ones. The browser loads only the one it needs. */
function Shot({ place }: { place: Place }) {
  // the picture covers the screen, so on a narrow window its height counts and not its width
  const common = { alt: place.alt };
  const wide = getImageProps({ ...common, src: `/img/grounds/${place.id}`, width: 2880, height: 1620, sizes: "max(100vw, 178vh)" }).props;
  const tall = getImageProps({ ...common, src: `/img/grounds/${place.id}-tall`, width: 1440, height: 2400, sizes: "max(100vw, 60vh)" }).props;
  return (
    <picture>
      <source media="(max-aspect-ratio: 4/5)" srcSet={tall.srcSet} sizes={tall.sizes} />
      <img {...wide} alt={place.alt} className="absolute inset-0 size-full object-cover" />
    </picture>
  );
}

/**
 * The grounds as four slides. The page stands still while the scroll turns them, one after the other,
 * and goes on when all four have been on screen.
 */
export function Places() {
  const root = useRef<HTMLElement>(null);
  const [now, setNow] = useState(0);
  const [near, setNear] = useState(false);
  const [open, setOpen] = useState(false);
  /** how far the scroll is, counted in slides */
  const far = useRef(0);
  /** set by the scroll part below: brings one slide without passing the others */
  const pick = useRef<(i: number) => void>(() => undefined);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const slides = gsap.utils.toArray<HTMLElement>(".slide", el);
      const shots = gsap.utils.toArray<HTMLElement>(".slide-shot", el);
      const still = prefersReduced();
      let [on, want, seen, busy] = [0, 0, 0, false];
      /** the scroll one and two pictures ago: tells a jump from a scroll */
      let was = [0, 0];
      /** until when the page may still run from a swing of the hand. However hard it is, a swing is never a jump */
      let swing = 0;
      const hand = (e: Event) => {
        swing = e.type === "touchstart" ? 0 : performance.now() + (e.type === "wheel" ? 700 : 3000);
      };
      const moves = ["touchstart", "touchmove", "wheel"] as const;
      moves.forEach((m) => window.addEventListener(m, hand, { passive: true }));
      /** a slide picked on the line, shown without the ones between */
      let leap = -1;

      /** puts a slide on screen at once, for example when the page opens in the middle of the section */
      const put = (i: number) => {
        gsap.killTweensOf(slides);
        slides.forEach((s, k) => {
          delete s.dataset.sweep;
          gsap.set(s, { autoAlpha: k === i ? 1 : 0, zIndex: k === i ? 1 : 0 });
        });
        [on, busy] = [i, false];
        setNow(i);
      };
      const next = () => {
        if (busy) return;
        const to = leap >= 0 ? leap : on + Math.sign(want - on);
        leap = -1;
        if (to !== on) show(to);
      };
      const show = (i: number) => {
        const [from, to] = [slides[on], slides[i]];
        // the next one comes from the right, the one before from the left
        const side = i < on ? "84deg" : "264deg";
        [on, busy] = [i, true];
        setNow(i);
        gsap.set(from, { zIndex: 1 });
        if (!still) to.dataset.sweep = "";
        gsap.set(to, { zIndex: 2, autoAlpha: still ? 0 : 1, "--sweep": 0, "--side": side });
        gsap.to(to, {
          ...(still ? { autoAlpha: 1, duration: 0.2 } : { "--sweep": 1, duration: CHANGE, ease: "sine.inOut" }),
          onComplete: () => {
            gsap.set(from, { autoAlpha: 0, zIndex: 0 });
            gsap.set(to, { zIndex: 1 });
            delete to.dataset.sweep;
            seen = Math.max(seen, i);
            gsap.delayedCall(still ? 0 : REST, () => {
              busy = false;
              next();
            });
          },
        });
      };
      const turn = (t: ScrollTrigger) => {
        let p = t.progress;
        // the page goes on only when all four have been shown. A jump, for example the End key or the browser going back to an old place, is let through
        // it waits well inside the next slide: a very quick finger must not slip over the end between two pictures
        const last = (seen + 1.35) / N;
        const stop = t.start + (t.end - t.start) * last;
        // aim() is where the page is going. Held there, it comes to a soft stop and never has to be put back
        if (seen < N - 1 && t.direction > 0 && Math.max(t.scroll(), aim()) > stop + 1) {
          const step = Math.max(...was.map((y) => Math.abs(t.scroll() - y)));
          if (onTrip() || (performance.now() > swing && (step > window.innerHeight * 1.5 || aim() > t.end + window.innerHeight * 5))) seen = N - 1;
          else {
            p = Math.min(p, last);
            holdScroll(stop);
          }
        }
        far.current = p * N;
        // the picture comes a little closer while one reads
        if (!still) shots.forEach((s, i) => gsap.set(s, { scale: 1 + 0.045 * Math.min(1, Math.max(0, p * N - i)) }));
        want = Math.min(N - 1, Math.floor(p * N + 1e-4));
        next();
      };
      pick.current = (i) => {
        seen = N - 1;
        [want, leap] = [i, i];
        next();
        placeScroll("places", (i + 0.3) / N);
      };
      ScrollTrigger.create({
        id: "places",
        trigger: el,
        start: "top top",
        end: () => `+=${Math.round(window.innerHeight * EACH() * N)}`,
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: turn,
        onRefresh: (t) => {
          far.current = t.progress * N;
          want = Math.min(N - 1, Math.floor(t.progress * N + 1e-4));
          if (!busy && want !== on) {
            seen = Math.max(seen, want);
            put(want);
          }
        },
      });
      // pictures and film load before the section is reached
      ScrollTrigger.create({
        trigger: el,
        start: "top 260%",
        once: true,
        onEnter: () => {
          setNear(true);
          el.querySelectorAll("img").forEach((i) => {
            i.loading = "eager";
            i.decode().catch(() => undefined);
          });
        },
      });
      const page = ScrollTrigger.create({ start: 0, end: "max" });
      const note = () => {
        was = [page.scroll(), was[0]];
      };
      gsap.ticker.add(note);
      ScrollTrigger.create({ trigger: el, start: "top bottom", end: () => `+=${Math.round(window.innerHeight * EACH() * N + el.offsetHeight + window.innerHeight)}`, invalidateOnRefresh: true, onToggle: (t) => setOpen(t.isActive) });
      return () => {
        gsap.ticker.remove(note);
        moves.forEach((m) => window.removeEventListener(m, hand));
      };
    },
    { scope: root },
  );

  const place = PLACES[now];
  return (
    <section ref={root} id="places" data-clear data-stops={PLACES.map((_, i) => (i ? (i + 0.3) / N : 0)).join(" ")} data-open-view aria-label="The grounds" className="h-screen-s relative overflow-hidden bg-deep text-stone plain:h-auto">
      {PLACES.map((p, i) => (
        <figure key={p.id} aria-hidden={i !== now} className={`slide absolute inset-0 overflow-hidden plain:visible plain:relative plain:h-[86svh] ${i ? "invisible" : ""}`}>
          <div className="slide-shot absolute inset-0">
            <Shot place={p} />
            {p.film && <Film wide={p.film.wide} tall={p.film.tall} near={near} on={open && i === now} />}
          </div>
          {/* without JavaScript the four pictures stand one below the other, each with its own words */}
          <figcaption className="shell absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-deep/85 to-transparent pb-8 pt-24 plain:block">
            <h2 className="t-lg">{p.name}</h2>
            <p className="lead mt-2">{p.text}</p>
          </figcaption>
        </figure>
      ))}
      <div aria-hidden="true" className="scrim-corner z-10 plain:hidden" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[150px] bg-gradient-to-b from-deep/55 to-transparent plain:hidden" />
      <div className="shell pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-5 pb-4 md:gap-7 md:pb-7 plain:hidden">
        <div aria-live="polite" className="max-w-[560px] md:max-w-[min(560px,46vw)]">
          <Words as="h2" text={place.name} className="t-lg" />
          <Words text={place.text} delay={0.12} className="lead mt-2" />
          {place.link && <PageLink href={place.link.href} className="link pointer-events-auto mt-2 inline-block text-[15px]">{place.link.label}</PageLink>}
        </div>
        <Steps items={PLACES} now={place.id} progress={() => far.current} onPick={(i) => pick.current(i)} label="Places outside" className="pointer-events-auto" />
      </div>
    </section>
  );
}
