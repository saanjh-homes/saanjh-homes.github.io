"use client";
import Image from "next/image";
import { useRef } from "react";
import { PriceButton } from "@/components/contact/PriceButton";
import { PageLink } from "@/components/layout/Curtain";
import { Reveal, RevealText } from "@/components/ui/Reveal";
import { roomIn, showFloor, type Home } from "@/data/homes";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { homeLink } from "@/lib/tour";

/** The first screen of a home: its best room, as wide as the screen. While the page goes on, the visitor seems to step back from it. */
export function HomeHero({ home }: { home: Home }) {
  const root = useRef<HTMLElement>(null);
  const shot = roomIn(home, home.show[0]);
  useGSAP(
    () => {
      if (prefersReduced()) return;
      gsap.fromTo(".hero-shot", { scale: 1.12 }, { scale: 1, duration: 2.4, ease: "power3.out" });
      gsap.timeline({ scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true }, defaults: { ease: "none" } })
        .fromTo(".hero-frame", { clipPath: "inset(0% 0% 0% 0% round 0px)" }, { clipPath: "inset(0% 5% 18% 5% round 28px)" }, 0)
        .to(".hero-frame", { yPercent: 16 }, 0)
        .to(".hero-words", { yPercent: -34, autoAlpha: 0, duration: 0.3 }, 0);
    },
    { scope: root },
  );
  return (
    <section ref={root} className="relative h-screen-s min-h-[34rem] overflow-hidden bg-slate">
      <div className="hero-frame absolute inset-0 overflow-hidden">
        <Image src={shot.image} alt={`${shot.name} of ${home.title}`} fill loading="eager" fetchPriority="high" sizes="100vw" className="hero-shot object-cover" style={{ objectPosition: shot.focus }} />
        <div aria-hidden="true" className="scrim-corner !h-full" />
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-deep/70 to-transparent" />
      </div>
      <div className="hero-words shell absolute inset-x-0 bottom-0 pb-[7svh]">
        <RevealText now className="font-semibold text-lamp">{`Floors ${home.from} to ${home.to}`}</RevealText>
        <RevealText as="h1" now delay={0.1} className="t-hero mt-2">{home.title}</RevealText>
        <RevealText now delay={0.25} className="lead mt-4 max-w-[40ch]">{home.lead}</RevealText>
        <Reveal now delay={0.5} className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
          <PageLink href={homeLink(undefined, showFloor(home))} className="cta">Walk through it in 3D</PageLink>
          <PriceButton home={home.key} className="link" />
        </Reveal>
      </div>
    </section>
  );
}
