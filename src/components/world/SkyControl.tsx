"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Horizon, type Hour } from "@/components/ui/Horizon";
import { ICONS } from "@/components/ui/Segments";
import { WeatherIcon, type IconKind } from "@/components/ui/WeatherIcon";
import { director, ui } from "@/lib/director";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { WEATHERS, partOf, tour, tourPart, type LightMode } from "@/lib/tour";
import type { Kind } from "@/lib/weather";
import { lightAt } from "@/webgl/looks";

export type Part = Exclude<LightMode, "auto">;
const HOURS: (Hour & { id: Part })[] = [
  { id: "morning", name: "Morning", at: 0.13 },
  { id: "afternoon", name: "Afternoon", at: 0.4 },
  { id: "evening", name: "Evening", at: 0.665 },
  { id: "night", name: "Night", at: 0.905 },
];
const PEAK = 0.38;
const SET = 0.71;
const SHORT: Partial<Record<Kind, string>> = { storm: "Storm" };
const iconFor = (part: Part, kind: Kind): IconKind => (kind !== "clear" ? kind : ({ morning: "dawn", afternoon: "clear", evening: "dusk", night: "moon" } as const)[part]);

/** the real hour of the visitor as a place on the way of the sun */
const placeOfHour = (h: number) => {
  const { rise, set } = director.day;
  if (h >= rise && h <= set) return 0.05 + ((h - rise) / (set - rise)) * (SET - 0.05);
  return SET + (((h - set + 24) % 24) / (24 - (set - rise))) * (1 - SET);
};

/**
 * Time of day and weather in one small control. Closed it is a capsule that tells what you see now,
 * open it shows the way of the sun to pull along, and the weather as small moving pictures.
 * The choice is the same on every page. `live` = the homepage, where "auto" also means the real weather.
 */
export function SkyControl({ live = false, className = "", up = "right", shows, tight = false }: { live?: boolean; /** only the picture on a phone */ tight?: boolean; className?: string; up?: "right" | "left"; /** what the section shows while the visitor has not chosen himself */ shows?: Part }) {
  const { light, weather } = tour.use((s) => s);
  const report = ui.use((s) => s.report);
  const sunset = ui.use((s) => s.sunset);
  // the hour of the visitor is only known in the browser
  const ready = tour.use((s) => s.ready);
  const known = ui.use((s) => s.known);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const own = light !== "auto" || weather !== "auto" || sunset;
  const part: Part = sunset ? "evening" : light !== "auto" ? light : shows ? shows : ready || known ? (live ? livePart() : tourPart("auto")) : "evening";
  const kind: Kind = weather !== "auto" ? weather : live && !sunset ? report.kind : "clear";
  const pick = (next: Partial<{ light: LightMode; weather: Kind }>) => {
    // what was not touched stays as it is on screen
    tour.set({ light: next.light ?? (sunset ? "evening" : light), weather: next.weather ?? weather });
    ui.set({ sunset: false });
  };
  const reset = () => {
    tour.set({ light: "auto", weather: "auto" });
    ui.set({ sunset: false });
  };

  useGSAP(
    () => {
      if (!open || prefersReduced()) return;
      gsap.fromTo(panel.current, { autoAlpha: 0, y: 18, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.55, transformOrigin: up === "right" ? "100% 100%" : "0% 100%" });
      gsap.fromTo(".sky-item", { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.035, delay: 0.12, clearProps: "all" });
    },
    { dependencies: [open], scope: root },
  );
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Escape closes this first, and only then leaves the walk
      e.stopPropagation();
      setOpen(false);
      button.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key, true);
    };
  }, [open]);

  const hour = HOURS.find((h) => h.id === part)!;
  const sky = WEATHERS.find(([k]) => k === kind)?.[1] ?? "Lightning";
  return (
    <div ref={root} className={`relative text-stone ${className}`}>
      {open && (
        <div ref={panel} id={id} role="dialog" aria-label="Time of day and weather" className={`glass glass-deep absolute bottom-[calc(100%+12px)] z-30 w-[min(372px,calc(100vw-2.5rem))] rounded-[26px] px-5 pb-4 pt-4 ${up === "right" ? "right-0" : "left-0"}`}>
          <div className="sky-item flex min-h-9 items-center justify-between gap-3">
            <p className="font-display text-[22px] leading-none">{hour.name}, <span className="text-lamp">{sky.toLowerCase()}</span></p>
            <button type="button" onClick={reset} disabled={!own} className={`min-h-9 rounded-full px-3 text-[13px] transition-[opacity,background-color] duration-500 hover:bg-stone/10 ${own ? "text-mist" : "opacity-60"}`}>{own ? (live ? "Back to live" : "Your time") : live ? "Live now" : "Your time now"}</button>
          </div>
          <Horizon className="sky-item mt-1" label="Time of day" hours={HOURS} active={part} onPick={(h) => pick({ light: h as Part })} value={() => (light === "auto" && !sunset && !shows ? placeOfHour(live ? director.localHour() : new Date().getHours() + new Date().getMinutes() / 60) : hour.at)} peak={PEAK} set={SET} height={78} />
          <div role="group" aria-label="Weather" className="mt-2 grid grid-cols-6 gap-1 border-t border-stone/12 pt-3">
            {WEATHERS.map(([k, name]) => {
              const on = k === kind;
              return (
                <button key={k} type="button" aria-pressed={on} aria-label={SHORT[k] ? `${SHORT[k]}, ${name.toLowerCase()}` : name} onClick={() => pick({ weather: k })} className="sky-item group flex flex-col items-center gap-1.5 text-[12px]">
                  <span className={`chip ${on ? "chip-on" : ""}`}><WeatherIcon kind={k} size={22} live={on} /></span>
                  <span aria-hidden="true" className={`transition-colors duration-500 ${on ? "font-semibold text-lamp" : "text-mist group-hover:text-stone"}`}>{SHORT[k] ?? name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <button ref={button} type="button" aria-expanded={open} aria-controls={open ? id : undefined} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)} className="glass flex min-h-[52px] items-center gap-2.5 rounded-full pl-2 pr-4 text-[14px] font-semibold transition-colors duration-500 hover:bg-line/70">
        <span className="chip chip-on !size-9"><WeatherIcon kind={iconFor(part, kind)} size={19} live /></span>
        <span className={`whitespace-nowrap ${tight ? "max-sm:sr-only" : ""}`}>{hour.name}<span className="max-sm:sr-only">, {sky.toLowerCase()}</span></span>
        <span className="sr-only">. Change time of day and weather</span>
        <span aria-hidden="true" className={`grid size-4 place-items-center transition-transform duration-500 ease-soft ${open ? "rotate-180" : ""}`}>
          {open ? ICONS.close : <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m2 8 4-4 4 4" /></svg>}
        </span>
      </button>
    </div>
  );
}

/** part of the day in the picture of the homepage: named after its light, not after the clock */
const livePart = (): Part => partOf(lightAt(director.localHour(), director.day).looks);
