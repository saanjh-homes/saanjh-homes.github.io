"use client";
import Image from "next/image";
import { useState } from "react";
import { CARS } from "@/data/cars";
import { PageLink } from "@/components/layout/Curtain";
import { Parallax } from "@/components/ui/Parallax";
import { RevealText } from "@/components/ui/Reveal";

/** One small place on the page for the parking bays: the building is the main thing. */
export function CarsTeaser() {
  const [on, setOn] = useState<number | null>(null);
  return (
    <section id="cars-teaser" aria-label="Cars" className="shell bg-slate pt-20 md:pt-28">
      <div className="grid items-center gap-x-14 gap-y-7 md:grid-cols-[1.25fr_1fr]">
        <div className="relative aspect-[16/9] overflow-hidden rounded-[22px] bg-deep">
          <Parallax src="/img/cars/five-cars" alt="Five cars in lit stone bays in front of the tower, with mountains behind" sizes="(max-width: 768px) 100vw, 55vw" className="h-full" focus="50% 62%" depth={12} />
          {CARS.map((c, i) => (
            <Image key={c.id} src={c.image} alt="" fill sizes="55vw" loading="lazy" className={`object-cover object-[52%_60%] transition-[opacity,scale] duration-[900ms] ease-soft max-md:hidden ${on === i ? "scale-100 opacity-100" : "scale-[1.04] opacity-0"}`} />
          ))}
        </div>
        <div>
          <RevealText as="h2" className="t-lg">A place for your car</RevealText>
          <RevealText className="lead mt-2">The residents&rsquo; cars wait in lit stone bays beside the entrance. Turn these five round and look at every side.</RevealText>
          <ul className="mt-4 border-t border-stone/12" onPointerLeave={() => setOn(null)}>
            {CARS.map((c, i) => (
              <li key={c.id}>
                <PageLink href={`/cars?car=${c.id}`} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} className="group flex min-h-11 items-center gap-3 border-b border-stone/12 py-1.5 text-[15px] transition-[padding] duration-500 ease-soft hover:pl-2">
                  <span aria-hidden="true" className="size-3 shrink-0 rounded-full outline outline-1 outline-stone/35 transition-transform duration-500 ease-soft group-hover:scale-125" style={{ background: c.swatch }} />
                  <span className="font-semibold">{c.name}</span>
                  <span className="ml-auto text-[14px] text-mist">{c.paint}</span>
                </PageLink>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
