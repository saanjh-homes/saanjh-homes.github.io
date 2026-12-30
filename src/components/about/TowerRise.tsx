"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { Tower } from "@/components/tower/Tower";
import { RevealText, Words } from "@/components/ui/Reveal";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { useProgress } from "@/lib/useProgress";
import type { Pose } from "@/webgl/tower/TowerModel";

/** what is said while the tower grows, and from which part of the way on */
const STEPS = [
  { from: 0.14, title: "One home on each floor", text: "Nobody lives beside you. The lift opens straight into your own home, and the terrace goes all the way round it." },
  { from: 0.36, title: "No two edges are the same", text: "The outline of the terraces changes with every floor. That is why the tower seems to move when you walk around it." },
  { from: 0.56, title: "Eight characters", text: "Garden, timber, wave, pool, stone, horizon, sky and crown. Every five floors have their own terraces and their own interior." },
  { from: 0.78, title: "Then the lights come on", text: "Saanjh is the Hindi word for dusk. It is the hour this tower is made for." },
];
const between = (a: number, b: number, v: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));

/** The tower builds itself, floor by floor, while the visitor scrolls. At the top the evening turns into night. */
export function TowerRise() {
  const root = useRef<HTMLElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const progress = useProgress(root);
  const [step, setStep] = useState(-1);
  const built = () => between(0.05, 0.72, progress()) * 41;
  useGSAP(
    () => {
      const tick = () => {
        const p = progress();
        setStep(STEPS.findLastIndex((s) => p >= s.from));
        const n = String(Math.min(40, Math.round(built())));
        if (count.current && count.current.textContent !== n) count.current.textContent = n;
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
    { scope: root },
  );
  const follow = (): Pose => {
    const p = progress();
    const wide = window.innerWidth > window.innerHeight * 1.1;
    const n = prefersReduced() ? 41 : built();
    // the camera rises with the building and steps back at the end
    const near = wide ? 84 : 120;
    const out = between(0.5, 0.86, p);
    const span = near + (wide ? 104 : 116) * out * out * (3 - 2 * out);
    return { floors: [1, 40], built: n, span, look: Math.min(wide ? 76 : 70, 20 + n * 2.6) * (1 - out) + (wide ? 76 : 68) * out, turn: -46 + p * 88, tilt: 10 - 4 * out, side: wide ? [0.28, -0.03 * out] : [0, 0.24], light: [0.35 + 1 * between(0.72, 0.94, p), 0], night: between(0.74, 0.94, p) };
  };
  const now = STEPS[step];
  return (
    <section ref={root} data-stops={[0, ...STEPS.map((s) => s.from + 0.07)].join(" ")} aria-label="How the tower is made" className="relative" style={{ height: "520svh" }}>
      <div data-clear className="sticky top-0 h-screen-s overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(60%_70%_at_64%_46%,#3d4a5c,transparent)]" />
        <Tower className="absolute inset-0" label="The tower grows from the garden to the roof" pose={{ floors: [1, 40], built: 0, span: 84, look: 20 }} follow={follow} idle={0} still={{ name: "about", wide: 0.28 }}>
          <Image src="/img/tower/sunset" alt="" fill sizes="100vw" className="object-cover" />
        </Tower>
        {/* the tower grows up behind the menu: its words stay readable */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-slate via-slate/75 to-transparent" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[52svh] bg-gradient-to-t from-slate via-slate/80 to-transparent wide:hidden" />
        <div aria-hidden={step >= 0} className={`shell absolute inset-0 flex flex-col justify-end pb-[10svh] transition-[opacity,visibility] duration-700 wide:justify-center wide:pb-0 ${step >= 0 ? "invisible opacity-0" : ""}`}>
          <RevealText as="h1" now className="t-hero max-w-[13ch]">One tower, one lake, forty homes</RevealText>
          <RevealText now delay={0.2} className="lead mt-5 max-w-[36ch]">Saanjh stands in its own garden above Lake Geneva. Scroll, and it rises floor by floor.</RevealText>
        </div>
        {now && (
          <div aria-live="polite" className="shell absolute inset-0 flex flex-col justify-end pb-[10svh] wide:justify-center wide:pb-0">
            <Words as="h2" text={now.title} className="t-xl max-w-[14ch]" />
            <Words text={now.text} className="lead mt-4 min-h-[4lh] max-w-[36ch] wide:min-h-0" delay={0.1} />
          </div>
        )}
        <p aria-hidden="true" className={`absolute bottom-[3.6svh] right-[max(1.25rem,5vw)] text-right transition-opacity duration-700 narrow:left-[max(1.25rem,5vw)] narrow:flex narrow:items-baseline narrow:gap-2 wide:bottom-[8svh] ${step >= 0 ? "" : "opacity-0"}`}>
          <span ref={count} className="block font-display text-[2.6rem] leading-none text-lamp narrow:text-[1.7rem]">0</span>
          <span className="text-[14px] text-mist">of 40 floors</span>
        </p>
      </div>
    </section>
  );
}
