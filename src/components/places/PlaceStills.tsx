import Image from "next/image";
import type { ReactNode } from "react";
import type { Stop } from "@/data/explore";
import { Reveal, RevealText } from "@/components/ui/Reveal";

/** The same walk in finished pictures, for visitors without 3D graphics. */
export function PlaceStills({ stops, children }: { stops: Stop[]; children?: ReactNode }) {
  const [first, ...rest] = stops;
  return (
    <div className="bg-slate">
      <section aria-label={first.title} className="relative h-screen-s min-h-[20rem] overflow-hidden">
        <Image src={first.image} alt={first.alt} fill sizes="100vw" preload className="object-cover object-[62%_50%]" />
        <div aria-hidden="true" className="scrim" />
        {/* the menu must be readable on a bright sky */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-slate/60 to-transparent" />
        <div className="shell absolute inset-x-0 bottom-0 pb-12 md:pb-16 [@media(max-height:480px)]:pb-6">
          <h1 className="t-hero max-w-[14ch] [@media(max-height:480px)]:max-w-none [@media(max-height:480px)]:text-[2.5rem]">{first.title}</h1>
          <p className="lead mt-4 max-w-[42ch] [@media(max-height:480px)]:mt-2 [@media(max-height:480px)]:max-w-[60ch]">{first.text}</p>
        </div>
      </section>
      <section aria-label="The walk in pictures" className="shell flex flex-col gap-16 py-20 md:gap-28 md:py-32">
        {rest.map((s, i) => (
          <figure key={s.id} className={i % 2 ? "md:ml-auto md:w-[66%]" : "md:w-[72%]"}>
            <Reveal className="relative aspect-[16/9] overflow-hidden rounded-[22px] bg-deep"><Image src={s.image} alt={s.alt} fill sizes="(max-width: 768px) 92vw, 68vw" loading="lazy" className="object-cover" /></Reveal>
            <figcaption className="mt-5">
              <RevealText as="h2" className="t-lg">{s.title}</RevealText>
              <RevealText className="lead mt-2 max-w-[46ch]">{s.text}</RevealText>
            </figcaption>
          </figure>
        ))}
      </section>
      {children}
    </div>
  );
}
