"use client";
import Image from "next/image";
import { useRef } from "react";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";

const HOURS = [["morning", "Morning"], ["afternoon", "Afternoon"], ["sunset", "Sunset"], ["blue", "Blue hour"], ["night", "Night"], ["fog", "Fog"], ["rain", "Rain"], ["snow", "Snow"]] as const;

/** Eight towers side by side: the same building from the same place, in eight kinds of light. The columns pass at different speeds. */
export function Hours() {
  const root = useRef<HTMLUListElement>(null);
  useGSAP(
    () => {
      if (prefersReduced()) return;
      gsap.utils.toArray<HTMLElement>(".hour", root.current).forEach((el, i) => {
        gsap.fromTo(el, { yPercent: i % 2 ? 13 : -5 }, { yPercent: i % 2 ? -5 : 5, ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: 0.4 } });
        gsap.fromTo(el.querySelector(".hour-shot"), { scale: 1.22 }, { scale: 1, ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "center center", scrub: 0.4 } });
      });
    },
    { scope: root },
  );
  return (
    <ul ref={root} className="grid grid-cols-4 gap-x-2 gap-y-12 md:gap-x-3 lg:grid-cols-8">
      {HOURS.map(([id, name]) => (
        <li key={id} className="hour">
          <figure>
            <div className="relative h-[44svh] max-h-[24rem] overflow-hidden rounded-[16px] lg:h-[72svh] lg:max-h-[44rem]">
              <Image src={`/img/tower/${id}`} alt={`The tower: ${name.toLowerCase()}`} fill sizes="(max-width: 768px) 90vh, 130vh" className="hour-shot object-cover object-[51.6%_50%]" />
            </div>
            <figcaption className="mt-3 text-center text-[14px] text-mist">{name}</figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}
