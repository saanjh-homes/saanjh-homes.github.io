"use client";
import { useRef, type ReactNode } from "react";
import { SplitText, gsap, prefersReduced, useGSAP } from "@/lib/gsap";

/** How words arrive everywhere on this site: one after the other, from below, out of a soft blur. */
export function wordsIn(el: HTMLElement, o: { delay?: number; scroll?: boolean; quick?: boolean } = {}) {
  const split = SplitText.create(el, {
    type: "words",
    wordsClass: "word",
    autoSplit: true,
    onSplit(self) {
      gsap.set(el, { autoAlpha: 1 });
      const n = self.words.length;
      return gsap.fromTo(
        self.words,
        { yPercent: o.quick ? 55 : 80, autoAlpha: 0, filter: "blur(10px)" },
        {
          yPercent: 0,
          autoAlpha: 1,
          filter: "blur(0px)",
          duration: o.quick ? 0.75 : 1.05,
          delay: o.delay ?? 0,
          ease: "power3.out",
          // a long text takes no longer than a headline
          stagger: { amount: Math.min(o.quick ? 0.45 : 0.85, n * (o.quick ? 0.03 : 0.07)) },
          clearProps: "filter,transform,willChange",
          ...(o.scroll ? { scrollTrigger: { trigger: el, start: "top 86%", once: true } } : {}),
        },
      );
    },
  });
  return split;
}

export function RevealText({ as: Tag = "p", children, className, delay = 0, now = false }: { as?: "h1" | "h2" | "h3" | "p"; children: ReactNode; className?: string; delay?: number; now?: boolean }) {
  const ref = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  useGSAP(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReduced()) return void gsap.set(el, { autoAlpha: 1 });
    const split = wordsIn(el, { delay, scroll: !now });
    return () => split.revert();
  });
  return (
    <Tag ref={ref} data-reveal className={className}>
      {children}
    </Tag>
  );
}

/** Text that changes while it is on screen, for example the name of a room: the new words come in the same way, only quicker. */
export function Words({ as: Tag = "p", text, className, delay = 0 }: { as?: "h1" | "h2" | "h3" | "p"; text: string; className?: string; delay?: number }) {
  const ref = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReduced()) return;
      const split = wordsIn(el, { delay, quick: true });
      return () => split.revert();
    },
    { dependencies: [text], revertOnUpdate: true },
  );
  return (
    <Tag ref={ref} key={text} className={className}>
      {text}
    </Tag>
  );
}

/** Buttons, lists and small groups: a short rise. */
export function Reveal({ children, className, delay = 0, now = false }: { children: ReactNode; className?: string; delay?: number; now?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (prefersReduced()) return void gsap.set(ref.current, { autoAlpha: 1 });
    gsap.fromTo(ref.current, { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, delay, ...(now ? {} : { scrollTrigger: { trigger: ref.current, start: "top 90%", once: true } }) });
  });
  return (
    <div ref={ref} data-reveal className={className}>
      {children}
    </div>
  );
}
