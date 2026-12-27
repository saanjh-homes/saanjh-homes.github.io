import type { Metadata } from "next";
import { Builders } from "@/components/about/Builders";
import { Hours } from "@/components/about/Hours";
import { TowerRise } from "@/components/about/TowerRise";
import { PageLink } from "@/components/layout/Curtain";
import { Footer } from "@/components/layout/Footer";
import { VisitBand } from "@/components/sections/VisitBand";
import { Parallax } from "@/components/ui/Parallax";
import { ReadAlong } from "@/components/ui/ReadAlong";
import { Reveal, RevealText } from "@/components/ui/Reveal";
import { PLACES } from "@/data/places";

export const metadata: Metadata = {
  title: "About us",
  description: "Saanjh is one tower above Lake Geneva with forty homes, one on every floor, in its own garden.",
  alternates: { canonical: "/about" },
};
/** the four places of the park, each at its own width, so the page reads like a walk and not like a table */
const FRAMES = ["md:w-[58%]", "md:ml-auto md:w-[46%] md:-mt-[18vw]", "md:ml-[3%] md:w-[43%] md:mt-[4vw]", "md:ml-auto md:w-[50%] md:-mt-[14vw]"];

export default function AboutPage() {
  return (
    <>
      <TowerRise />
      <section className="shell bg-slate py-24 md:py-40">
        <ReadAlong className="mx-auto max-w-[27ch] text-center md:max-w-[32ch]">Everything here begins with the evening: the last light on the lake, the lamps behind the glass, the sound of water in the garden. The tower is built around that hour.</ReadAlong>
      </section>
      <section aria-label="The tower in eight kinds of light" className="shell overflow-clip bg-slate pb-24 md:pb-36">
        <div className="mb-14 flex flex-col gap-4 md:mb-20 md:flex-row md:items-end md:justify-between md:gap-16">
          <RevealText as="h2" className="t-xl">Never the same tower twice</RevealText>
          <RevealText className="lead max-w-[40ch]">On our homepage the tower stands in the weather of your own city, at your own time of day. Here are eight of its faces.</RevealText>
        </div>
        <Hours />
      </section>
      <section aria-label="The park" className="shell bg-deep py-20 md:py-32">
        <RevealText as="h2" className="t-xl max-w-[16ch]">The park at your feet</RevealText>
        <RevealText className="lead mt-4">Forty families share one garden, and it is large enough to be alone in.</RevealText>
        <div className="mt-12 flex flex-col gap-14 md:mt-16 md:gap-0">
          {PLACES.map((p, i) => (
            <figure key={p.id} className={`relative ${FRAMES[i]}`}>
              <Parallax src={`/img/grounds/${p.id}`} alt={p.alt} sizes="(max-width: 768px) 92vw, 56vw" className="aspect-[16/10] rounded-[22px]" depth={14} open />
              <figcaption className="mt-5">
                <RevealText as="h3" className="t-md">{p.name}</RevealText>
                <RevealText className="mt-1.5 max-w-[42ch] text-[15px] text-mist">{p.text}</RevealText>
                {p.link && <Reveal><PageLink href={p.link.href} className="link text-[15px]">{p.link.label}</PageLink></Reveal>}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      {/* the three people are examples with invented names: not on the public preview until the client sends the real ones (data/builders.ts) */}
      {process.env.NEXT_PUBLIC_STATIC !== "1" && <Builders />}
      <VisitBand />
      <Footer />
    </>
  );
}
