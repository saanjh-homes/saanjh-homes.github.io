"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { CARS } from "@/data/cars";
import { PriceButton } from "@/components/contact/PriceButton";
import { whenAwake } from "@/lib/awake";
import { gsap, prefersReduced } from "@/lib/gsap";
import { readQuery, useQuery } from "@/lib/query";
import { PageLink } from "@/components/layout/Curtain";
import type { CarStage } from "@/webgl/CarStage";

const START: Record<string, number> = { coupe: 0.62, hybrid: 0.7, suv: 0.62, wedge: 0.55, track: 0.66 };

const indexOf = (id: string | null) => {
  const k = CARS.findIndex((c) => c.id === id);
  return k < 0 ? 2 : k;
};

export function CarHall() {
  const asked = useQuery("car");
  const [picked, setI] = useState(-1);
  const i = picked >= 0 ? picked : indexOf(asked);
  const [shown, setShown] = useState(-1);
  const [progress, setProgress] = useState(0);
  const [garden, setGarden] = useState(false);
  const [lamps, setLamps] = useState(true);
  const [flat, setFlat] = useState(false);
  const [hint, setHint] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<CarStage | null>(null);
  const last = useRef<[number, number]>([0, 0]);
  /** the car asked for last: a slower download of an earlier one must not replace it */
  const want = useRef(-1);
  const car = CARS[i];

  /** dims the hall, puts the car in, brings the light back while the panels slide over the paint */
  const bring = useCallback(async (index: number) => {
    const s = stage.current;
    if (!s) return;
    const still = prefersReduced();
    // the first car takes the place of its finished picture, so the hall is lit from the beginning
    const first = want.current < 0;
    want.current = index;
    gsap.killTweensOf(s.show, "light,panels,dolly");
    const loaded = s.load(CARS[index]);
    if (s.show.light > 0.01) await gsap.to(s.show, { light: 0, duration: still ? 0.01 : 0.38, ease: "power2.in" });
    try {
      await loaded;
      if (stage.current !== s || want.current !== index) return;
      await s.place(CARS[index]);
    } catch (e) {
      console.error("car:", e);
      return setFlat(true);
    }
    if (want.current !== index) return;
    s.face(START[CARS[index].id]);
    setShown(index);
    if (first) return void Object.assign(s.show, { light: 1, panels: 0, dolly: 1 });
    gsap.fromTo(s.show, { panels: -1.5, dolly: 1.1 }, { panels: 0, dolly: 1, duration: still ? 0.01 : 2.1, ease: "power3.out" });
    gsap.to(s.show, { light: 1, duration: still ? 0.01 : 1.1, ease: "power2.out" });
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const host = box.current;
    if (!el || !host || flat) return;
    let gone = false;
    const first = indexOf(readQuery("car"));
    let mine: CarStage | null = null;
    let seen = true;
    let before = 0;
    const small = window.matchMedia("(max-width: 820px), (pointer: coarse)").matches && window.innerWidth < 1100;
    const frame = (t: number) => {
      const dt = Math.max(0.001, t - before);
      before = t;
      if (mine && seen && !document.hidden) mine.frame(dt);
    };
    const off = whenAwake(() => void import("@/webgl/CarStage")
      .then(({ CarStage }) => {
        if (gone) return;
        mine = new CarStage({ canvas: el, small, still: prefersReduced(), onProgress: setProgress, onLost: () => setFlat(true) });
        stage.current = mine;
        if (process.env.NODE_ENV !== "production") Object.assign(window, { hall: mine });
        mine.resize(host.clientWidth, host.clientHeight);
        gsap.ticker.add(frame);
        void bring(first).then(() => {
          // the other cars come quietly, so that a click shows them at once
          const rest = CARS.filter((_, k) => k !== first);
          void rest.reduce((p, c) => p.then(() => (gone || small ? undefined : mine?.load(c).then(() => undefined))), Promise.resolve<void>(undefined)).catch(() => undefined);
        });
      })
      .catch((e) => {
        console.error("cars:", e);
        setFlat(true);
      }));
    const ro = new ResizeObserver(() => mine?.resize(host.clientWidth, host.clientHeight));
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(host);
    return () => {
      gone = true;
      off();
      gsap.ticker.remove(frame);
      ro.disconnect();
      io.disconnect();
      if (mine) gsap.killTweensOf(mine.show);
      stage.current = null;
      mine?.dispose();
    };
  }, [bring, flat]);

  const choose = (k: number) => {
    if (k === i) return;
    setI(k);
    setProgress(0);
    window.history.replaceState(null, "", `/cars?car=${CARS[k].id}`);
    void bring(k);
  };
  const lights = () => {
    setLamps(!lamps);
    if (stage.current) gsap.to(stage.current.show, { lamps: lamps ? 0 : 1, duration: 0.6 });
  };
  const down = (e: PointerEvent<HTMLElement>) => {
    if (e.button || !stage.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    last.current = [e.clientX, e.clientY];
    stage.current.grab();
    setHint(false);
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    stage.current?.drag(e.clientX - last.current[0], e.pointerType === "mouse" ? e.clientY - last.current[1] : 0);
    last.current = [e.clientX, e.clientY];
  };
  const up = () => stage.current?.drop();
  const picture = garden || flat;

  return (
    <section aria-label="Car collection" className="relative flex flex-col bg-slate md:h-screen-s md:min-h-[640px] md:overflow-hidden">
      <div ref={box} className="relative h-[56svh] overflow-hidden md:absolute md:inset-0 md:h-auto">
        {!flat && shown < 0 && (
          <picture>
            <source media="(min-width: 768px)" srcSet={`/img/model/car-${car.id}-wide.avif`} />
            <img src={`/img/model/car-${car.id}-tall.avif`} alt="" fetchPriority="high" draggable={false} className="absolute left-1/2 top-0 h-full w-auto max-w-none -translate-x-1/2" />
          </picture>
        )}
        {!flat && (
          <canvas
            ref={canvas}
            role="img"
            aria-label={`${car.name} in ${car.paint}, seen from all sides`}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            className={`absolute inset-0 size-full cursor-grab touch-pan-y select-none transition-opacity duration-1000 active:cursor-grabbing ${shown < 0 ? "opacity-0" : "opacity-100"}`}
          />
        )}
        {CARS.map((c, k) => (
          (picture || k === i) && (
            <div key={c.id} aria-hidden={!(picture && k === i)} className={`pointer-events-none absolute inset-0 transition-opacity duration-[900ms] ${picture && k === i ? "opacity-100" : "opacity-0"}`}>
              {picture && <Image src={c.image} alt={`${c.name} in ${c.paint} in front of the tower`} fill sizes="100vw" className="object-cover object-[50%_60%]" />}
              <div className="absolute inset-0 bg-gradient-to-t from-deep/90 via-deep/20 to-slate/50" />
            </div>
          )
        ))}
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${car.image}-1440.avif`} alt={`${car.name} in ${car.paint} in front of the tower`} className="absolute inset-0 size-full object-cover" />
        </noscript>
        {!flat && shown !== i && shown >= 0 && (
          <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="w-44">
              <p className="text-center text-mist">Bringing the car</p>
              <div className="mt-3 h-px bg-line"><div className="h-px origin-left bg-lamp transition-transform duration-300" style={{ transform: `scaleX(${progress})` }} /></div>
            </div>
          </div>
        )}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] bg-gradient-to-t from-[#262f3b]/85 to-transparent max-md:hidden" />
        <p aria-hidden="true" className={`pointer-events-none absolute inset-x-0 bottom-3 text-center text-mist transition-opacity duration-700 md:bottom-auto md:top-[76%] ${hint && shown === i && !picture ? "opacity-100" : "opacity-0"}`}>Drag to turn</p>
      </div>
      <div className="shell pointer-events-none relative z-10 flex flex-1 flex-col gap-7 pb-10 pt-6 md:flex-row md:items-end md:justify-between md:pb-12">
        <div className="pointer-events-auto flex max-w-[600px] flex-col items-start gap-3 md:pointer-events-none md:gap-4 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
          <div aria-live="polite" key={car.id} className="swap flex flex-col gap-3">
            <h1 className="t-xl">{car.name}</h1>
            <p className="flex items-center gap-3">
              <span aria-hidden="true" className="size-[22px] shrink-0 rounded-full outline outline-1 outline-stone/45" style={{ background: car.swatch }} />
              {car.paint}
            </p>
            <p className="lead">{car.text}</p>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-7 gap-y-2">
            <PriceButton car={car.id} />
            <PageLink href={`/visit?car=${car.id}`} className="link">See it on a visit</PageLink>
          </div>
        </div>
        <div className="pointer-events-auto flex w-full flex-col gap-3 md:w-[286px]">
          {!flat && (
            <div className="flex flex-wrap gap-x-6 md:justify-between">
              <button type="button" className="link" aria-pressed={garden} onClick={() => setGarden(!garden)}>{garden ? "Back to the hall" : "See it in the garden"}</button>
              {!garden && <button type="button" className="link" aria-pressed={lamps} onClick={lights}>{lamps ? "Lights off" : "Lights on"}</button>}
              {!garden && <button type="button" className="sr-only focus:not-sr-only" onClick={() => { stage.current?.turn(0.05); setHint(false); }}>Turn the car</button>}
            </div>
          )}
          <ul className="glass rounded-[26px] p-2">
            {CARS.map((c, k) => (
              <li key={c.id}>
                <button type="button" aria-pressed={k === i} onClick={() => choose(k)} className={`group flex min-h-12 w-full items-center gap-3 rounded-full px-4 text-left text-[15px] font-semibold transition-colors duration-500 ease-soft ${k === i ? "bg-stone text-ink" : "text-stone/85 hover:bg-stone/10 hover:text-stone"}`}>
                  <span aria-hidden="true" className="size-3.5 shrink-0 rounded-full outline outline-1 outline-current/40 transition-transform duration-500 ease-soft group-hover:scale-125" style={{ background: c.swatch }} />
                  {c.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
