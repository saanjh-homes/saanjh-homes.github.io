"use client";
import { useEffect, useRef } from "react";
import { ui } from "@/lib/director";
import { gsap, prefersReduced } from "@/lib/gsap";
import { usePath } from "@/lib/path";

const SVG = "http://www.w3.org/2000/svg";
/** how long the mouse has to rest, in milliseconds */
const REST = 450;
/** places where a hand works: writing, turning things, choosing from a list */
const BUSY = "input, textarea, select, dialog, [role=dialog], [role=slider], .cursor-grab, .cursor-ew-resize, header";

/** draws the tower into the svg: every fifth floor, because it is very small, from its real outline in the homepage picture */
async function build(svg: SVGSVGElement) {
  const { LINES } = await import("@/data/lines");
  if (svg.childElementCount) return;
  const k = 0.0186;
  const at = (x: number, y: number) => `${((x - 6400) * k).toFixed(2)} ${((y - 1700) * k).toFixed(2)}`;
  const add = (name: string, set: Record<string, string>) => {
    const el = document.createElementNS(SVG, name);
    for (const [key, v] of Object.entries(set)) el.setAttribute(key, v);
    svg.append(el);
  };
  const floors = LINES.filter((_, i) => i % 5 === 0).map(([x0, y0, ...steps]) => {
    const points: [number, number][] = [[x0, y0]];
    for (let i = 0; i < steps.length; i += 2) points.push([points[points.length - 1][0] + steps[i], points[points.length - 1][1] + steps[i + 1]]);
    return points;
  });
  const left = floors.map((p) => p[0]);
  const right = floors.map((p) => p[p.length - 1]).reverse();
  add("path", { d: `M${[...left, ...right].map(([x, y]) => at(x, y)).join("L")}L${at(right[right.length - 1][0] - 120, 6900)}L${at(left[0][0] + 120, 6900)}Z`, fill: "#2b2420", class: "body" });
  floors.forEach((p, i) => {
    // the rooms behind the glass: most have light, some are asleep
    const [from, to] = [p[0], p[p.length - 1]];
    for (let n = 0; n < 3; n++) {
      if (i === floors.length - 1 || (i * 2 + n * 5) % 7 === 0) continue;
      const u = (n + 0.5) / 3;
      const near = p.reduce((a, b) => (Math.abs(b[0] - from[0] - (to[0] - from[0]) * u) < Math.abs(a[0] - from[0] - (to[0] - from[0]) * u) ? b : a));
      const [x, y] = at(from[0] + (to[0] - from[0]) * u - 170, near[1] - 395).split(" ");
      add("rect", { x, y, width: "6.4", height: "5.4", fill: n % 2 ? "#ffc27a" : "#f0a95c", class: "lamp" });
    }
    add("path", { d: `M${p.map(([x, y]) => at(x, y)).join("L")}`, fill: "none", stroke: "#efe7da", "stroke-width": "2.3", "stroke-linecap": "round", "stroke-linejoin": "round", class: "edge" });
  });
}

/** A very small Saanjh tower beside a resting mouse: it grows floor by floor and its lamps come on. As soon as the mouse moves, it is gone. */
export function CursorTower() {
  const box = useRef<HTMLDivElement>(null);
  const path = usePath();
  useEffect(() => {
    const el = box.current;
    const svg = el?.querySelector("svg");
    // in the 3D home the mouse turns the head, so nothing may stand beside it
    if (!el || !svg || path.startsWith("/residence") || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let timer = 0;
    let shown = false;
    let last = { x: -1, y: -1 };
    let grow: gsap.core.Timeline | null = null;
    const hide = () => {
      window.clearTimeout(timer);
      if (!shown) return;
      shown = false;
      grow?.pause();
      gsap.to(el, { autoAlpha: 0, scale: 0.86, duration: 0.2, ease: "power2.out", overwrite: true });
    };
    const show = async () => {
      const { x, y } = last;
      const under = document.elementFromPoint(x, y);
      // never over the words of a small button or link
      const press = under?.closest("a, button");
      if (press && press.getBoundingClientRect().width < 320) return;
      if (x < 0 || !under || under.closest(BUSY) || prefersReduced() || ui.get().calm) return;
      await build(svg);
      if (x !== last.x || y !== last.y) return;
      shown = true;
      const { width: w, height: h } = el.getBoundingClientRect();
      const flip = x + w + 34 > window.innerWidth;
      gsap.killTweensOf(el);
      gsap.set(el, { x: flip ? x - w - 10 : x + 16, y: Math.max(8, Math.min(window.innerHeight - h - 8, y - h * 0.42)), scale: 1, autoAlpha: 1 });
      grow?.kill();
      grow = gsap
        .timeline()
        .fromTo(svg.querySelector(".body"), { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.95, ease: "power2.inOut" }, 0)
        .fromTo(svg.querySelectorAll(".edge"), { autoAlpha: 0, scaleX: 0.3, transformOrigin: "50% 50%" }, { autoAlpha: 1, scaleX: 1, duration: 0.45, stagger: 0.09, ease: "power3.out" }, 0.05)
        .fromTo(svg.querySelectorAll(".lamp"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, stagger: { each: 0.022, from: "random" } }, 0.6);
    };
    const wait = () => {
      hide();
      timer = window.setTimeout(show, REST);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      // a hand on the mouse is never quite still
      if (shown && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 3) return;
      last = { x: e.clientX, y: e.clientY };
      wait();
    };
    const away = () => {
      last = { x: -1, y: -1 };
      hide();
    };
    const on = [["pointermove", move], ["pointerdown", hide], ["wheel", wait], ["keydown", hide]] as const;
    on.forEach(([name, f]) => window.addEventListener(name, f as EventListener, { passive: true }));
    document.documentElement.addEventListener("pointerleave", away);
    return () => {
      hide();
      grow?.kill();
      on.forEach(([name, f]) => window.removeEventListener(name, f as EventListener));
      document.documentElement.removeEventListener("pointerleave", away);
    };
  }, [path]);
  return (
    <div ref={box} aria-hidden="true" className="invisible pointer-events-none fixed left-0 top-0 z-[90] drop-shadow-[0_6px_14px_rgb(10_14_20/0.45)]">
      <svg viewBox="0 0 42 98" width="21" height="49" />
    </div>
  );
}
