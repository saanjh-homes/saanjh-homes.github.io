"use client";
import { useRef, type ReactNode } from "react";
import { director, ui, type Mode } from "@/lib/director";
import { ScrollTrigger, useGSAP } from "@/lib/gsap";

type Props = { id: string; mode: Mode; label: string; pin?: number; /** where the page arrows stop, parts of the held scroll */ stops?: string; className?: string; children: ReactNode; onProgress?: (p: number) => void };

/**
 * A section that stands in front of the living scene. While it fills most of the screen it tells the scene what to show.
 * With `pin` it stays in place for that many screen heights, and the scroll drives the scene.
 */
export function SceneSection({ id, mode, label, pin = 0, stops, className = "", children, onProgress }: Props) {
  const ref = useRef<HTMLElement>(null);
  const tone = ui.use((s) => s.tone);
  useGSAP(() => {
    const el = ref.current;
    if (!el) return;
    if (pin)
      ScrollTrigger.create({
        id,
        trigger: el,
        start: "top top",
        end: () => `+=${Math.round(window.innerHeight * pin)}`,
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (s) => onProgress?.(s.progress),
        onRefresh: (s) => onProgress?.(s.progress),
      });
    ScrollTrigger.create({
      trigger: el,
      start: "top 50%",
      end: () => `+=${Math.round(el.offsetHeight + window.innerHeight * pin)}`,
      invalidateOnRefresh: true,
      onToggle: (s) => s.isActive && director.setMode(mode),
      onRefresh: (s) => s.isActive && director.setMode(mode),
    });
  }, []);
  return (
    <section ref={ref} id={id} data-clear data-stops={stops} aria-label={label} className={`h-screen-s relative overflow-hidden transition-colors duration-1000 ${tone === "dark" ? "text-ink" : "text-stone"} ${className}`}>
      {children}
    </section>
  );
}
