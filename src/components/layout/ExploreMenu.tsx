"use client";
import Image from "next/image";
import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { EXPLORE, placeLink } from "@/data/explore";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { NavLink } from "./NavLink";

const LABEL = "Explore";

/** The word "Explore" in the menu bar. A click or the mouse opens a panel with a picture of every place that has a walk of its own. */
export function ExploreButton({ open, setOpen, here }: { open: boolean; setOpen: (v: boolean) => void; here: boolean }) {
  /** when the mouse opened the panel: the click that follows at once must not close it again */
  const since = useRef(0);
  const enter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || open) return;
    since.current = e.timeStamp;
    setOpen(true);
  };
  return (
    <button type="button" aria-expanded={open} aria-controls="explore" aria-current={here || undefined} onClick={(e) => setOpen(!open || e.timeStamp - since.current < 600)} onPointerEnter={enter} className="link nav-link inline-flex cursor-pointer items-center gap-1.5">
      {LABEL}
      <svg aria-hidden="true" viewBox="0 0 10 6" className={`w-2.5 transition-transform duration-500 ease-soft ${open ? "rotate-180" : ""}`}><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );
}

export function ExplorePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (!open || prefersReduced()) return;
      gsap.fromTo(root.current, { clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)", duration: 0.55, ease: "power3.out" });
      gsap.from(".explore-card", { y: 22, autoAlpha: 0, stagger: 0.07, delay: 0.1, duration: 0.7, ease: "power3.out" });
    },
    { dependencies: [open], scope: root },
  );
  // the page moves on: the panel does not stay in front of it
  useEffect(() => {
    if (!open) return;
    const y = window.scrollY;
    const scroll = () => Math.abs(window.scrollY - y) > 30 && onClose();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("keydown", key);
    };
  }, [onClose, open]);
  if (!open) return null;
  return (
    <div id="explore" ref={root} className="absolute inset-x-0 top-full hidden bg-slate pb-9 pt-3 text-stone shadow-[0_40px_60px_-30px_rgb(10_14_20/0.8)] md:block">
      <ul className="shell grid grid-cols-3 gap-6 lg:gap-8">
        {EXPLORE.map((p) => (
          <li key={p.key} className="explore-card">
            <NavLink href={placeLink(p.key)} onClick={onClose} className="group block">
              <span className="relative block aspect-[16/9] max-h-[34svh] w-full overflow-hidden rounded-[18px] bg-deep outline-offset-4 outline-lamp group-aria-[current]:outline-2">
                <Image src={p.image} alt="" fill sizes="33vw" className="object-cover transition-transform duration-[1400ms] ease-soft group-hover:scale-[1.05]" />
                <span className="absolute left-3 top-3 hidden rounded-full bg-slate/85 px-3 py-1 text-[13px] font-semibold text-lamp group-aria-[current]:block">You are here</span>
              </span>
              <span className="mt-3.5 block font-display text-[21px] leading-tight group-aria-[current]:text-lamp">{p.name}</span>
              <span className="mt-1 block text-[14px] text-mist">{p.line}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** the same places in the menu of the phone: no second level to open, they are simply there */
export function ExploreList({ onPick }: { onPick: () => void }): ReactNode {
  return (
    <div className="menu-item">
      <p className="flex min-h-12 items-center font-display text-[30px] leading-tight">{LABEL}</p>
      <ul className="mb-2 flex flex-wrap gap-x-6 border-l border-lamp/60 pl-4">
        {EXPLORE.map((p) => (
          <li key={p.key}>
            <NavLink href={placeLink(p.key)} onClick={onPick} className="flex min-h-11 items-center text-[17px]">{p.name}</NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
