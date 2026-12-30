"use client";
import Image from "next/image";
import { useState } from "react";
import { CARS } from "@/data/cars";
import { PageLink } from "@/components/layout/Curtain";
import { Parallax } from "@/components/ui/Parallax";
import { RevealText } from "@/components/ui/Reveal";

/** One small place on the page for the parking: the building is the main thing. */
export function CarsTeaser() {
  const [on, setOn] = useState<number | null>(null);
  return (
    <section id="cars-teaser" aria-label="Parking" className="shell bg-slate pt-20 md:pt-28">
      <div className="grid items-center gap-x-14 gap-y-7 md:grid-cols-[1.25fr_1fr]">
        <div className="relative aspect-[16/9] overflow-hidden rounded-[22px] bg-deep">
          <Parallax src="/img/places/parking-lake" alt="Five cars in the parking under the garden, in front of a deep blue ribbed wall" sizes="(max-width: 768px) 100vw, 55vw" className="h-full" depth={12} />
          {CARS.map((c, i) => (
            <Image key={c.id} src={`/img/places/parking-car-${c.id}`} alt="" fill sizes="55vw" loading="lazy" className={`object-cover transition-[opacity,scale] duration-[900ms] ease-soft max-md:hidden ${on === i ? "scale-100 opacity-100" : "scale-[1.04] opacity-0"}`} />
          ))}
        </div>
        <div>
          <RevealText as="h2" className="t-lg">Your car lives here too</RevealText>
          <RevealText className="lead mt-2">Three quiet levels under the garden, a charger at every place, and two glass lifts for the cars. Walk round these five.</RevealText>
          <ul className="mt-4 border-t border-stone/12" onPointerLeave={() => setOn(null)}>
            {CARS.map((c, i) => (
              <li key={c.id}>
                <PageLink href={`/parking?car=${c.id}`} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} className="group flex min-h-11 items-center gap-3 border-b border-stone/12 py-1.5 text-[15px] transition-[padding] duration-500 ease-soft hover:pl-2">
                  <span aria-hidden="true" className="size-3 shrink-0 rounded-full outline outline-1 outline-stone/35 transition-transform duration-500 ease-soft group-hover:scale-125" style={{ background: c.swatch }} />
                  <span className="font-semibold">{c.name}</span>
                  <span className="ml-auto text-[14px] text-mist">{c.paint}</span>
                </PageLink>
              </li>
            ))}
          </ul>
          <PageLink href="/parking" className="cta mt-7">Walk through the parking</PageLink>
        </div>
      </div>
    </section>
  );
}
