"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePath } from "@/lib/path";
import { createContext, useCallback, useContext, useEffect, useRef, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { gsap, prefersReduced } from "@/lib/gsap";
import { Mark } from "@/components/ui/Mark";
import { scrollToId } from "./SmoothScroll";

const Go = createContext<(href: string) => void>(() => undefined);

/** Changes pages behind a slate curtain that rises like the evening shade of the terraces. */
export function CurtainProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePath();
  const box = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const tl = useRef<gsap.core.Timeline | null>(null);

  const go = useCallback(
    (href: string) => {
      const [to, id] = href.split("#");
      if ((to === "" || to === path) && id) return void scrollToId(id);
      if (to === path) return void scrollToId("top");
      if (busy.current) return;
      busy.current = true;
      if (prefersReduced()) return router.push(href);
      tl.current?.kill();
      tl.current = gsap
        .timeline({ onComplete: () => router.push(href) })
        .set(box.current, { visibility: "visible" })
        .fromTo(".curtain-sheet", { yPercent: 100 }, { yPercent: 0, duration: 0.62, ease: "power3.inOut", stagger: 0.07 })
        .fromTo(".curtain-mark", { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.35 }, "-=0.25");
    },
    [path, router],
  );

  useEffect(() => {
    if (!busy.current) return;
    busy.current = false;
    if (prefersReduced()) return;
    tl.current?.kill();
    tl.current = gsap
      .timeline({ delay: 0.12, onComplete: () => void gsap.set(box.current, { visibility: "hidden" }) })
      .to(".curtain-mark", { autoAlpha: 0, y: -12, duration: 0.25, ease: "power2.in" })
      .to(".curtain-sheet", { yPercent: -100, duration: 0.7, ease: "power3.inOut", stagger: { each: 0.07, from: "end" } }, "-=0.05");
  }, [path]);

  return (
    <Go.Provider value={go}>
      {children}
      <div ref={box} aria-hidden="true" className="pointer-events-none invisible fixed inset-0 z-[90]">
        <div className="curtain-sheet absolute inset-0 bg-line" />
        <div className="curtain-sheet absolute inset-0 grid place-items-center bg-deep">
          <Mark size={72} className="curtain-mark text-lamp" />
        </div>
      </div>
    </Go.Provider>
  );
}

/** for controls that change the page without being a link */
export const useGo = () => useContext(Go);

/** A normal link (works without JavaScript, opens in new tabs) that uses the curtain on a plain click. */
export function PageLink({ href, onClick, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  const go = useContext(Go);
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(href);
  };
  return <Link href={href} onClick={click} {...rest} />;
}
