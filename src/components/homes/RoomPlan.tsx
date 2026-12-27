"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { PageLink } from "@/components/layout/Curtain";
import { ROOMS, placeText, planSpot, roomPicture } from "@/data/rooms";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { homeLink } from "@/lib/tour";

/** The plan of a home and the list of its rooms. Pointing at one shows the other. */
export function RoomPlan({ floor, title }: { floor: number; title: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState<string | null>(null);
  useGSAP(
    () => {
      if (prefersReduced()) return;
      gsap.fromTo(".plan", { yPercent: 12, rotate: -4, scale: 0.92 }, { yPercent: 0, rotate: 0, scale: 1, ease: "none", scrollTrigger: { trigger: ".plan", start: "top bottom", end: "center 55%", scrub: 0.8 } });
      gsap.from(".room-line", { autoAlpha: 0, y: 16, duration: 0.6, stagger: 0.045, clearProps: "all", scrollTrigger: { trigger: ".room-list", start: "top 82%", once: true } });
    },
    { scope: root },
  );
  return (
    <div ref={root} className="grid items-center gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1.9fr)_minmax(17rem,1fr)]">
      <div className="plan relative -mx-5 aspect-[16/9] md:mx-0 lg:-ml-[4%]">
        <Image src={roomPicture("plan", floor).image} alt={`${title} with the walls cut open, seen from above`} fill sizes="(max-width: 1024px) 100vw, 66vw" className="object-contain" />
        {ROOMS.map((r) => (
          <PageLink key={r.id} href={homeLink(r.id, floor)} aria-label={`${r.name} in 3D`} onPointerEnter={() => setOn(r.id)} onPointerLeave={() => setOn(null)} onFocus={() => setOn(r.id)} onBlur={() => setOn(null)} style={planSpot(r, floor)} className={`absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center ${on === r.id ? "z-10" : ""}`}>
            <span aria-hidden="true" className={`size-3 rounded-full bg-lamp shadow-[0_0_0_4px_rgb(29_36_46/0.55),0_0_20px_2px_rgb(255_194_122/0.7)] transition-transform duration-500 ease-soft ${on === r.id ? "scale-150" : ""}`} />
            <span aria-hidden="true" className={`glass pointer-events-none absolute bottom-full whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-[opacity,transform] duration-300 ${on === r.id ? "opacity-100" : "translate-y-1 opacity-0"}`}>{r.name}</span>
          </PageLink>
        ))}
      </div>
      <ul className="room-list grid gap-x-8 sm:grid-cols-2 lg:grid-cols-1">
        {ROOMS.map((r) => (
          <li key={r.id} className="room-line border-t border-line/70">
            <PageLink href={homeLink(r.id, floor)} title={placeText(r.id, floor).text} onPointerEnter={() => setOn(r.id)} onPointerLeave={() => setOn(null)} onFocus={() => setOn(r.id)} onBlur={() => setOn(null)} className={`flex min-h-11 items-center justify-between gap-6 text-[15px] transition-[color,padding] duration-500 ease-soft ${on === r.id ? "pl-2 text-lamp" : ""}`}>
              <span>{r.name}</span>
              {/* the top floors are smaller than this plan, so their rooms have no size yet */}
              {floor < 36 && <span className="text-mist">about {r.area} m²</span>}
            </PageLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
