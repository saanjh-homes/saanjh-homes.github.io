"use client";
import Image from "next/image";
import { useRef, useState, type CSSProperties } from "react";
import { GROUPS } from "@/data/floors";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { glideInto } from "@/lib/scroll";
import { pickFloor } from "@/lib/tour";
import { RevealText } from "@/components/ui/Reveal";

/** which part of the picture stays in view when the strip is narrow: the edge of the terraces */
const FOCUS = ["74%", "72%", "78%", "88%", "72%", "78%", "76%", "44%"];

/** The building from close: eight kinds of terraces side by side. The one you point at opens. */
export function Terraces() {
  const root = useRef<HTMLElement>(null);
  const [on, setOn] = useState(3);
  useGSAP(
    () => {
      if (prefersReduced()) return;
      // the terraces stand behind their windows: they pass a little slower than the page
      gsap.fromTo(".view", { yPercent: -5 }, { yPercent: 5, ease: "none", scrollTrigger: { trigger: ".strips", start: "top bottom", end: "bottom top", scrub: true } });
      gsap.from(".strip", { yPercent: 9, autoAlpha: 0, duration: 1.2, stagger: 0.07, ease: "power3.out", clearProps: "transform,opacity,visibility", scrollTrigger: { trigger: ".strips", start: "top 82%", once: true } });
    },
    { scope: root },
  );
  const see = (i: number) => {
    const floor = GROUPS[i].from + 2;
    pickFloor(floor);
    glideInto("floors", (floor - 1) / 39);
  };
  return (
    <section ref={root} id="terraces" aria-label="Eight kinds of terraces" className="relative bg-slate pb-16 pt-20 md:pb-24 md:pt-28">
      <div className="shell flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-16">
        <RevealText as="h2" className="t-xl">Eight kinds of terraces</RevealText>
        <RevealText className="lead md:pb-1">The tower changes its face every five floors. Stone, timber, water and trees, from the garden up to the crown.</RevealText>
      </div>
      <ul className="strips shell mt-8 flex gap-2 overflow-x-auto [scrollbar-width:none] max-md:snap-x max-md:snap-mandatory max-md:scroll-px-5 md:mt-12 md:h-[min(68vh,40vw)] md:min-h-[380px]">
        {GROUPS.map((g, i) => {
          const open = i === on;
          return (
            <li key={g.name} style={{ flexGrow: open ? 9 : 1 }} className="strip group relative min-w-0 basis-0 overflow-hidden rounded-[22px] bg-deep transition-[flex-grow] duration-[1100ms] ease-soft max-md:aspect-[4/5] max-md:w-[74vw] max-md:shrink-0 max-md:!grow-0 max-md:basis-auto max-md:snap-start" onPointerEnter={(e) => e.pointerType === "mouse" && setOn(i)}>
              {/* the picture keeps its size while the strip opens, so nothing stretches */}
              <div className="absolute inset-y-0 left-1/2 w-full -translate-x-1/2 md:w-[max(100%,46vw)]" style={{ "--at": FOCUS[i] } as CSSProperties}>
                <div className="view absolute inset-x-0 -inset-y-[6%]">
                  <Image src={g.image} alt={`Terraces of the ${g.name}`} fill sizes="(max-width: 768px) 74vw, 60vw" className={`object-cover object-[var(--at)_50%] transition-[scale,filter] duration-[1400ms] ease-soft ${open ? "scale-100" : "md:scale-[1.06] md:brightness-[.72]"}`} />
                </div>
              </div>
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-deep/90 via-deep/10 to-transparent" />
              <button type="button" aria-expanded={open} aria-label={`${g.name}, floors ${g.from} to ${g.to}`} onClick={() => setOn(i)} onFocus={() => setOn(i)} className="absolute inset-0 rounded-[22px] -outline-offset-4 max-md:hidden" />
              <span aria-hidden="true" className={`pointer-events-none absolute bottom-6 left-1/2 origin-left -rotate-90 whitespace-nowrap text-[14px] font-semibold transition-opacity duration-500 max-md:hidden ${open ? "opacity-0" : "opacity-100 delay-300"}`}>{g.name}</span>
              <div className={`pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-start p-5 transition-[opacity,transform] duration-700 ease-soft md:w-[min(46vw,560px)] md:p-7 ${open ? "opacity-100 md:delay-300" : "md:translate-y-4 md:opacity-0"}`}>
                <p className="text-[14px] font-semibold text-lamp">Floors {g.from} to {g.to}</p>
                <h3 className="t-md mt-1">{g.name}</h3>
                <p className="mt-1.5 max-w-[38ch] text-[15px] text-stone/88">{g.text}</p>
                <button type="button" tabIndex={open ? 0 : -1} onClick={() => see(i)} className={`link mt-1 text-[15px] font-semibold ${open ? "pointer-events-auto" : "max-md:pointer-events-auto"}`}>See it on the tower</button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
