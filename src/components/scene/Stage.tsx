"use client";
import { usePath } from "@/lib/path";
import { useEffect, useRef, useState } from "react";
import { director, loadWeather, ui } from "@/lib/director";
import { gsap, prefersReduced } from "@/lib/gsap";
import { journey } from "@/lib/journey";
import { Rising } from "@/components/ui/Rising";
import { WorldLayer } from "@/components/world/WorldLayer";
import { Shade } from "./Shade";
import type { LivingScene } from "@/webgl/LivingScene";
import type { Look } from "@/webgl/looks";

const hasWebGL = () => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ok = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
};

/** Without WebGL: the finished pictures, softly cross-faded. */
function StillPictures() {
  const [look, setLook] = useState<Look>("sunset");
  const [shown, setShown] = useState<Look[]>(["sunset"]);
  useEffect(() => {
    const pick = () => {
      const { looks } = director.mood();
      const best = (Object.keys(looks) as Look[]).reduce((a, b) => (looks[b] > looks[a] ? b : a));
      setLook(best);
      setShown((s) => (s.includes(best) ? s : [...s, best]));
    };
    pick();
    const id = window.setInterval(pick, 400);
    return () => clearInterval(id);
  }, []);
  return shown.map((l) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img key={l} src={`/scene/${l}.webp`} alt="" className={`absolute inset-0 size-full object-cover object-[52%_50%] transition-opacity duration-[1400ms] ${l === look ? "opacity-100" : "opacity-0"}`} />
  ));
}

/** The homepage view behind the scrolling content. */
function Stage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const live = useRef<LivingScene | null>(null);
  const part = useRef(0);
  const [risen, setRisen] = useState(false);
  const ready = ui.use((s) => s.ready);
  const webgl = ui.use((s) => s.webgl);
  const calm = ui.use((s) => s.calm);

  useEffect(() => {
    if (prefersReduced()) ui.set({ calm: true });
    void loadWeather();
    director.tick();
    const id = window.setInterval(() => director.tick(), 1000);
    // the weather changes: ask again every 15 minutes
    const again = window.setInterval(() => document.visibilityState === "visible" && ui.get().report.from !== "exact" && void loadWeather(), 9e5);
    return () => {
      clearInterval(id);
      clearInterval(again);
    };
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const host = box.current;
    if (!host || !el || !webgl) return;
    if (!hasWebGL()) return ui.set({ webgl: false });
    let scene: LivingScene | null = null;
    let gone = false;
    let seen = true;
    let last = 0;
    const small = window.matchMedia("(max-width: 820px), (pointer: coarse)").matches && window.innerWidth < 1100;
    const lost = () => ui.set({ webgl: false, ready: false });

    const frame = (time: number) => {
      const now = time;
      if (!scene || !seen || document.hidden) {
        last = now;
        return;
      }
      const dt = Math.max(0.001, now - last);
      last = now;
      scene.setMood(director.mood());
      scene.frame(dt);
    };
    const size = () => scene?.resize(host.clientWidth, host.clientHeight);
    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      scene?.setPointer((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, 1);
    };
    const out = () => scene?.setPointer(0.5, 0.5, 0);

    void import("@/webgl/LivingScene").then(({ LivingScene }) => {
      if (gone) return;
      try {
        scene = new LivingScene({
          canvas: el,
          calm: ui.get().calm,
          small,
          onStep: (p) => (part.current = p),
          onReady: () => {
            ui.set({ ready: true });
            if (!small || !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) void scene?.loadRest([...director.loadOrder()]);
          },
          onLost: lost,
        });
      } catch (e) {
        console.error("scene:", e);
        return lost();
      }
      live.current = scene;
      director.attach(scene);
      size();
      gsap.ticker.add(frame);
    });

    const ro = new ResizeObserver(size);
    ro.observe(host);
    // the plain sections cover the scene: stop drawing there
    const watch = () => {
      const paper = document.getElementById("paper");
      seen = (!paper || paper.getBoundingClientRect().top > 0) && !(journey.get().scene === "floor" && journey.get().flight > 0.12);
    };
    const offJourney = journey.subscribe(watch);
    window.addEventListener("scroll", watch, { passive: true });
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    document.addEventListener("pointerleave", out);
    const up = (e: PointerEvent) => e.pointerType !== "mouse" && out();
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      gone = true;
      gsap.ticker.remove(frame);
      ro.disconnect();
      offJourney();
      window.removeEventListener("scroll", watch);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      document.removeEventListener("pointerleave", out);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      director.attach(null);
      live.current = null;
      scene?.dispose();
      ui.set({ ready: false });
    };
  }, [webgl]);

  useEffect(() => live.current?.setCalm(calm), [calm, ready]);

  return (
    <div ref={box} aria-hidden="true" className="absolute inset-0 overflow-hidden bg-slate">
      {webgl ? (
        <>
          <canvas ref={canvas} className={`absolute inset-0 size-full transition-opacity duration-[1400ms] ${ready && risen ? "opacity-100" : "opacity-0"}`} />
          {/* the loader: the floors draw themselves exactly where the tower will stand */}
          <Rising at="scene" progress={() => part.current} done={ready} onRisen={() => setRisen(true)} />
        </>
      ) : (
        <StillPictures />
      )}
      <Shade />
    </div>
  );
}

/** Lives in the layout, outside the scrolling content, but only on the homepage. */
export function StageLayer() {
  const path = usePath();
  return <div id="stage" className="fixed inset-0 z-0 max-h-[100lvh]">{path === "/" && (
        <>
          <Stage />
          <WorldLayer />
        </>
      )}</div>;
}
