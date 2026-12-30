"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { groupOf } from "@/data/floors";
import { HOMES, roomIn, showFloor } from "@/data/homes";
import { ScrollTrigger, useGSAP } from "@/lib/gsap";
import { glideTo } from "@/lib/scroll";
import { homeLink } from "@/lib/tour";
import { useProgress } from "@/lib/useProgress";
import type { Pose } from "@/webgl/tower/TowerModel";
import { PriceButton } from "@/components/contact/PriceButton";
import { PageLink } from "@/components/layout/Curtain";
import { Tower } from "@/components/tower/Tower";
import { RevealText, Words } from "@/components/ui/Reveal";
import { Swatches } from "@/components/ui/Swatches";

/** the scroll goes down, so the visit begins at the top of the tower */
const WAY = [...HOMES].reverse();
const PARTS = WAY.length;

/** The tower from top to bottom. Every stop pulls five floors out of the building and shows what is inside them. */
export function HomesTower() {
  const root = useRef<HTMLElement>(null);
  const progress = useProgress(root);
  /** 0 = the whole tower, 1 to 8 = a home */
  const [at, setAt] = useState(0);
  const home = at ? WAY[at - 1] : null;
  useGSAP(
    () => {
      ScrollTrigger.create({ trigger: root.current, start: "top top", end: "bottom bottom", onUpdate: (t) => setAt(Math.round(t.progress * PARTS)) });
    },
    { scope: root },
  );
  const go = (i: number) => {
    const el = root.current;
    if (el) glideTo(el.getBoundingClientRect().top + window.scrollY + (i / PARTS) * (el.offsetHeight - window.innerHeight), 1.6);
  };
  const follow = (): Pose => {
    const wide = window.innerWidth > window.innerHeight * 1.1;
    const p = progress() * PARTS;
    // the view turns a little with every bit of scroll, so the page never stands still
    const turn = -30 + p * 17;
    if (!home) return { floors: [1, 40], span: wide ? 190 : 285, look: wide ? 76 : 75, turn, tilt: 7, side: wide ? [0.3, -0.03] : [0, 0.24], light: [0.85, 0] };
    return { floors: [home.from, home.to], span: wide ? 60 : 70, open: 0.75, turn, tilt: 7, cut: 15, light: [1, 0.08], side: wide ? [0.1, 0.02] : [0, 0.46] };
  };
  const shot = home && roomIn(home, home.show[0]);
  return (
    <section ref={root} data-stops={Array.from({ length: PARTS + 1 }, (_, i) => i / PARTS).join(" ")} aria-label="The eight homes in the tower" className="relative" style={{ height: `${PARTS * 90 + 100}svh` }}>
      <div data-clear className="sticky top-0 h-screen-s overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(60%_70%_at_62%_44%,#3d4a5c,transparent)]" />
        <Tower className="absolute inset-0" label={home ? `${home.title}, floors ${home.from} to ${home.to}, pulled out of the tower` : "The tower with its forty floors"} pose={{ floors: [1, 40], span: 176, look: 72 }} follow={follow} idle={0} still={{ name: "homes", wide: 0.3 }} turn onFloor={(f) => go(PARTS - groupOf(f))}>
          <Image src="/img/tower/sunset" alt="" fill sizes="100vw" className="object-cover" />
        </Tower>

        {/* the first screen */}
        <div aria-hidden={at > 0} className={`shell pointer-events-none absolute inset-0 flex flex-col justify-end pb-[9svh] transition-[opacity,visibility] duration-700 wide:justify-center wide:pb-0 ${at ? "invisible opacity-0" : ""}`}>
          <RevealText as="h1" now className="t-hero max-w-[13ch]">Eight homes, stacked into one tower</RevealText>
          <RevealText now delay={0.2} className="lead mt-5 max-w-[38ch]">Every five floors have their own interior. Scroll down to ride from the roof to the garden, or choose a floor in the picture.</RevealText>
        </div>

        {/* what is inside */}
        {home && shot && (
          <>
            <div aria-live="polite" className="shell pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col pb-6 narrow:bg-gradient-to-t narrow:from-slate narrow:via-slate/95 narrow:to-transparent narrow:pt-16 wide:inset-y-0 wide:bg-gradient-to-r wide:from-slate wide:via-slate/75 wide:to-transparent wide:max-w-[29rem] wide:justify-center wide:pb-0">
              <p className="swap text-[15px] font-semibold text-lamp" key={`${home.key}n`}>Floors {home.from} to {home.to}</p>
              <Words as="h2" text={home.title} className="t-xl mt-1.5" />
              <Words text={home.lead} className="mt-3 max-w-[36ch] text-stone/90" delay={0.1} />
              <Swatches key={home.key} items={home.materials} className="swap mt-5 max-w-[22rem] narrow:hidden" />
              <div className="pointer-events-auto mt-5 flex flex-wrap items-center gap-x-6 gap-y-1 wide:mt-7">
                <PageLink href={`/homes/${home.key}`} className="cta">See this home</PageLink>
                <PriceButton home={home.key} className="link text-[15px]" />
              </div>
            </div>
            <PageLink key={home.key} href={homeLink(shot.room, showFloor(home))} className="window-in group absolute z-10 overflow-hidden rounded-[20px] shadow-[0_40px_80px_-30px_rgb(10_14_20/0.9)] narrow:left-5 narrow:right-5 narrow:top-[37svh] narrow:h-[27svh] wide:bottom-[9svh] wide:right-[max(1.25rem,10vw)] wide:h-[33svh] wide:w-[min(30vw,54svh)]">
              <Image src={shot.image} alt={`${shot.name} of ${home.title}`} fill sizes="(max-width: 768px) 92vw, 30vw" className="object-cover transition-transform duration-[1600ms] ease-soft group-hover:scale-105" style={{ objectPosition: shot.focus }} />
              <span className="glass absolute bottom-3 left-3 rounded-full px-3.5 py-1.5 text-[13px] font-semibold">Step into the {shot.name.toLowerCase()}</span>
            </PageLink>
          </>
        )}

        <nav aria-label="Homes" className="absolute right-[max(1.25rem,2.4vw)] top-1/2 z-20 hidden -translate-y-1/2 flex-col wide:flex">
          {WAY.map((h, i) => (
            <button key={h.key} type="button" aria-current={at === i + 1 || undefined} onClick={() => go(i + 1)} className="group flex h-9 items-center justify-end gap-3 text-[13px]">
              <span className={`transition-opacity duration-500 ${at === i + 1 ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}>{h.name}</span>
              <span aria-hidden="true" className={`h-px transition-all duration-500 ${at === i + 1 ? "w-8 bg-lamp" : "w-4 bg-stone/45"}`} />
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
