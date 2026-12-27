"use client";
import { Fragment, useRef, type CSSProperties, type ReactNode } from "react";
import { SplitText, gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { whenSeen } from "@/lib/whenSeen";

type Tag = "h1" | "h2" | "h3" | "p";

/**
 * Words of the first screen, and words that change while they are on the screen: one after the other, from below, out of a soft blur.
 * Plain CSS, so they already move while the scripts of the page are still on their way.
 */
function Rising({ text, delay, quick = false }: { text: string; delay: number; quick?: boolean }) {
  const words = text.split(/\s+/).filter(Boolean);
  // a long text takes no longer than a headline
  const step = Math.min(quick ? 0.03 : 0.07, (quick ? 0.45 : 0.85) / words.length);
  return words.map((w, i) => (
    <Fragment key={i}>
      <span className={quick ? "rise rise-quick" : "rise"} style={{ animationDelay: `${(delay + i * step).toFixed(3)}s` } as CSSProperties}>{w}</span>
      {i < words.length - 1 && " "}
    </Fragment>
  ));
}

/** Text further down: GSAP takes it apart only when it comes into view, brings the words in and leaves plain text behind. */
function ScrollText({ as: As = "p", children, className, delay = 0 }: { as?: Tag; children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  useGSAP((_, safe) => {
    const el = ref.current;
    if (!el || !safe) return;
    if (prefersReduced()) return void gsap.set(el, { autoAlpha: 1 });
    let split: SplitText | null = null;
    const play = safe(() => {
      split = SplitText.create(el, { type: "words", aria: "none" });
      gsap.set(el, { autoAlpha: 1 });
      gsap.fromTo(
        split.words,
        { yPercent: 80, autoAlpha: 0, filter: "blur(10px)" },
        { yPercent: 0, autoAlpha: 1, filter: "blur(0px)", duration: 1.05, delay, ease: "power3.out", stagger: { amount: Math.min(0.85, split.words.length * 0.07) }, onComplete: () => split?.revert() },
      );
    });
    const off = whenSeen(el, play as () => void);
    return () => {
      off();
      split?.revert();
    };
  });
  return <As ref={ref} data-reveal className={className}>{children}</As>;
}

/** Every new text of the site comes in with this. `now` is for the first screen. */
export function RevealText({ as: As = "p", children, className, delay = 0, now = false }: { as?: Tag; children: ReactNode; className?: string; delay?: number; now?: boolean }) {
  if (now && typeof children === "string") return <As className={className}><Rising text={children} delay={delay} /></As>;
  return <ScrollText as={As} className={className} delay={delay}>{children}</ScrollText>;
}

/** Text that changes while it is on screen, for example the name of a room: the new words come in the same way, only quicker. */
export function Words({ as: As = "p", text, className, delay = 0 }: { as?: Tag; text: string; className?: string; delay?: number }) {
  return <As key={text} className={className}><Rising text={text} delay={delay} quick /></As>;
}

/** Buttons, lists and small groups: a short rise. */
export function Reveal({ children, className = "", delay = 0, now = false }: { children: ReactNode; className?: string; delay?: number; now?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP((_, safe) => {
    const el = ref.current;
    if (now || !el || !safe) return;
    if (prefersReduced()) return void gsap.set(el, { autoAlpha: 1 });
    return whenSeen(el, safe(() => gsap.fromTo(el, { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, delay })) as () => void);
  });
  if (now) return <div className={`rise-group ${className}`} style={{ animationDelay: `${delay}s` }}>{children}</div>;
  return <div ref={ref} data-reveal className={className}>{children}</div>;
}
