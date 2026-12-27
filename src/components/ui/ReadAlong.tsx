"use client";
import { useRef } from "react";
import { SplitText, gsap, prefersReduced, useGSAP } from "@/lib/gsap";

/** A longer sentence that lights up word by word while the page passes, like windows in the evening. */
export function ReadAlong({ children, className = "" }: { children: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useGSAP(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return;
    const split = SplitText.create(el, {
      type: "words", aria: "none", autoSplit: true,
      onSplit: (s) => gsap.fromTo(s.words, { opacity: 0.42 }, { opacity: 1, ease: "none", stagger: 0.1, scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 48%", scrub: 0.5 } }),
    });
    return () => split.revert();
  });
  return <p ref={ref} className={`font-display t-xl !leading-[1.22] ${className}`}>{children}</p>;
}
