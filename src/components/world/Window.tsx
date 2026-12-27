"use client";
import { useRef, type ReactNode } from "react";
import { journey, type Scene } from "@/lib/journey";
import { ScrollTrigger, useGSAP } from "@/lib/gsap";

type Props = {
  id: string;
  scene: Scene;
  label: string;
  /** length of the scroll, in screen heights or worked out by the section in pixels */
  pin: number | (() => number);
  children: ReactNode;
  className?: string;
  onProgress: (p: number) => void;
  /** no menu bar over this part */
  bare?: boolean;
};

/** An open part of the page: it stays in place while the scroll moves the camera of the 3D layer behind it. */
export function Window({ id, scene, label, pin, children, className = "", onProgress, bare }: Props) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(() => {
    const el = ref.current;
    if (!el) return;
    const length = () => Math.round(typeof pin === "function" ? pin() : window.innerHeight * (window.innerWidth < 760 ? pin * 0.72 : pin));
    ScrollTrigger.create({ id, trigger: el, start: "top top", end: () => `+=${length()}`, pin: true, anticipatePin: 1, invalidateOnRefresh: true, onUpdate: (s) => onProgress(s.progress), onRefresh: (s) => onProgress(s.progress) });
    ScrollTrigger.create({
      trigger: el,
      start: "top 130%",
      end: () => `+=${Math.round(length() + el.offsetHeight + window.innerHeight * 1.3)}`,
      invalidateOnRefresh: true,
      onToggle: (s) => {
        if (s.isActive) journey.set({ scene, wanted: true });
        else if (journey.get().scene === scene) journey.set({ scene: null });
      },
    });
    // load well before the section is reached
    ScrollTrigger.create({ trigger: el, start: "top 420%", once: true, onEnter: () => journey.set({ wanted: true }) });
  }, []);
  return (
    <section ref={ref} id={id} data-open-view data-bare={bare || undefined} aria-label={label} className={`h-screen-s relative overflow-hidden ${className}`}>
      {children}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[150px] bg-gradient-to-b from-deep/55 to-transparent" />
    </section>
  );
}
