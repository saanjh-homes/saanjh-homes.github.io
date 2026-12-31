"use client";
import { usePath } from "@/lib/path";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { whenAwake } from "@/lib/awake";
import { director, loadWeather, ui } from "@/lib/director";
import { gsap, prefersReduced } from "@/lib/gsap";
import { journey } from "@/lib/journey";
import { arriving } from "@/lib/opening";
import { WorldLayer } from "@/components/world/WorldLayer";
import { Loader } from "./Loader";
import { Shade } from "./Shade";
import { homeCut } from "@/webgl/camera";
import type { LivingScene } from "@/webgl/LivingScene";
import type { Look } from "@/webgl/looks";

const isPhone = () => window.matchMedia("(max-width: 820px), (pointer: coarse)").matches && window.innerWidth < 1100;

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

/** the part of the picture this screen shows, the same as in the living scene */
const cutStyle = (el: HTMLElement | null) => {
  const c = homeCut(el ? el.clientWidth / Math.max(1, el.clientHeight) : 16 / 9);
  return { width: `${100 / c.w}%`, height: `${100 / c.h}%`, left: `${(-100 * c.x) / c.w}%`, top: `${(-100 * (1 - c.y - c.h)) / c.h}%` };
};

/** The finished pictures of the tower, softly cross-faded: without WebGL, and on a quiet screen until the living scene takes over. */
function StillPictures({ onFirst }: { onFirst?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState<Look | null>(null);
  const [shown, setShown] = useState<Look[]>([]);
  const [style, setStyle] = useState<CSSProperties>();
  useEffect(() => {
    const pick = () => {
      const { looks } = director.mood();
      const best = (Object.keys(looks) as Look[]).reduce((a, b) => (looks[b] > looks[a] ? b : a));
      setLook(best);
      setShown((s) => (s.includes(best) ? s : [...s, best]));
    };
    const ro = new ResizeObserver(() => setStyle(cutStyle(box.current)));
    if (box.current) ro.observe(box.current);
    pick();
    const id = window.setInterval(pick, 400);
    return () => {
      clearInterval(id);
      ro.disconnect();
    };
  }, []);
  const size = typeof window !== "undefined" && isPhone() ? "-m" : "";
  return (
    <div ref={box} className="absolute inset-0 overflow-hidden">
      {style && shown.map((l) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={l} src={`/scene/${l}${size}.webp`} alt="" onLoad={onFirst} style={style} className={`absolute max-w-none transition-opacity duration-[1400ms] ${l === look ? "opacity-100" : "opacity-0"}`} />
      ))}
    </div>
  );
}

/** The homepage view behind the scrolling content. */
function Stage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const live = useRef<LivingScene | null>(null);
  /** how much of the scene has come, -1 = it waits for a visitor */
  const part = useRef(-1);
  const since = useRef(0);
  /** nobody has moved yet: a finished picture stands in for the living one */
  const [quiet, setQuiet] = useState(false);
  const [pictured, setPictured] = useState(false);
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
    /** the pictures of the other hours come when the visitor starts to move */
    let offRest: (() => void) | null = null;
    const small = isPhone();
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

    since.current = performance.now();
    const calmly = window.setTimeout(() => part.current < 0 && setQuiet(true), 1300);
    const offStart = whenAwake(() => {
      part.current = 0;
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
              if (!small || !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) offRest = whenAwake(() => void scene?.loadRest([...director.loadOrder()]));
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
    });

    const ro = new ResizeObserver(size);
    ro.observe(host);
    // the plain sections cover the scene: stop drawing there
    const watch = () => {
      const { scene: over, open, covered } = journey.get();
      const paper = document.getElementById("paper");
      seen = (!paper || paper.getBoundingClientRect().top > 0) && !(over === "floor" && (open || covered));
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
      window.clearTimeout(calmly);
      offStart();
      offRest?.();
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
  // the loader in front reads how far the picture is
  useEffect(() => {
    arriving.done = ready || pictured || !webgl;
  }, [ready, pictured, webgl]);
  useEffect(() => {
    arriving.part = () => (part.current < 0 ? Math.min(0.8, (performance.now() - since.current) / 3000) : part.current);
    return () => void (arriving.done = false);
  }, []);

  return (
    <div ref={box} aria-hidden="true" className="absolute inset-0 overflow-hidden bg-slate">
      {webgl ? (
        <>
          {quiet && <StillPictures onFirst={() => setPictured(true)} />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <noscript><img src="/scene/sunset.webp" alt="" className="absolute inset-0 size-full object-cover" /></noscript>
          <canvas ref={canvas} className={`absolute inset-0 size-full transition-opacity duration-[1400ms] ${ready ? "opacity-100" : "opacity-0"}`} />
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
  return (
    <>
      <div id="stage" className="fixed inset-0 z-0 max-h-[100lvh]">
        {path === "/" && (
          <>
            <Stage />
            <WorldLayer />
          </>
        )}
      </div>
      {path === "/" && <Loader />}
    </>
  );
}
