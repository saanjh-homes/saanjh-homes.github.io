"use client";
import Image from "next/image";
import { useRef } from "react";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";

/** The same room in the afternoon and in the evening. The visitor pulls the evening over the picture. */
export function DayEvening({ day, evening, focus, name }: { day: string; evening: string; focus: string; name: string }) {
  const root = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const put = (v: number) => root.current?.style.setProperty("--cut", `${v}%`);
  useGSAP(
    () => {
      if (prefersReduced()) return;
      // it shows once by itself what can be done with it
      const s = { v: 96 };
      put(96);
      gsap.to(s, {
        v: 50, duration: 1.9, ease: "power3.inOut", scrollTrigger: { trigger: root.current, start: "top 55%", once: true },
        onUpdate: () => {
          put(s.v);
          if (range.current) range.current.value = String(s.v);
        },
      });
    },
    { scope: root },
  );
  return (
    <div ref={root} className="group relative aspect-[4/5] overflow-hidden rounded-[26px] [--cut:50%] sm:aspect-[16/9] lg:aspect-[2/1]">
      <Image src={day} alt={`${name} in the afternoon`} fill sizes="92vw" className="object-cover" style={{ objectPosition: focus }} />
      <div className="absolute inset-0 [clip-path:inset(0_0_0_var(--cut))]">
        <Image src={evening} alt={`${name} in the evening`} fill sizes="92vw" className="object-cover" style={{ objectPosition: focus }} />
      </div>
      <span className="glass pointer-events-none absolute bottom-4 left-4 rounded-full px-4 py-2 text-[14px] font-semibold">Afternoon</span>
      <span className="glass pointer-events-none absolute bottom-4 right-4 rounded-full px-4 py-2 text-[14px] font-semibold">Evening</span>
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[var(--cut)] w-px bg-stone/80">
        <span className="absolute left-1/2 top-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-lamp text-ink shadow-[0_0_34px_4px_rgb(255_194_122/0.5)] transition-transform duration-500 ease-soft group-active:scale-90">
          <svg width="24" height="12" viewBox="0 0 24 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 1 1 6l5 5M18 1l5 5-5 5" /></svg>
        </span>
      </div>
      <input ref={range} type="range" min={0} max={100} defaultValue={50} aria-label="Afternoon or evening" onInput={(e) => put(Number(e.currentTarget.value))} className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0" />
    </div>
  );
}
