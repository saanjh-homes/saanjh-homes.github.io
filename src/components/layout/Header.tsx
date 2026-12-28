"use client";
import { usePath } from "@/lib/path";
import { useEffect, useRef, useState } from "react";
import { CONTACT, NAV, SITE } from "@/data/site";
import { ui } from "@/lib/director";
import { ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";
import { isQuiet, lockScroll, onStep, onTrip } from "@/lib/scroll";
import { Mark } from "@/components/ui/Mark";
import { PageLink } from "./Curtain";

/** pages with a light ground at the top: the bar needs its own ground from the start */
const LIGHT = ["/contact"];

/** The menu bar. Inside a home it makes room: there the visitor has his own way back (BackToTower). */
export function Header() {
  const path = usePath();
  return path === "/residence" ? null : <Bar path={path} />;
}

function Bar({ path }: { path: string }) {
  const root = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const slide = useRef<(v: number) => void>(() => undefined);
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const dark = ui.use((s) => s.tone === "dark") && path === "/" && !solid && !open;

  // hides while reading down, comes back on the way up
  useGSAP(() => {
    let last = 0;
    const show = (slide.current = gsap.quickTo(root.current, "yPercent", { duration: 0.5, ease: "power3.out" }));
    /** a section that wants the whole screen for itself (data-bare): no bar there, on the way down and on the way up */
    const bare = () => {
      const r = document.querySelector("[data-bare]")?.getBoundingClientRect();
      return !!r && r.top < 90 && r.bottom > 90;
    };
    const t = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (s) => {
        const y = s.scroll();
        if (bare()) return show(-110), void (last = y);
        // the page arrows show each part on the whole screen, without the bar over its title
        if (onStep()) return show(y > 240 ? -110 : 0), void (last = y);
        // the page has moved itself, for example when a walk comes to rest or after a link: not the visitor's scroll
        if (isQuiet() || onTrip()) return void (last = y);
        if (Math.abs(y - last) < 6) return;
        show(y > last && y > 240 ? -110 : 0);
        last = y;
      },
    });
    return () => t.kill();
  });
  // as soon as the page moves, the bar gets its own ground, so that it never mixes with what runs below it
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 12 || LIGHT.includes(path));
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
    lockScroll(true, "menu");
    return () => {
      document.removeEventListener("keydown", key);
      lockScroll(false, "menu");
    };
  }, [open]);

  const here = (href: string) => (href === path || (href !== "/" && path.startsWith(`${href}/`)) ? { "aria-current": "page" as const } : {});
  return (
    <>
      <header ref={root} onFocus={(e) => e.target.matches(":focus-visible") && slide.current(0)} className={`plain:bg-slate fixed inset-x-0 top-0 z-50 transition-[color,background-color,box-shadow] duration-500 ${dark ? "text-ink" : "text-stone"} ${solid && !open ? "bg-slate shadow-[0_1px_0_rgb(232_229_222/0.12),0_18px_40px_-28px_rgb(10_14_20/0.9)]" : ""}`}>
        <div className="shell flex h-[64px] items-center justify-between md:h-[74px]">
          <PageLink href="/" className="flex min-h-11 items-center gap-2.5" onClick={() => setOpen(false)}>
            <Mark />
            <span className="font-display text-[25px] leading-none">{SITE.name}</span>
          </PageLink>
          <nav aria-label="Main" className="hidden items-center gap-6 text-[15px] md:flex lg:gap-8">
            {NAV.map((n) => (
              <PageLink key={n.href} href={n.href} className="link nav-link" {...here(n.href)}>
                {n.label}
              </PageLink>
            ))}
            <PageLink href={CONTACT.href} className="cta !min-h-11 !px-5" {...here(CONTACT.href)}>{CONTACT.label}</PageLink>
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
            {[{ label: "Home", href: "/" }, ...NAV, CONTACT].map((n) => (
              <PageLink key={n.href} href={n.href} onClick={() => setOpen(false)} className="menu-item min-h-12 font-display text-[30px] leading-tight" {...here(n.href)}>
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
