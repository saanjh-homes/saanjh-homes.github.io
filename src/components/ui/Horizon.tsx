"use client";
import { useEffect, useMemo, useRef, type PointerEvent } from "react";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";

export type Hour = { id: string; name: string; /** place on the line, 0 to 1 */ at: number };
type Props = {
  hours: Hour[];
  active: string;
  onPick: (id: string) => void;
  /** where the sun stands now, 0 to 1. Read on every frame, the sun glides there */
  value: () => number;
  /** the sun is pulled along its way */
  onDrag?: (x: number) => void;
  /** highest point and sunset, 0 to 1 */
  peak: number;
  set: number;
  height?: number;
  label: string;
  className?: string;
};

/** height of the sun over the horizon at a place of the line, 1 to -1 */
const hill = (x: number, peak: number, set: number) => {
  const rise = Math.max(0.02, peak - (set - peak) * 1.02);
  if (x > set) return -Math.sin((Math.PI / 2) * Math.min(1, (x - set) / (1 - set))) * 0.92;
  if (x < rise) return -Math.sin((Math.PI / 2) * ((rise - x) / Math.max(0.05, rise))) * 0.3;
  return Math.cos((Math.PI / 2) * ((x - peak) / (x < peak ? rise - peak : set - peak)));
};

/** The way of the sun over one day, to look at and to pull. Above the line it is day, below it the sun turns into the moon. */
export function Horizon({ hours, active, onPick, value, onDrag, peak, set, height = 74, label, className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const orb = useRef<HTMLDivElement>(null);
  const moon = useRef<HTMLSpanElement>(null);
  const read = useRef(value);
  const pulling = useRef(false);
  const top = 12;
  const base = Math.round(top + (height - top * 2) * 0.54);
  const y = useMemo(() => (x: number) => base - hill(x, peak, set) * (x > set ? height - base - top + 2 : base - top), [base, height, peak, set]);
  const { day, night } = useMemo(() => {
    const line = (a: number, b: number) => Array.from({ length: 49 }, (_, i) => a + ((b - a) * i) / 48).map((x, i) => `${i ? "L" : "M"}${(x * 100).toFixed(2)} ${y(x).toFixed(2)}`).join("");
    return { day: line(0, set), night: line(set, 1) };
  }, [y, set]);

  useGSAP(
    () => {
      let x = -1;
      let w = 0;
      let seen = false;
      const still = prefersReduced();
      // the width comes from the browser when it changes. Asking for it on every frame makes the whole page measure itself, also in the middle of a flight
      const size = new ResizeObserver(([e]) => (w = e.contentRect.width));
      const eye = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { rootMargin: "20% 0px" });
      if (box.current) {
        size.observe(box.current);
        eye.observe(box.current);
      }
      const move = (_t: number, ms: number) => {
        const el = orb.current;
        if (!el || !w || !seen) return;
        const to = Math.min(1, Math.max(0, read.current()));
        x = x < 0 || still ? to : x + (to - x) * (1 - Math.exp((-ms / 1000) * (pulling.current ? 14 : 4.2)));
        el.style.transform = `translate3d(${(x * w).toFixed(1)}px, ${y(x).toFixed(1)}px, 0)`;
        const dark = Math.min(1, Math.max(0, (y(x) - base + 3) / 9));
        if (moon.current) moon.current.style.opacity = dark.toFixed(2);
      };
      gsap.ticker.add(move);
      return () => {
        gsap.ticker.remove(move);
        size.disconnect();
        eye.disconnect();
      };
    },
    { dependencies: [y, base], revertOnUpdate: true },
  );
  useEffect(() => {
    read.current = value;
  });

  const pull = (e: PointerEvent<HTMLDivElement>) => {
    const r = box.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    if (onDrag) return onDrag(x);
    const near = hours.reduce((a, b) => (Math.abs(b.at - x) < Math.abs(a.at - x) ? b : a));
    if (near.id !== active) onPick(near.id);
  };
  return (
    <div role="group" aria-label={label} className={`select-none ${className}`}>
      <div
        ref={box}
        className="relative cursor-grab touch-none active:cursor-grabbing"
        style={{ height }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pulling.current = true;
          pull(e);
        }}
        onPointerMove={(e) => pulling.current && pull(e)}
        onPointerUp={() => (pulling.current = false)}
        onPointerCancel={() => (pulling.current = false)}
      >
        <svg aria-hidden="true" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" fill="none" stroke="currentColor" className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id="hz-day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffc27a" stopOpacity=".26" /><stop offset="1" stopColor="#ffc27a" stopOpacity="0" /></linearGradient>
          </defs>
          <path d={`${day}L${(set * 100).toFixed(2)} ${base}L0 ${base}Z`} fill="url(#hz-day)" stroke="none" />
          <path d={`M0 ${base}H100`} strokeOpacity=".32" vectorEffect="non-scaling-stroke" />
          <path d={day} stroke="#ffc27a" strokeOpacity=".95" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
          <path d={night} strokeOpacity=".5" strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />
        </svg>
        {hours.map((h) => (
          <span key={h.id} aria-hidden="true" className={`absolute size-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-current transition-opacity duration-500 ${h.id === active ? "opacity-0" : "opacity-70"}`} style={{ left: `${h.at * 100}%`, top: y(h.at) }} />
        ))}
        <div ref={orb} aria-hidden="true" className="absolute left-0 top-0">
          <span className="orb" />
          <span ref={moon} className="orb orb-moon" />
        </div>
      </div>
      <div className="relative h-9">
        {hours.map((h) => (
          <button key={h.id} type="button" aria-pressed={h.id === active} onClick={() => onPick(h.id)} className={`absolute top-0 flex h-9 -translate-x-1/2 items-center whitespace-nowrap px-1.5 text-[13px] transition-[color,opacity] duration-500 ${h.id === active ? "font-semibold opacity-100" : "opacity-70 hover:opacity-100"}`} style={{ left: `${h.at * 100}%` }}>
            {h.name}
          </button>
        ))}
      </div>
    </div>
  );
}
