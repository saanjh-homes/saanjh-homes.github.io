"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { PageLink } from "@/components/layout/Curtain";
import { Words } from "@/components/ui/Reveal";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { homeLink } from "@/lib/tour";
import { useProgress } from "@/lib/useProgress";

type Shot = { id: string; room: string; name: string; text: string; image: string; focus: string };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** A dark corridor with the rooms of a home on both sides. The scroll walks through it: each picture turns to the visitor, then passes by. */
export function Corridor({ shots, title, floor }: { shots: Shot[]; title: string; floor: number }) {
  const root = useRef<HTMLElement>(null);
  const progress = useProgress(root);
  const [at, setAt] = useState(0);
  const last = shots.length - 1;
  useGSAP(
    () => {
      const frames = gsap.utils.toArray<HTMLElement>(".corridor-shot");
      const calm = prefersReduced();
      let p = -1;
      const draw = () => {
        const to = clamp(progress() * (last + 0.5), 0, last + 0.12);
        if (Math.abs(to - p) < 1e-4) return;
        // the walk follows the scroll softly, also with a finger
        p = p < 0 || calm ? to : p + (to - p) * (1 - Math.exp(-gsap.ticker.deltaRatio(60) * 0.13));
        const w = window.innerWidth;
        // on an upright screen there is no room beside the middle
        const aside = w > window.innerHeight * 1.1 ? 0.07 : 0;
        frames.forEach((el, i) => {
          const d = i - p;
          const side = i % 2 ? -1 : 1;
          const gone = d < 0;
          const ahead = Math.max(0, d);
          // the picture in front hangs a little beside the middle, those further away on their wall
          const x = side * w * (gone ? aside + 2.2 * d * d + 0.4 * -d : aside + 0.46 * Math.min(1, ahead) + 0.1 * ahead);
          const show = gone ? clamp((d + 0.62) * 3.4, 0, 1) : clamp(1.18 - ahead * 0.3, 0, 1);
          el.style.visibility = show > 0.01 ? "visible" : "hidden";
          el.style.opacity = show.toFixed(3);
          el.style.zIndex = String(50 - Math.round(ahead * 5));
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${(gone ? d * -14 : -ahead * 12).toFixed(1)}px, ${(calm && Math.abs(d) < 0.5 ? 0 : -d * (gone ? 620 : 1050)).toFixed(1)}px) rotateY(${(-side * 34 * clamp(ahead * 1.3, 0, 1)).toFixed(2)}deg)`;
        });
        setAt(clamp(Math.round(p), 0, last));
      };
      draw();
      gsap.ticker.add(draw);
      return () => gsap.ticker.remove(draw);
    },
    { scope: root },
  );
  const now = shots[at];
  return (
    <section ref={root} data-stops={shots.map((_, i) => (i / (last + 0.5)).toFixed(4)).join(" ")} aria-label={title} className="relative bg-deep" style={{ height: `${shots.length * 85 + 60}svh` }}>
      <div className="sticky top-0 h-screen-s overflow-hidden [perspective:1150px]">
        {/* the light at the end of the corridor */}
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(38%_44%_at_50%_44%,rgb(255_194_122/0.16),transparent)]" />
        <div className="absolute inset-0 [transform-style:preserve-3d]">
          {shots.map((s, i) => (
            <div key={s.id} className="corridor-shot absolute left-1/2 top-[42%] -ml-[42vw] -mt-[min(52vw,29svh)] aspect-[4/5] max-h-[58svh] w-[84vw] overflow-hidden rounded-[18px] shadow-[0_60px_120px_-40px_rgb(0_0_0/0.8)] wide:-ml-[min(28vw,49svh)] wide:-mt-[min(17.5vw,30.6svh)] wide:aspect-[16/10] wide:max-h-none wide:w-[min(56vw,98svh)]" style={{ visibility: i ? "hidden" : "visible" }}>
              <Image src={s.image} alt={`${s.name}. ${s.text}`} fill sizes="(max-aspect-ratio: 11/10) 150vw, 56vw" className="object-cover" style={{ objectPosition: s.focus }} />
            </div>
          ))}
        </div>
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 z-[60] h-[46svh] bg-gradient-to-t from-deep via-deep/70 to-transparent" />
        <div className="shell absolute inset-x-0 bottom-0 z-[61] flex flex-col gap-4 pb-[6svh] wide:flex-row wide:items-end wide:justify-between">
          <div aria-live="polite">
            <Words as="h2" text={now.name} className="t-xl" />
            <Words text={now.text} className="lead mt-2.5 min-h-[2lh] max-w-[44ch]" delay={0.1} />
          </div>
          <div className="flex shrink-0 items-center gap-6">
            <PageLink href={homeLink(now.room, floor)} className="link">Stand in this room</PageLink>
            <p className="text-[15px] text-mist"><span className="text-stone">{at + 1}</span> of {shots.length}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
