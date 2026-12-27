"use client";
import { useId, useRef } from "react";
import { CORE, HOME_LINE, TERRACE_LINE } from "@/data/plan";
import { ROOMS } from "@/data/rooms";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";

/** Small plan of the floor. The lit field glides to the room that is open. The lake lies on the same side as in the picture next to it. */
export function MiniPlan({ room, onPick, lakeUp = false, floor = 18 }: { room: string | null; onPick: (id: string) => void; lakeUp?: boolean; floor?: number }) {
  const side = lakeUp ? "upper" : "lower";
  const id = useId();
  const lit = useRef<SVGRectElement>(null);
  const deck = useRef<SVGPathElement>(null);
  const now = ROOMS.find((r) => r.id === room);
  useGSAP(
    () => {
      const d = prefersReduced() ? 0 : 0.7;
      const b = now?.box;
      gsap.to(deck.current, { fillOpacity: room === "terrace" ? 1 : 0, duration: d });
      if (b) gsap.to(lit.current, { attr: { x: b[0], y: -b[3], width: b[1] - b[0], height: b[3] - b[2] }, fillOpacity: 1, duration: d, ease: "power3.inOut" });
      else gsap.to(lit.current, { fillOpacity: 0, duration: d / 2 });
    },
    { dependencies: [room] },
  );
  return (
    <svg role="img" aria-label={now ? `Plan of floor ${floor}, ${now.name} is lit. The lake is on the ${side} side.` : `Plan of floor ${floor}. The lake is on the ${side} side.`} viewBox="-23.4 -15.2 46.8 30.4" fill="none" stroke="#8c9bb3" strokeWidth=".16" className="w-full">
      <clipPath id={id}><path d={HOME_LINE} /></clipPath>
      <g transform={lakeUp ? "scale(1 -1)" : undefined}>
      <path ref={deck} d={TERRACE_LINE} fill="#ffc27a" fillOpacity="0" className="cursor-pointer" onClick={() => onPick("terrace")} />
      <path d={HOME_LINE} stroke="#e8e5de" fill="#2a3340" />
      <g clipPath={`url(#${id})`}>
        <rect ref={lit} x="0" y="0" width="0" height="0" fill="#ffc27a" fillOpacity="0" stroke="none" />
        {ROOMS.map((r) => r.box && <rect key={r.id} x={r.box[0]} y={-r.box[3]} width={r.box[1] - r.box[0]} height={r.box[3] - r.box[2]} fill="#fff" fillOpacity="0" className="cursor-pointer transition-[fill-opacity] duration-300 hover:[fill-opacity:.12]" onClick={() => onPick(r.id)} />)}
        <rect x={CORE[0]} y={CORE[1]} width={CORE[2]} height={CORE[3]} />
      </g>
      </g>
    </svg>
  );
}
