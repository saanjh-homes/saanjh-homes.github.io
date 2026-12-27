"use client";
import { usePath } from "@/lib/path";
import { useEffect, useRef, useState } from "react";
import { NAV, SITE } from "@/data/site";
import { ui } from "@/lib/director";
import { ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";
import { isQuiet } from "@/lib/scroll";
import { Mark } from "@/components/ui/Mark";
import { PageLink } from "./Curtain";

export function Header() {
  const path = usePath();
  const root = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const dark = ui.use((s) => s.tone === "dark") && path === "/" && !solid && !open;

  // hides while reading down, comes back on the way up
  useGSAP(() => {
    let last = 0;
    const show = gsap.quickTo(root.current, "yPercent", { duration: 0.5, ease: "power3.out" });
    const t = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (s) => {
        const y = s.scroll();
        // the page has moved itself, for example when a walk comes to rest: not the visitor's scroll
        if (isQuiet()) return void (last = y);
        if (Math.abs(y - last) < 6) return;
        show(y > last && y > 240 ? -110 : 0);
        last = y;
      },
    });
    return () => t.kill();
  });
  // over the plain sections the bar gets its own ground
  useEffect(() => {
    const on = () => {
      const p = document.getElementById("paper");
      // the open parts look through to the 3D scene, there the bar stays clear
      const clear = [...document.querySelectorAll("[data-open-view]")].some((e) => {
        const r = e.getBoundingClientRect();
        return r.top < 30 && r.bottom > 60;
      });
      setSolid(p ? p.getBoundingClientRect().top < 60 && !clear : !clear && (path === "/visit" || window.scrollY > 40));
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [path]);

  useGSAP(
    () => {
      if (!open) return;
      gsap.fromTo(menu.current, { clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)", duration: 0.6, ease: "power3.inOut" });
      gsap.from(".menu-item", { y: 34, autoAlpha: 0, stagger: 0.06, delay: 0.22, duration: 0.6 });
    },
    { dependencies: [open], scope: menu },
  );
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("keydown", key);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const here = (href: string) => (href === path ? { "aria-current": "page" as const } : {});
  return (
    <>
      <header ref={root} className={`fixed inset-x-0 top-0 z-50 transition-colors duration-700 ${dark ? "text-ink" : "text-stone"} ${solid && !open ? "bg-slate/92" : ""}`}>
        <div className="shell flex h-[68px] items-center justify-between md:h-[80px]">
          <PageLink href="/" className="flex min-h-11 items-center gap-2.5" onClick={() => setOpen(false)}>
            <Mark />
            <span className="font-display text-[25px] leading-none">{SITE.name}</span>
          </PageLink>
          <nav aria-label="Main" className="hidden items-center gap-8 text-[15px] md:flex">
            {NAV.map((n) => (
              <PageLink key={n.href} href={n.href} className="link nav-link" {...here(n.href)}>
                {n.label}
              </PageLink>
            ))}
            <PageLink href="/visit" className="cta !min-h-11 !px-5">Book a visit</PageLink>
          </nav>
          <button ref={button} type="button" aria-expanded={open} aria-controls="menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)} className="-mr-3 grid size-12 place-items-center md:hidden">
            <span aria-hidden="true" className="relative block h-3 w-7">
              <span className={`absolute inset-x-0 top-0 h-[1.5px] bg-current transition-transform duration-500 ease-soft ${open ? "translate-y-[5px] rotate-45" : ""}`} />
              <span className={`absolute inset-x-0 bottom-0 h-[1.5px] bg-current transition-transform duration-500 ease-soft ${open ? "-translate-y-[5.5px] -rotate-45" : ""}`} />
            </span>
          </button>
        </div>
      </header>
      {open && (
        <div id="menu" ref={menu} className="shell fixed inset-0 z-40 flex flex-col justify-between bg-slate pb-10 pt-28 md:hidden">
          <nav aria-label="Main" className="flex flex-col gap-2">
            {[{ label: "Home", href: "/" }, ...NAV, { label: "Book a visit", href: "/visit" }].map((n) => (
              <PageLink key={n.href} href={n.href} onClick={() => setOpen(false)} className="menu-item min-h-13 font-display text-[34px] leading-tight" {...here(n.href)}>
                {n.label}
              </PageLink>
            ))}
          </nav>
          <p className="menu-item text-mist">{SITE.place}</p>
        </div>
      )}
    </>
  );
}
