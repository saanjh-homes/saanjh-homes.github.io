"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { floorNote, homeLead } from "@/data/floors";
import { ROOMS, placeText, planSpot, planTurned, roomPicture } from "@/data/rooms";
import { BackToTower } from "./BackToTower";
import { PriceButton } from "@/components/contact/PriceButton";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { useQuery } from "@/lib/query";
import { homeLink, pickFloor, tour } from "@/lib/tour";
import { PageLink } from "@/components/layout/Curtain";
import { scrollToId } from "@/components/layout/SmoothScroll";
import { MiniPlan } from "./MiniPlan";

const find = (id: string | null) => ROOMS.find((r) => r.id === id) ?? null;
const waitFor = (img: HTMLImageElement | null | undefined) => (img && !img.complete ? Promise.race([img.decode().catch(() => undefined), new Promise((r) => setTimeout(r, 1600))]) : Promise.resolve());

/** The home of the chosen floor as finished pictures: the opened plan. A click goes down into the room, another click walks to the next one. */
export function Explorer() {
  const asked = find(useQuery("room"))?.id ?? null;
  const askedFloor = Number(useQuery("floor") ?? 0);
  const floor = tour.use((s) => s.floor);
  useEffect(() => {
    if (askedFloor >= 1 && askedFloor <= 40) pickFloor(askedFloor);
  }, [askedFloor]);
  /** undefined: nothing chosen yet, the address decides */
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const open = picked === undefined ? asked : picked;
  const [near, setWanted] = useState<string[]>([]);
  const wanted = open && !near.includes(open) ? [...near, open] : near;
  const [evening, setEvening] = useState(false);
  /** the room whose picture is really there: its words come with it, not before */
  const [there, setThere] = useState<string | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const plan = useRef<HTMLDivElement>(null);
  const before = useRef<string | null>(open);
  const run = useRef<gsap.core.Timeline | null>(null);
  const room = find(open);
  const turned = planTurned(floor);
  const lake = <p className="my-1 text-center text-[13px] text-mist">Lake side</p>;
  const words = open === there ? room : null;
  const soon = (id: string) => setWanted((w) => (w.includes(id) ? w : [...w, id]));

  const go = useCallback((id: string | null) => {
    if (id) setWanted((w) => (w.includes(id) ? w : [...w, id]));
    setPicked(id);
    setEvening(false);
    window.history.replaceState(null, "", homeLink(id ?? undefined));
    if (window.matchMedia("(max-width: 767px)").matches && window.scrollY > 40) scrollToId("explorer");
  }, []);
  const step = useCallback(
    (by: number) => {
      const i = ROOMS.findIndex((r) => r.id === open);
      go(ROOMS[(i + by + ROOMS.length) % ROOMS.length].id);
    },
    [go, open],
  );

  // the pictures next door load while you look around
  useEffect(() => {
    if (!open) return;
    const i = ROOMS.findIndex((r) => r.id === open);
    const t = window.setTimeout(() => setWanted((w) => [...new Set([...w, ROOMS[(i + 1) % ROOMS.length].id, ROOMS[(i + ROOMS.length - 1) % ROOMS.length].id])]), 1200);
    return () => clearTimeout(t);
  }, [open]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!open || e.altKey || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest("input, textarea, select")) return;
      if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "Escape") go(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, step, go]);

  useGSAP(
    () => {
      const box = stage.current!;
      const layer = (id: string | null) => (id ? box.querySelector<HTMLElement>(`[data-room="${id}"]`) : null);
      const from = before.current;
      before.current = open;
      run.current?.progress(1).kill();
      const next = layer(open);
      const old = layer(from);
      const others = gsap.utils.toArray<HTMLElement>("[data-room]", box).filter((l) => l !== next && l !== old);
      if (others.length) gsap.set(others, { autoAlpha: 0, zIndex: 0 });
      if (from === open || prefersReduced()) {
        if (old && old !== next) gsap.set(old, { autoAlpha: 0 });
        if (next) gsap.set(next, { autoAlpha: 1, clipPath: "none", zIndex: 1 });
        gsap.set(plan.current, { autoAlpha: open ? 0 : 1, scale: 1 });
        queueMicrotask(() => setThere(open));
        return;
      }
      const spot = (id: string) => {
        const p = planSpot(find(id)!, tour.get().floor);
        return `${p.left} ${p.top}`;
      };
      const ease = "power3.inOut";
      const tl = gsap.timeline({ paused: true });
      run.current = tl;
      if (!from && open) {
        // down into the room
        gsap.set(plan.current, { transformOrigin: spot(open) });
        tl.set(next, { autoAlpha: 1, zIndex: 2 })
          .to(plan.current, { scale: 3.1, duration: 1.15, ease }, 0)
          .to(".tag", { autoAlpha: 0, duration: 0.25 }, 0)
          .fromTo(next, { clipPath: `circle(0% at ${spot(open)})` }, { clipPath: `circle(145% at ${spot(open)})`, duration: 1.05, ease }, 0.14)
          .fromTo(next!.querySelector(".pic"), { scale: 1.22 }, { scale: 1, duration: 1.35, ease: "power3.out" }, 0.14)
          .set(plan.current, { autoAlpha: 0 });
      } else if (from && !open) {
        gsap.set(plan.current, { transformOrigin: spot(from) });
        tl.set(plan.current, { autoAlpha: 1 })
          .fromTo(plan.current, { scale: 3.1 }, { scale: 1, duration: 1.1, ease }, 0)
          .fromTo(old, { clipPath: `circle(145% at ${spot(from)})` }, { clipPath: `circle(0% at ${spot(from)})`, duration: 0.95, ease }, 0)
          .to(".tag", { autoAlpha: 1, duration: 0.4, stagger: 0.02 }, 0.75)
          .set(old, { autoAlpha: 0 });
      } else if (from && open) {
        const right = ROOMS.findIndex((r) => r.id === open) > ROOMS.findIndex((r) => r.id === from);
        gsap.set(old, { clipPath: "none", zIndex: 1 });
        tl.set(next, { autoAlpha: 1, zIndex: 2 })
          .fromTo(next, { clipPath: right ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.95, ease }, 0)
          .fromTo(next!.querySelector(".pic"), { xPercent: right ? 14 : -14, scale: 1 }, { xPercent: 0, duration: 0.95, ease }, 0)
          .to(old!.querySelector(".pic"), { xPercent: right ? -9 : 9, duration: 0.95, ease }, 0)
          .set(old, { autoAlpha: 0 })
          .set(old!.querySelector(".pic"), { xPercent: 0 });
      }
      void waitFor(next?.querySelector("img")).then(() => {
        if (run.current !== tl) return;
        tl.call(() => setThere(open), [], open ? 0.45 : 0).play();
      });
    },
    { dependencies: [open], scope: stage },
  );

  // the picture leans a little towards the pointer
  useGSAP(
    (_, contextSafe) => {
      const box = stage.current;
      if (!box || prefersReduced() || !contextSafe || window.matchMedia("(pointer: coarse)").matches) return;
      const pan = box.querySelector(".pan");
      const x = gsap.quickTo(pan, "xPercent", { duration: 1.1, ease: "power2.out" });
      const y = gsap.quickTo(pan, "yPercent", { duration: 1.1, ease: "power2.out" });
      const move = contextSafe((e: PointerEvent) => {
        const r = box.getBoundingClientRect();
        x(((e.clientX - r.left) / r.width - 0.5) * -2.4);
        y(((e.clientY - r.top) / r.height - 0.5) * -1.6);
      });
      box.addEventListener("pointermove", move);
      return () => box.removeEventListener("pointermove", move);
    },
    { scope: stage },
  );

  return (
    <section id="explorer" aria-label={`Floor ${floor}`} className="relative flex flex-col bg-slate md:h-screen-s md:min-h-[680px] md:flex-row md:overflow-hidden">
      <div ref={stage} className="relative h-[54svh] overflow-hidden bg-slate md:h-auto md:flex-1">
        <div className="shell pointer-events-none absolute inset-x-0 top-4 z-30 flex md:top-6"><BackToTower /></div>
        <div ref={plan} className={`absolute left-1/2 top-1/2 aspect-[16/9] w-[128%] -translate-x-1/2 -translate-y-1/2 md:mt-6 md:w-[min(95%,150vh)]`}>
          <Image key={roomPicture("plan", floor).image} src={roomPicture("plan", floor).image} alt="The home with the walls cut open: one furnished home around the lifts, with a terrace on all sides" fill priority sizes="(max-width: 768px) 128vw, 78vw" />
          {ROOMS.map((r) => (
            <button key={r.id} type="button" onClick={() => go(r.id)} onPointerEnter={() => soon(r.id)} onFocus={() => soon(r.id)} style={planSpot(r, floor)} className="tag group absolute grid min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 place-items-center max-md:hidden">
              <span className="glass whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors duration-300 group-hover:bg-lamp group-hover:text-ink lg:text-[14px]">{r.name}</span>
            </button>
          ))}
        </div>
        <div className="pan pointer-events-none absolute -inset-[2.5%]">
          {ROOMS.filter((r) => wanted.includes(r.id)).map((r) => (
            <div key={r.id} data-room={r.id} aria-hidden={r.id !== open} className="invisible absolute inset-0 overflow-hidden bg-deep">
              <div className="pic absolute inset-0">
                <Image src={roomPicture(r.id, floor).image} alt={`${r.name} on floor ${floor}`} fill sizes="(max-width: 768px) 170vw, 80vw" className="object-cover" style={{ objectPosition: roomPicture(r.id, floor).focus }} />
                {r.id === "great-room" && r.id === open && (
                  <Image src={roomPicture("great-room-sunset", floor).image} alt={evening ? "Great Room at sunset" : ""} fill loading="eager" sizes="(max-width: 768px) 170vw, 80vw" className={`object-cover object-[60%_50%] transition-opacity duration-[1400ms] ${evening ? "opacity-100" : "opacity-0"}`} />
                )}
              </div>
            </div>
          ))}
        </div>
        <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1/2 bg-gradient-to-t from-deep/90 via-deep/40 to-transparent transition-opacity duration-700 max-md:hidden ${words ? "opacity-100" : "opacity-0"}`} />
        <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-[150px] bg-gradient-to-b from-slate/75 to-transparent transition-opacity duration-700 ${words ? "opacity-100" : "opacity-0"}`} />
        {!room && <p className="pointer-events-none absolute inset-x-0 bottom-5 text-center text-lamp max-md:hidden">Lake side: great room, dining room and master suite</p>}
        <div className="shell pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-6 pb-4 max-md:hidden md:pb-12">
          {words && (
            <div aria-live="polite" key={words.id} className="swap max-w-[600px]">
              <h1 className="t-xl">{words.name}</h1>
              <p className="lead mt-2">{placeText(words.id, floor).text}</p>
              {words.id === "great-room" && <button type="button" aria-pressed={evening} onClick={() => setEvening(!evening)} className="link pointer-events-auto mt-2">{evening ? "Back to daylight" : "See it at sunset"}</button>}
            </div>
          )}
          {words && (
            <div className="pointer-events-auto ml-auto flex gap-2">
              {([["Previous room", -1, "M12.5 4 6.5 10l6 6"], ["Next room", 1, "m7.5 4 6 6-6 6"]] as const).map(([label, by, d]) => (
                <button key={label} type="button" aria-label={label} onClick={() => step(by)} className="glass grid size-[52px] place-items-center rounded-full transition-colors duration-300 hover:bg-lamp hover:text-ink">
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5"><path d={d} /></svg>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <aside aria-label={`Rooms on floor ${floor}`} className="relative z-10 flex flex-col gap-3 bg-slate px-5 pb-8 pt-6 md:w-[344px] md:overflow-y-auto md:px-8 md:pb-5 md:pt-8">
        {room ? (
          <>
            <div className="md:hidden" aria-live="polite">
              <h2 className="t-lg">{room.name}</h2>
              <p className="mt-2 min-h-[3em]">{placeText(room.id, floor).text}</p>
              {room.id === "great-room" && <button type="button" aria-pressed={evening} onClick={() => setEvening(!evening)} className="link">{evening ? "Back to daylight" : "See it at sunset"}</button>}
            </div>
            <button type="button" className="link self-start text-[15px]" onClick={() => go(null)}>Back to the whole floor</button>
          </>
        ) : (
          <div>
            <h1 className="t-xl">Floor {floor}</h1>
            <p className="mt-2 text-[15px] text-mist md:text-base">{homeLead(floor)}</p>
            {floorNote(floor) && <p className="mt-2 text-[14px] text-mist">{floorNote(floor)}</p>}
          </div>
        )}
        <div className={room ? "max-md:mx-auto max-md:w-[78%]" : "hidden"}>
          {turned && lake}
          <MiniPlan room={open} onPick={go} lakeUp={turned} floor={floor} />
          {!turned && lake}
        </div>
        <ul className="grid max-md:grid-cols-2 max-md:gap-x-5">
          {ROOMS.map((r) => (
            <li key={r.id}>
              <button type="button" aria-pressed={r.id === open} onClick={() => go(r.id)} onPointerEnter={() => soon(r.id)} onFocus={() => soon(r.id)} className={`relative flex min-h-12 w-full items-center justify-between gap-2 border-b border-line text-left text-[15px] transition-[padding] duration-500 ease-soft md:min-h-[min(40px,4.6vh)] md:text-base ${r.id === open ? "pl-[18px] font-semibold" : "hover:pl-2"}`}>
                <span aria-hidden="true" className={`absolute left-0 size-[9px] rounded-full bg-lamp transition-transform duration-500 ease-soft ${r.id === open ? "scale-100" : "scale-0"}`} />
                <span>{r.name}</span>
                <span className="shrink-0 text-[13px] font-normal text-mist md:text-[14px]">{r.area} m²</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-3 pt-2 text-[15px]">
          <PriceButton floor={floor} className="link text-lamp" />
          <PageLink href={`/visit?floor=${floor}`} className="link shrink-0">Book a visit</PageLink>
        </div>
      </aside>
    </section>
  );
}
