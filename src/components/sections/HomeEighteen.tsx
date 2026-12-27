"use client";
import Image from "next/image";
import { useRef } from "react";
import { GROUPS, groupOf, homeOf } from "@/data/floors";
import { ROOMS, planSpot, roomPicture } from "@/data/rooms";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { homeLink, tour } from "@/lib/tour";
import { PageLink } from "@/components/layout/Curtain";
import { Reveal, RevealText } from "@/components/ui/Reveal";

const facts = (floor: number) => [
  ["Inside", floor > 35 ? "About 580 to 260 m², each floor steps back" : "About 660 m² (7,100 sq ft)"],
  ["Terrace", floor > 35 ? "Planted, on all sides" : "About 280 m² (3,000 sq ft)"],
  ["Bedrooms", "Four suites, each with its own bathroom"],
  ["Lake side", "Great room, dining room and master suite"],
];
const LAKE = ROOMS.filter((r) => ["great-room", "dining-room", "master-bedroom", "library", "cinema", "terrace"].includes(r.id));

export function HomeEighteen() {
  const root = useRef<HTMLElement>(null);
  const floor = tour.use((s) => s.floor);
  const home = homeOf(floor);
  useGSAP(
    () => {
      if (prefersReduced()) return;
      // the opened floor settles into place while it comes into view
      gsap.fromTo(".plan", { yPercent: 14, scale: 0.92, rotate: -3 }, { yPercent: -4, scale: 1, rotate: 0, ease: "none", scrollTrigger: { trigger: ".plan", start: "top bottom", end: "center 45%", scrub: 0.8 } });
      gsap.from(".plan-tag", { autoAlpha: 0, scale: 0.8, duration: 0.5, stagger: 0.07, scrollTrigger: { trigger: ".plan", start: "top 40%", once: true } });
    },
    { scope: root },
  );
  return (
    <section ref={root} id="plan" aria-label="The home, cut open" className="shell relative overflow-hidden pb-20 pt-20 md:pb-28 md:pt-28">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-16">
        <RevealText as="h2" className="t-xl">One home, the whole floor</RevealText>
        <div className="flex max-w-[460px] flex-col items-start gap-5">
          <RevealText className="lead">This is one of our homes, cut open. Every floor is planned the same way: one front door, windows on all sides, and a terrace that goes all the way round.</RevealText>
          <Reveal><PageLink href={homeLink(undefined, floor)} className="cta">Walk through the home</PageLink></Reveal>
        </div>
      </div>
      <div className="plan relative mx-auto mt-4 aspect-[16/9] w-[118%] max-w-[1500px] -translate-x-[8%] md:w-full md:translate-x-0">
        <Image key={home} src={roomPicture("plan", floor).image} alt={`Floor ${floor} with the walls cut open: one furnished home around the lifts, with a terrace on all sides`} fill sizes="(max-width: 768px) 118vw, 90vw" className="object-contain" />
        {LAKE.map((r) => (
          <PageLink key={r.id} href={homeLink(r.id, floor)} style={planSpot(r, floor)} className="plan-tag group absolute grid min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 place-items-center max-md:hidden">
            <span className="whitespace-nowrap glass rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors duration-500 group-hover:bg-lamp group-hover:text-ink">{r.name}</span>
          </PageLink>
        ))}
      </div>
      <p className="text-center text-[15px] text-mist" aria-live="polite">Floor {floor}, {GROUPS[groupOf(floor)].name.split(" ")[0]} interior</p>
      <dl className="mt-10 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
        {facts(floor).map(([k, v]) => (
          <div key={k} className="border-t border-line py-5">
            <dt className="t-md font-display text-lamp">{k}</dt>
            <dd className="mt-1 max-w-[26ch] text-[15px]">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
