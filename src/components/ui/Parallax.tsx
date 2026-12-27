"use client";
import Image from "next/image";
import { useRef } from "react";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";

type Props = { src: string; alt: string; sizes: string; className?: string; focus?: string; /** how far the picture moves inside its frame, in per cent */ depth?: number; /** the frame opens from below when it comes into view */ open?: boolean; /** stands on the first screen */ first?: boolean };

/** A picture behind a frame: it moves a little slower than the page, like a view through a window. */
export function Parallax({ src, alt, sizes, className = "", focus = "50% 50%", depth = 8, open = false, first = false }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (prefersReduced()) return;
      const el = frame.current;
      gsap.fromTo(view.current, { yPercent: -depth / 2 }, { yPercent: depth / 2, ease: "none", scrollTrigger: { trigger: el, start: first ? "top top" : "top bottom", end: "bottom top", scrub: true } });
      if (open) gsap.fromTo(el, { clipPath: "inset(18% 10% 18% 10% round 26px)" }, { clipPath: "inset(0% 0% 0% 0% round 26px)", ease: "none", scrollTrigger: { trigger: el, start: "top 96%", end: "top 38%", scrub: 0.6 } });
    },
    { scope: frame },
  );
  return (
    <div ref={frame} className={`relative overflow-hidden ${className}`}>
      <div ref={view} className="absolute inset-x-0" style={{ top: `${-depth / 2 - 1}%`, bottom: `${-depth / 2 - 1}%` }}>
        <Image src={src} alt={alt} fill sizes={sizes} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : "auto"} className="object-cover" style={{ objectPosition: focus }} />
      </div>
    </div>
  );
}
