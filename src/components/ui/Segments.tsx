"use client";
import { useRef, type ReactNode } from "react";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import type { View } from "@/lib/tour";

export type Segment<T extends string> = { id: T; name: string; short?: string; icon: ReactNode };

/** A row of choices in one soft capsule. The light field glides to the one that is on. */
export function Segments<T extends string>({ items, value, onPick, label, disabled = false }: { items: Segment<T>[]; value: T; onPick: (id: T) => void; label: string; disabled?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const go = (time: number) => {
        const on = root.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
        if (on) gsap.to(field.current, { x: on.offsetLeft, width: on.offsetWidth, autoAlpha: 1, duration: time, ease: "power3.inOut", overwrite: true });
      };
      go(prefersReduced() || !field.current?.style.width ? 0 : 0.6);
      const ro = new ResizeObserver(() => go(0));
      if (root.current) ro.observe(root.current);
      return () => ro.disconnect();
    },
    { dependencies: [value], scope: root },
  );
  // until the scripts run, the chosen button has the light field itself
  return (
    <div ref={root} role="group" aria-label={label} className="glass [&:has(>span:not([style]))>[aria-pressed=true]]:bg-stone relative flex w-max max-w-full items-center rounded-full p-1">
      <span ref={field} aria-hidden="true" className="invisible absolute inset-y-1 left-0 w-0 rounded-full bg-stone opacity-0" />
      {items.map((s) => (
        <button key={s.id} type="button" aria-pressed={s.id === value} disabled={disabled} onClick={() => onPick(s.id)} className={`relative flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[14px] font-semibold transition-colors sm:px-3.5 duration-500 disabled:cursor-progress md:px-4 ${s.id === value ? "text-ink" : "text-stone/85 hover:text-stone"}`}>
          {s.icon}
          {/* on a phone only the one that is on shows its name, the others keep their picture */}
          <span className={s.id !== value || s.short ? "max-sm:sr-only" : ""}>{s.name}</span>
          {s.short && s.id === value && <span className="sm:hidden" aria-hidden="true">{s.short}</span>}
        </button>
      ))}
    </div>
  );
}
const icon = (d: string) => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={d} /></svg>
);
export const ICONS = {
  walk: icon("M11.4 4.6a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM8.2 18.4l1.7-4.6-2-2.2.9-4.8 2.4-.2 1.6 2.6 2.4.9M8.8 6.9 6.2 8.3l-.6 2.6M11 12.2l1.7 2.3 1 3.9"),
  look: icon("M1.8 10S4.8 4.6 10 4.6 18.2 10 18.2 10 15.2 15.4 10 15.4 1.8 10 1.8 10ZM10 12.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Z"),
  above: icon("M10 2.6 17.6 7 10 11.4 2.4 7 10 2.6ZM2.4 10.4 10 14.8l7.6-4.4M2.4 13.7 10 18.1l7.6-4.4"),
  close: icon("m5 5 10 10M15 5 5 15"),
  back: icon("M16 10H4.5M9 5.2 4.2 10 9 14.8"),
  rooms: icon("M3 3.5h14v13H3zM3 10h6.2M9.2 3.5v3M9.2 16.5v-3.8M13 10h4"),
};
/** the three ways to see a home, the same on every page */
export const MODES: Segment<View>[] = [
  { id: "walk", name: "Walk", icon: ICONS.walk },
  { id: "look", name: "Look around", short: "Look", icon: ICONS.look },
  { id: "above", name: "From above", short: "Above", icon: ICONS.above },
];
