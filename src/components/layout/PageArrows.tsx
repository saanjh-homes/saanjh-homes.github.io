"use client";
import { useEffect, useState } from "react";
import { ui } from "@/lib/director";
import { usePath } from "@/lib/path";
import { forgetWay, stepPage } from "@/lib/parts";
import { tour } from "@/lib/tour";

const arrow = (d: string) => <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

/** Two arrows at the edge of every page: one part up, one part down. For everybody who does not want to scroll a long way. */
export function PageArrows() {
  const path = usePath();
  // the panel with the weather or the rooms needs the place on a small screen
  const weather = ui.use((s) => s.panel);
  const rooms = tour.use((s) => s.panel);
  const looking = tour.use((s) => s.view === "look");
  const [edge, setEdge] = useState({ top: true, end: false, short: false });
  useEffect(() => {
    let asked = 0;
    const read = () => {
      asked = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const next = { top: window.scrollY < 8, end: window.scrollY > max - 8, short: max < 80 };
      setEdge((e) => (e.top === next.top && e.end === next.end && e.short === next.short ? e : next));
    };
    const on = () => (asked ||= requestAnimationFrame(read));
    on();
    const size = new ResizeObserver(on);
    size.observe(document.body);
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("wheel", forgetWay, { passive: true });
    window.addEventListener("touchstart", forgetWay, { passive: true });
    return () => {
      cancelAnimationFrame(asked);
      size.disconnect();
      window.removeEventListener("scroll", on);
      window.removeEventListener("wheel", forgetWay);
      window.removeEventListener("touchstart", forgetWay);
    };
  }, [path]);

  const inHome = path === "/residence";
  const free = inHome && looking;
  const away = edge.short || (path === "/" && weather) || (inHome && rooms);
  const button = "step focus-visible:outline-offset-[-3px]";
  return (
    <div role="group" aria-label="Move through the page" className={`page-arrows plain:hidden glass fixed z-30 flex flex-col rounded-full text-stone transition-[opacity,visibility] duration-500 ${away ? (edge.short ? "invisible opacity-0" : "max-lg:invisible max-lg:opacity-0") : ""}`}>
      <button type="button" className={button} aria-label={free ? "Room before" : "One part up"} disabled={!free && edge.top} onClick={() => stepPage(-1)}>{arrow("m4.5 12.5 5.5-5.5 5.5 5.5")}</button>
      <span aria-hidden="true" className="mx-auto h-px w-4 bg-stone/20" />
      <button type="button" className={button} aria-label={free ? "Next room" : "One part down"} disabled={!free && edge.end} onClick={() => stepPage(1)}>{arrow("m4.5 7.5 5.5 5.5 5.5-5.5")}</button>
    </div>
  );
}
