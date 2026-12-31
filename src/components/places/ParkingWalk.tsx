"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { CARS } from "@/data/cars";
import { PARKING } from "@/data/explore";
import { gsap, prefersReduced } from "@/lib/gsap";
import { timed } from "@/lib/pace";
import { takeArrows } from "@/lib/parts";
import { readQuery } from "@/lib/query";
import { lockScroll } from "@/lib/scroll";
import { FLOORS, SHOW, parkingWay } from "@/webgl/places/parking";
import { PriceButton } from "@/components/contact/PriceButton";
import { PlaceStills } from "./PlaceStills";
import { WalkFrame } from "./WalkFrame";
import { usePlaceWalk, type Built } from "./usePlaceWalk";

const ID = "parking-walk";
const way = timed(() => parkingWay());
const build = async (canvas: HTMLCanvasElement, small: boolean, onLost: () => void): Promise<Built> => {
  const [{ PlaceWorld }, { Guide }, p, { parkingTrim }] = await Promise.all([import("@/webgl/places/PlaceWorld"), import("@/webgl/places/Guide"), import("@/webgl/places/parking"), import("@/webgl/places/parkingTrim")]);
  const world = new PlaceWorld({ ...p.PARKING, trim: parkingTrim }, { canvas, small, onLost });
  const { wide, course } = p.parkingCourse(world);
  return { world, guide: new Guide(world, course, (w, t) => p.parkingMoves(w, wide, t)) };
};

