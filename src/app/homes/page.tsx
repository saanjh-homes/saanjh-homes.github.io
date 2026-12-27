import type { Metadata } from "next";
import { PriceButton } from "@/components/contact/PriceButton";
import { HomesTower } from "@/components/homes/HomesTower";
import { SameRoom } from "@/components/homes/SameRoom";
import { PageLink } from "@/components/layout/Curtain";
import { Footer } from "@/components/layout/Footer";
import { Parallax } from "@/components/ui/Parallax";
import { Reveal, RevealText } from "@/components/ui/Reveal";

export const metadata: Metadata = {
  title: "The eight homes",
  description: "Eight interiors in one tower at Lake Geneva. One home on every floor, each with its own materials, rooms and terraces.",
  alternates: { canonical: "/homes" },
};

export default function HomesPage() {
  return (
    <>
      <HomesTower />
      <section className="shell bg-slate pb-24 pt-20 md:pb-32 md:pt-28">
        <div className="mb-9 flex flex-col gap-4 md:mb-12 md:flex-row md:items-end md:justify-between md:gap-16">
          <RevealText as="h2" className="t-xl">The same room, eight times</RevealText>
          <RevealText className="lead max-w-[40ch]">Choose a room, then touch the materials below it. The walls stay, everything else changes.</RevealText>
        </div>
        <SameRoom />
      </section>
      <section className="relative overflow-hidden">
        <Parallax src="/img/tower/blue" alt="The tower at the blue hour, with lights in the homes" sizes="100vw" className="h-[78svh] min-h-[30rem]" depth={14} focus="52% 60%" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-deep via-deep/75 via-45% to-transparent to-80% lg:bg-gradient-to-r lg:from-deep/85 lg:via-deep/45 lg:via-50% lg:to-100%" />
        <div className="shell absolute inset-0 flex flex-col items-start justify-end gap-5 pb-14 lg:justify-center lg:pb-0">
          <RevealText as="h2" className="t-xl max-w-[16ch]">Tell us which floor you like</RevealText>
          <RevealText className="lead max-w-[38ch]">We do not print prices. Write to us, and you get an answer for exactly the home you have in mind.</RevealText>
          <Reveal className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <PriceButton />
            <PageLink href="/visit" className="link">Book a visit</PageLink>
          </Reveal>
        </div>
      </section>
      <Footer />
    </>
  );
}
