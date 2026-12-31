"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { PageLink } from "@/components/layout/Curtain";
import { Words } from "@/components/ui/Reveal";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { glideTo } from "@/lib/scroll";
import { homeLink } from "@/lib/tour";
import { useProgress } from "@/lib/useProgress";

type Shot = { id: string; room: string; name: string; text: string; image: string; focus: string };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** how much of the way to the next room a picture stands still first, and as long again at the end */
const STAND = 0.24;
/** a little way is left after the last room, so that it is not gone as soon as it is there */
const REST = 0.45;

/**
 * The rooms of a home, each one over the whole screen (Jay, 31 December 2026). The scroll goes from room to room: the next one opens from the middle like a pair of sliding doors,
 * while the room before steps back a little.
 */
export function RoomSlider({ shots, title, floor }: { shots: Shot[]; title: string; floor: number }) {
  const root = useRef<HTMLElement>(null);
  const progress = useProgress(root);
  const [at, setAt] = useState(0);
  const last = shots.length - 1;
  /** where the scroll stands when a room is open, 0 to 1 */
  const stop = (i: number) => i / (last + REST);
  useGSAP(
    () => {
      const rooms = gsap.utils.toArray<HTMLElement>(".room-shot");
      const lines = gsap.utils.toArray<HTMLElement>(".room-line");
      const calm = prefersReduced();
      let p = -1;
      const draw = () => {
        const to = clamp(progress() * (last + REST), 0, last);
        if (Math.abs(to - p) < 1e-4) return;
        // the doors follow the scroll softly, also with a finger
        p = p < 0 || calm ? to : p + (to - p) * (1 - Math.exp(-gsap.ticker.deltaRatio(60) * 0.14));
        if (Math.abs(to - p) < 3e-4) p = to;
        const low = Math.min(last, Math.floor(p));
        const t = clamp((p - low - STAND) / (1 - 2 * STAND), 0, 1);
        const open = calm ? Math.round(t) : t * t * (3 - 2 * t);
        rooms.forEach((el, i) => {
          const picture = el.firstElementChild as HTMLElement;
          const shown = i === low || (i === low + 1 && open > 0);
          el.style.visibility = shown ? "visible" : "hidden";
          if (!shown) return;
          const comes = i > low;
          const side = comes ? (1 - open) * 50 : 0;
          el.style.clipPath = side > 0 ? `inset(0 ${side.toFixed(3)}% 0 ${side.toFixed(3)}%)` : "none";
          picture.style.transform = `scale(${(comes ? 1.16 - 0.16 * open : 1 + 0.08 * open).toFixed(4)})`;
          picture.style.opacity = comes ? "1" : (1 - 0.55 * open).toFixed(3);
        });
        lines.forEach((el, i) => (el.style.transform = `scaleX(${clamp(p - i + 1, 0, 1).toFixed(4)})`));
        setAt(clamp(Math.round(p), 0, last));
      };
      draw();
      gsap.ticker.add(draw);
      return () => gsap.ticker.remove(draw);
    },
    { scope: root },
  );
  const go = (i: number) => {
    const el = root.current;
    if (el) glideTo(el.getBoundingClientRect().top + window.scrollY + stop(i) * (el.offsetHeight - window.innerHeight) + 1);
  };
  const now = shots[at];
  return (
    <section ref={root} data-clear data-stops={shots.map((_, i) => stop(i).toFixed(4)).join(" ")} aria-label={title} className="relative bg-deep" style={{ height: `${shots.length * 95 + 45}svh` }}>
      <div className="sticky top-0 h-screen-s min-h-[320px] overflow-hidden text-stone">
        {shots.map((s, i) => (
          <div key={s.id} className="room-shot absolute inset-0" style={{ visibility: i ? "hidden" : "visible", zIndex: i }}>
            <div className="absolute inset-0 will-change-transform">
              {/* on an upright screen the picture is as high as the screen, and so 1.6 times as wide */}
              <Image src={s.image} alt={`${s.name}. ${s.text}`} fill sizes="(max-aspect-ratio: 16/10) 160vh, 100vw" className="object-cover" style={{ objectPosition: s.focus }} />
            </div>
          </div>
        ))}
        {/* shade for the menu and for the words, the room stays bright */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 z-[60] h-[130px] bg-gradient-to-b from-deep/60 to-transparent" />
        <div aria-hidden="true" className="scrim z-[60]" />
        <div className="shell absolute inset-x-0 bottom-0 z-[61] flex flex-col gap-5 pb-6 md:pb-9">
          <div className="flex flex-col gap-4 wide:flex-row wide:items-end wide:justify-between">
            <div aria-live="polite">
              <Words as="h2" text={now.name} className="t-xl" />
              <Words text={now.text} className="lead mt-2 min-h-[2lh] max-w-[44ch] short:hidden" delay={0.1} />
            </div>
            <PageLink href={homeLink(now.room, floor)} className="cta self-start wide:self-auto">Stand in this room</PageLink>
          </div>
          <div role="group" aria-label={title} className="flex gap-2 wide:gap-4 xl:pr-6">
            {shots.map((s, i) => (
              <button key={s.id} type="button" aria-pressed={i === at} onClick={() => go(i)} className="group flex min-h-11 flex-1 flex-col gap-2 pt-3 text-left">
                <span aria-hidden="true" className="relative block h-[2px] w-full overflow-hidden rounded-full bg-stone/30">
                  <span className="room-line absolute inset-0 origin-left bg-lamp" style={{ transform: `scaleX(${i ? 0 : 1})` }} />
                </span>
                <span className={`text-[14px] transition-colors duration-500 max-md:sr-only ${i === at ? "font-semibold" : "text-stone/75 group-hover:text-stone"}`}>{s.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