/** Through the three levels of the parking. On the last one the visitor can walk round five cars. */
export function ParkingWalk() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  /** the car the visitor looks at, -1 = he is on the way */
  const [car, setCar] = useState(-1);
  const [lamps, setLamps] = useState(true);
  const [garden, setGarden] = useState(false);
  const [hint, setHint] = useState(true);
  const lit = useRef(CARS.map(() => ({ on: 0 })));

  const look = useCallback((b: Built, i: number) => {
    const s = SHOW[CARS[i].id];
    b.guide.circle({ x: s.at[0], y: s.at[1], z: FLOORS.l3, far: s.far, turn: s.turn });
  }, []);
  const walk = usePlaceWalk({
    id: ID,
    section,
    canvas,
    ...way(),
    build,
    onReady: () => {
      // an old link to one car, for example from /cars?car=suv
      const i = CARS.findIndex((c) => c.id === readQuery("car"));
      if (i >= 0) pick(i);
    },
  });

  const { built, flat, leap } = walk;

  /** the lamps of the car in front of the visitor */
  const shine = useCallback(
    (i: number, on: number) => {
      const v = lit.current[i];
      gsap.to(v, { on, duration: prefersReduced() ? 0.01 : 0.7, delay: on ? 0.5 : 0, overwrite: true, onUpdate: () => built.current?.world.lamps(SHOW[CARS[i].id].at, "l3", v.on) });
    },
    [built],
  );
  const pick = useCallback(
    (i: number) => {
      const b = built.current;
      if (!b) return;
      if (!b.guide.circling) {
        leap("lake");
        lockScroll(true, "car");
      }
      setCar((was) => {
        if (was >= 0 && was !== i) shine(was, 0);
        return i;
      });
      setGarden(false);
      look(b, i);
      shine(i, 1);
      setLamps(true);
      window.history.replaceState(null, "", `/parking?car=${CARS[i].id}`);
    },
    [built, leap, look, shine],
  );
  const back = useCallback(() => {
    if (car < 0) return;
    shine(car, 0);
    setCar(-1);
    setGarden(false);
    built.current?.guide.leave();
    lockScroll(false, "car");
    window.history.replaceState(null, "", "/parking");
  }, [built, car, shine]);
  const lights = () => {
    shine(car, lamps ? 0 : 1);
    setLamps(!lamps);
  };
  // while he looks at a car the page arrows and the keys go to the next one
  useEffect(() => {
    if (car < 0) return;
    const off = takeArrows((dir) => {
      const n = car + dir;
      if (n < 0 || n >= CARS.length) back();
      else pick(n);
      return true;
    });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") back();
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") built.current?.guide.turn(e.key === "ArrowLeft" ? 9 : -9, 0);
    };
    window.addEventListener("keydown", key);
    return () => {
      off();
      window.removeEventListener("keydown", key);
    };
  }, [back, built, car, pick]);
  useEffect(() => () => lockScroll(false, "car"), []);

  if (flat)
    return (
      <PlaceStills stops={PARKING}>
        <section aria-label="Five cars" className="shell grid gap-x-6 gap-y-12 pb-20 sm:grid-cols-2 md:pb-32 lg:grid-cols-3">
          {CARS.map((q) => (
            <figure key={q.id}>
              <div className="relative aspect-[16/10] overflow-hidden rounded-[18px] bg-deep"><Image src={`/img/places/parking-car-${q.id}`} alt={`${q.name} in ${q.paint}, charging on the third level`} fill sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 31vw" loading="lazy" className="object-cover" /></div>
              <figcaption className="mt-4"><h3 className="t-md">{q.name}</h3><p className="mt-1 text-mist">{q.paint}</p></figcaption>
            </figure>
          ))}
        </section>
      </PlaceStills>
    );
  const c = car >= 0 ? CARS[car] : null;
  return (
    <WalkFrame
      id={ID}
      place="parking"
      label="A walk through the parking"
      stops={PARKING}
      walk={walk}
      section={section}
      canvas={canvas}
      away={!!c}
      more={{ at: "lake", node: <button type="button" className="ghost pointer-events-auto mt-4" onClick={() => pick(0)}>Walk round the cars</button> }}
      onGrab={() => setHint(false)}
      over={
        c && (
          <div aria-hidden={!garden} className={`pointer-events-none absolute inset-0 transition-opacity duration-[900ms] ${garden ? "opacity-100" : "opacity-0"}`}>
            {garden && <Image src={c.image} alt={`${c.name} in ${c.paint} in front of the tower`} fill sizes="100vw" className="object-cover object-[50%_60%]" />}
          </div>
        )
      }
    >
      {/* one car */}
      {c && (
        <div className="shell pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-4 pb-5 md:flex-row md:items-end md:justify-between md:pb-10">
          <div className="flex max-w-[600px] flex-col items-start gap-2.5 md:gap-4">
            <div aria-live="polite" key={c.id} className="swap flex flex-col gap-2 md:gap-3">
              <h2 className="t-xl">{c.name}</h2>
              <p className="flex items-center gap-3">
                <span aria-hidden="true" className="size-[22px] shrink-0 rounded-full outline outline-1 outline-stone/45" style={{ background: c.swatch }} />
                {c.paint}
              </p>
              <p className="lead max-md:text-[16px]">{c.text}</p>
            </div>
            <div className="pointer-events-auto flex flex-wrap items-center gap-x-6 gap-y-1"><PriceButton car={c.id} /></div>
          </div>
          <div className="pointer-events-auto flex w-full flex-col gap-2 md:w-[286px] md:gap-3">
            <div className="flex flex-wrap gap-x-6 text-[15px] md:justify-between">
              <button type="button" className="link" aria-pressed={garden} onClick={() => setGarden(!garden)}>{garden ? "Back to the parking" : "See it in the garden"}</button>
              {!garden && <button type="button" className="link" aria-pressed={lamps} onClick={lights}>{lamps ? "Lights off" : "Lights on"}</button>}
            </div>
            <ul className="glass flex rounded-[26px] p-1.5 max-md:justify-between md:flex-col md:p-2">
              {CARS.map((q, k) => (
                <li key={q.id}>
                  <button type="button" aria-pressed={k === car} aria-label={q.name} onClick={() => k !== car && pick(k)} className={`group flex min-h-11 w-full items-center gap-3 rounded-full px-4 text-left text-[15px] font-semibold transition-colors duration-500 ease-soft md:min-h-12 ${k === car ? "bg-stone text-ink" : "text-stone/85 hover:bg-stone/10"}`}>
                    <span aria-hidden="true" className="size-4 shrink-0 rounded-full outline outline-1 outline-current/40 transition-transform duration-500 ease-soft group-hover:scale-125 md:size-3.5" style={{ background: q.swatch }} />
                    <span className="max-md:hidden">{q.name}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="link self-start text-[15px]" onClick={back}>Go on with the walk</button>
          </div>
        </div>
      )}
      <p aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-[13%] text-center text-[15px] text-stone/80 transition-opacity duration-700 ${c && hint && !garden ? "opacity-100" : "opacity-0"}`}>Drag to walk round the car</p>
    </WalkFrame>
  );
}
