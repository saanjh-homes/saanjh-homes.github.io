import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { DayEvening } from "@/components/homes/DayEvening";
import { FloorPicker } from "@/components/homes/FloorPicker";
import { HomeHero } from "@/components/homes/HomeHero";
import { RoomPlan } from "@/components/homes/RoomPlan";
import { RoomSlider } from "@/components/homes/RoomSlider";
import { PageLink } from "@/components/layout/Curtain";
import { Footer } from "@/components/layout/Footer";
import { Parallax } from "@/components/ui/Parallax";
import { Reveal, RevealText } from "@/components/ui/Reveal";
import { Swatches } from "@/components/ui/Swatches";
import { HOMES, homeByKey, roomIn, showFloor } from "@/data/homes";
import { SITE } from "@/data/site";

type Props = { params: Promise<{ slug: string }> };
/** exactly eight pages, made at build time */
export const dynamicParams = false;
export const generateStaticParams = () => HOMES.map((h) => ({ slug: h.key }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const home = homeByKey((await params).slug);
  if (!home) return {};
  return { title: home.title, description: `${home.lead} Floors ${home.from} to ${home.to} of the Saanjh tower at Lake Geneva.`, alternates: { canonical: `/homes/${home.key}` }, openGraph: { type: "website", siteName: SITE.name, title: `${home.title} | ${SITE.name}`, description: home.lead, images: [{ url: `/img/share/${home.key}.jpg`, width: 1200, height: 630, alt: `The great room of ${home.title}` }] } };
}

export default async function HomePage({ params }: Props) {
  const home = homeByKey((await params).slug);
  if (!home) notFound();
  const next = HOMES[(HOMES.indexOf(home) + 1) % HOMES.length];
  const nextShot = roomIn(next, next.show[0]);
  const floor = showFloor(home);
  const great = roomIn(home, "great-room");
  const evening = roomIn(home, "great-room-sunset");
  const [first, ...rest] = home.story[0].split(/(?<=\.) /);
  const facts = [
    ["Inside", home.size.replace(/ inside$/, "")],
    ["Terrace", floor > 35 ? "Planted, on all sides" : "About 280 m² (3,000 sq ft)"],
    ["Bedrooms", "Four suites, each with its own bathroom"],
    ["On each floor", "One home and no neighbours"],
  ];
  return (
    <>
      <HomeHero home={home} />
      <section className="shell bg-slate pb-20 pt-16 md:pb-28 md:pt-24">
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
          <div>
            <RevealText as="h2" className="t-xl max-w-[18ch]">{first}</RevealText>
            {rest.length > 0 && <RevealText className="lead mt-6">{rest.join(" ")}</RevealText>}
            <RevealText className="lead mt-4">{home.story[1]}</RevealText>
            <Reveal className="mt-8"><Swatches items={home.materials} /></Reveal>
          </div>
          <Parallax src={home.facade} alt={`The terraces of floors ${home.from} to ${home.to}, seen from outside`} sizes="(max-width: 1024px) 92vw, 46vw" className="aspect-[4/3] rounded-[26px]" open depth={12} />
        </div>
        <dl className="mt-14 grid gap-x-10 sm:grid-cols-2 md:mt-20 lg:grid-cols-4">
          {facts.map(([k, v]) => (
            <div key={k} className="border-t border-line py-5">
              <dt className="t-md font-display text-lamp">{k}</dt>
              <dd className="mt-1 max-w-[26ch] text-[15px]">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <RoomSlider title={`Rooms of ${home.title}`} floor={floor} shots={home.show.slice(1).map((id) => roomIn(home, id))} />
      <section className="shell bg-slate pb-20 pt-20 md:pb-28 md:pt-28">
        <div className="mb-9 flex flex-col gap-4 md:mb-12 md:flex-row md:items-end md:justify-between md:gap-16">
          <RevealText as="h2" className="t-xl">One room, two moods</RevealText>
          <RevealText className="lead max-w-[38ch]">Pull the light across the picture and see how the great room changes when the sun goes down behind the lake.</RevealText>
        </div>
        <DayEvening day={great.image} evening={evening.image} focus={great.focus} name={`The great room of ${home.title}`} />
      </section>
      <section className="shell scroll-mt-16 overflow-clip bg-slate pb-20 md:pb-28">
        <RevealText as="h2" className="t-xl">All rooms on one floor</RevealText>
        <RevealText className="lead mb-6 mt-4">Choose a room, and you stand in it.</RevealText>
        <RoomPlan floor={floor} title={home.title} />
      </section>
      <section className="shell scroll-mt-16 bg-slate pb-20 md:pb-28">
        <FloorPicker home={home} />
      </section>
      <PageLink href={`/homes/${next.key}`} className="group relative block h-[62svh] min-h-[24rem] overflow-hidden">
        <Image src={nextShot.image} alt="" fill sizes="100vw" className="object-cover transition-transform duration-[2200ms] ease-soft group-hover:scale-[1.04]" style={{ objectPosition: nextShot.focus }} />
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-deep/90 via-deep/25 to-deep/30" />
        <span className="shell absolute inset-x-0 bottom-0 flex items-end justify-between gap-8 pb-10 md:pb-14">
          <span>
            <span className="block text-mist">Next, on floors {next.from} to {next.to}</span>
            <span className="t-xl mt-1.5 block font-display">{next.title}</span>
          </span>
          <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-lamp text-ink transition-transform duration-700 ease-soft group-hover:translate-x-2">
            <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10h11.5M11 5.2 15.8 10 11 14.8" /></svg>
          </span>
        </span>
      </PageLink>
      <Footer />
    </>
  );
}
