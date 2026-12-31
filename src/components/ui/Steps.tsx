"use client";
import { useEffect, useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

export type Step = { id: string; name: string; /** name on small screens */ short?: string };

/** The few parts of one section, side by side. The line over each name fills while the scroll goes through it, a click goes there. */
export function Steps({ items, now, progress, onPick, label, className = "" }: { items: Step[]; now: string; /** how far, counted in parts: 1.5 = half way through the second */ progress: () => number; onPick: (i: number) => void; label: string; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const read = useRef(progress);
  useEffect(() => {
    read.current = progress;
  });
  useGSAP(
    () => {
      const lines = gsap.utils.toArray<HTMLElement>(".step-line", root.current);
      let last = -1;
      const move = () => {
        const p = read.current();
        if (Math.abs(p - last) < 1e-4) return;
        last = p;
        lines.forEach((l, i) => (l.style.transform = `scaleX(${Math.min(1, Math.max(0, p - i)).toFixed(4)})`));
      };
      gsap.ticker.add(move);
      return () => gsap.ticker.remove(move);
    },
    { scope: root },
  );
  return (
    <div ref={root} role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(min-content, 1fr))` }} className={`grid gap-2.5 md:gap-5 ${className}`}>
      {items.map((s, i) => (
        <button key={s.id} type="button" aria-pressed={s.id === now} onClick={() => onPick(i)} className={`group min-h-12 text-left text-[14px] font-semibold transition-colors duration-500 md:text-[15px] ${s.id === now ? "text-stone" : "text-stone/75 hover:text-stone"}`}>
          <span aria-hidden="true" className="relative block h-0.5 overflow-hidden rounded-full bg-stone/30 transition-colors duration-500 group-hover:bg-stone/55">
            <span className="step-line absolute inset-0 origin-left rounded-full bg-lamp" style={{ transform: "scaleX(0)" }} />
          </span>
          {s.short && <span className="mt-2.5 block sm:hidden" aria-hidden="true">{s.short}</span>}
          <span className={`mt-2.5 block ${s.short ? "max-sm:sr-only" : ""}`}>{s.name}</span>
        </button>
      ))}
    </div>
  );
}
