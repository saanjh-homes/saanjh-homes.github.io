import { EXPLORE, placeLink, type PlaceKey } from "@/data/explore";
import { PageLink } from "@/components/layout/Curtain";
import { Parallax } from "@/components/ui/Parallax";
import { RevealText } from "@/components/ui/Reveal";

/** The other walks, at the end of one. */
export function ExploreNext({ now }: { now: PlaceKey }) {
  const others = EXPLORE.filter((p) => p.key !== now);
  if (!others.length) return null;
  return (
    <section aria-label="More to explore" className="shell bg-slate pb-20 md:pb-32">
      <RevealText as="h2" className="t-xl">Go on exploring</RevealText>
      <ul className="mt-9 grid gap-x-10 gap-y-12 md:mt-12 md:grid-cols-[1.35fr_1fr] md:items-end">
        {others.map((p) => (
          <li key={p.key}>
            <PageLink href={placeLink(p.key)} className="group block">
              <Parallax src={p.image} alt={p.alt} sizes="(max-width: 768px) 92vw, 56vw" className="aspect-[16/10] rounded-[22px]" depth={12} />
              <span className="mt-5 flex items-baseline justify-between gap-6">
                <span className="t-md font-display">{p.name}</span>
                <span className="link nav-link text-[15px]">Start the walk</span>
              </span>
              <span className="mt-1.5 block text-[15px] text-mist">{p.line}</span>
            </PageLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
