"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { PageLink } from "@/components/layout/Curtain";
import { Tower } from "@/components/tower/Tower";
import { RevealText } from "@/components/ui/Reveal";
import type { LegalPage } from "@/data/legal";
import { SITE } from "@/data/site";
import { gsap, useGSAP } from "@/lib/gsap";
import { glideToPart } from "@/lib/scroll";
import type { Pose } from "@/webgl/tower/TowerModel";

/** A legal page that is easy to read. Beside the text stands the tower: each chapter that was read lights some of its floors. */
export function LegalView({ page, other }: { page: LegalPage; other: { href: string; label: string } }) {
  const root = useRef<HTMLDivElement>(null);
  const read = useRef(0);
  const lit = useRef(1);
  const [on, setOn] = useState(0);
  useGSAP(
    () => {
      const parts = gsap.utils.toArray<HTMLElement>(".chapter", root.current);
      const tick = () => {
        const line = window.innerHeight * 0.45;
        const first = parts[0].getBoundingClientRect().top;
        const last = parts[parts.length - 1].getBoundingClientRect().bottom;
        read.current = Math.min(1, Math.max(0, (line - first) / Math.max(1, last - first)));
        setOn(Math.max(0, parts.findLastIndex((p) => p.getBoundingClientRect().top < line)));
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
    { scope: root },
  );
  const follow = (): Pose => {
    lit.current += (1 + read.current * 40 - lit.current) * 0.08;
    return { floors: [1, 40], span: 172, look: 72, tilt: 5, night: 0.8, light: [1, 0.015], litTo: lit.current };
  };
  return (
    <div ref={root} className="shell grid gap-x-16 bg-slate pb-24 pt-32 md:pb-32 md:pt-40 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className="max-w-[62ch]">
        <RevealText as="h1" now className="t-hero">{page.title}</RevealText>
        <RevealText now delay={0.15} className="lead mt-4">{page.lead}</RevealText>
        <p className="mt-4 text-[15px] text-mist">Version of {SITE.legalDate}</p>
        <div className="mt-14 flex flex-col gap-12 md:mt-20 md:gap-16">
          {page.chapters.map((c) => (
            <section key={c.id} id={c.id} className="chapter scroll-mt-28">
              <RevealText as="h2" className="t-lg">{c.title}</RevealText>
              {c.text.map((t) => <p key={t} className="mt-4 leading-relaxed text-stone/90">{t}</p>)}
              {c.list && (
                <ul className="mt-4 flex flex-col gap-2.5 text-stone/90">
                  {c.list.map((t) => <li key={t} className="relative pl-6 before:absolute before:left-0 before:top-[0.72em] before:h-px before:w-3 before:bg-lamp">{t}</li>)}
                </ul>
              )}
            </section>
          ))}
        </div>
        <PageLink href={other.href} className="link mt-16 inline-flex">{other.label}</PageLink>
      </div>
      <aside className="hidden lg:block">
        <div className="sticky top-24 flex h-[calc(100svh-8rem)] items-stretch gap-6">
          <nav aria-label="Chapters" className="flex flex-col justify-center gap-0.5">
            {page.chapters.map((c, i) => (
              <button key={c.id} type="button" aria-current={i === on || undefined} onClick={() => glideToPart(c.id)} className={`min-h-9 text-left text-[15px] transition-colors duration-500 ${i === on ? "text-lamp" : "text-mist hover:text-stone"}`}>{c.title}</button>
            ))}
          </nav>
          <Tower turn idle={2} className="relative -mr-[4vw] min-w-0 grow [mask-image:linear-gradient(90deg,transparent,#000_24%,#000_76%,transparent)]" label="The tower at night. Its floors light up while you read." pose={{ floors: [1, 40], span: 172, look: 72, night: 0.8 }} follow={follow}>
            <Image src="/img/tower/night" alt="" fill sizes="24vw" className="object-cover object-[51.6%_50%]" />
          </Tower>
        </div>
      </aside>
    </div>
  );
}
