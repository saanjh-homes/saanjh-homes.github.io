"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { PageLink } from "@/components/layout/Curtain";
import { Words } from "@/components/ui/Reveal";
import { HOMES, roomIn, type Home } from "@/data/homes";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";

const ROOMS = [["great-room-sunset", "Great room"], ["master-bedroom", "Master bedroom"], ["dining-room", "Dining room"], ["master-bathroom", "Bathroom"], ["show-kitchen", "Kitchen"], ["library", "Library"], ["bedroom-04", "Guest suite"]] as const;
type View = { room: string; home: number };
const colours = (h: Home) => `conic-gradient(${h.materials.map(([, c], i) => `${c} ${i * 25}% ${i * 25 + 25}%`).join(", ")})`;

/** One room, eight interiors. The pictures are taken from the same place in every home, so only the interior changes while the light runs over it. */
export function SameRoom() {
  const root = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View & { before: View | null }>({ room: ROOMS[0][0], home: 1, before: null });
  const home = HOMES[view.home];
  const now = roomIn(home, view.room);
  const was = view.before && roomIn(HOMES[view.before.home], view.before.room);
  const show = (next: Partial<View>) => {
    const to = { room: next.room ?? view.room, home: next.home ?? view.home };
    if (to.room !== view.room || to.home !== view.home) setView({ ...to, before: { room: view.room, home: view.home } });
  };
  const right = !view.before || view.home >= view.before.home;
  useGSAP(
    () => {
      if (!view.before || prefersReduced()) return;
      const s = { v: 0 };
      const box = root.current;
      gsap.to(s, {
        v: 100, duration: 1.25, ease: "power2.inOut",
        onUpdate: () => {
          box?.style.setProperty("--wipe", right ? `inset(0 0 0 ${100 - s.v}%)` : `inset(0 ${100 - s.v}% 0 0)`);
          box?.style.setProperty("--edge", `${right ? 100 - s.v : s.v}%`);
        },
      });
      gsap.fromTo(".wipe-edge", { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.3, delay: 1.05 });
    },
    { dependencies: [view], scope: root, revertOnUpdate: true },
  );
  return (
    <div>
      <div role="group" aria-label="Room" className="-mx-5 mb-5 flex gap-6 overflow-x-auto px-5 text-[15px] [scrollbar-width:none] md:mx-0 md:flex-wrap md:gap-x-8 md:px-0">
        {ROOMS.map(([id, name]) => <button key={id} type="button" aria-pressed={view.room === id} onClick={() => show({ room: id })} className="pick shrink-0">{name}</button>)}
      </div>
      <div ref={root} className="relative aspect-[4/5] overflow-hidden rounded-[26px] bg-deep sm:aspect-[16/10] lg:aspect-auto lg:h-[min(46vw,64svh)]">
        {was && <Image key={`${was.image}-`} src={was.image} alt="" fill sizes="92vw" loading="eager" className="object-cover" style={{ objectPosition: was.focus }} />}
        <div key={now.image} className={`absolute inset-0 ${was ? "[clip-path:var(--wipe,inset(0))]" : ""}`}>
          <Image src={now.image} alt={`${now.name} of ${home.title}`} fill sizes="92vw" className="object-cover" style={{ objectPosition: now.focus }} />
        </div>
        <span aria-hidden="true" className="wipe-edge invisible absolute inset-y-0 left-[var(--edge,0%)] w-px bg-lamp shadow-[0_0_44px_10px_rgb(255_194_122/0.55)]" />
        <div aria-hidden="true" className="scrim-corner !h-[62%]" />
        <div aria-live="polite" className="absolute bottom-0 left-0 right-0 flex flex-col items-start gap-1 p-5 md:p-9">
          <Words as="p" text={home.title} className="t-lg" />
          <Words text={now.text} className="max-w-[46ch] text-stone/90" delay={0.08} />
          <PageLink href={`/homes/${home.key}`} className="link mt-1 text-[15px] font-semibold">Floors {home.from} to {home.to}</PageLink>
        </div>
      </div>
      {/* each home as a round sample of its four materials */}
      <div role="group" aria-label="Interior" className="mt-6 grid grid-cols-4 gap-y-4 sm:grid-cols-8">
        {HOMES.map((h, i) => (
          <button key={h.key} type="button" aria-pressed={i === view.home} onClick={() => show({ home: i })} className="group flex flex-col items-center gap-2.5 text-[14px]">
            <span aria-hidden="true" className={`size-14 rounded-full transition-[box-shadow,transform] duration-700 ease-soft group-hover:rotate-45 md:size-16 ${i === view.home ? "rotate-45 shadow-[0_0_0_3px_var(--color-slate),0_0_0_5px_var(--color-lamp)]" : "shadow-[0_0_0_1px_rgb(232_229_222/0.25)]"}`} style={{ background: colours(h) }} />
            <span className={`transition-colors duration-500 ${i === view.home ? "font-semibold text-lamp" : "text-mist group-hover:text-stone"}`}>{h.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
