"use client";
import Image from "next/image";
import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { GROUPS } from "@/data/floors";
import { director, ui } from "@/lib/director";
import { journey } from "@/lib/journey";
import { gsap, useGSAP } from "@/lib/gsap";
import { glideInto, placeScroll } from "@/lib/scroll";
import { floorEdge, floorReader } from "@/webgl/camera";
import { SceneSection } from "@/components/scene/SceneSection";
import { RevealText } from "@/components/ui/Reveal";
import { PriceButton } from "@/components/contact/PriceButton";
import { FlightLoader } from "./FlightLoader";
import { OpenButton, OpenedFloor, openFloor } from "./OpenedFloor";

const at = (floor: number) => (floor - 1) / 39;

export function ChooseFloor() {
  const floor = ui.use((s) => s.floor);
  const group = ui.use((s) => s.group);
  const tag = useRef<HTMLDivElement>(null);
  const read = useRef<((x: number, y: number) => number) | null>(null);
  const now = GROUPS[group];
  const open = journey.use((s) => s.floor > 0);

  useEffect(() => {
    let alive = true;
    let come = false;
    // the floor numbers and the 3D home are only needed once the section comes near. The home needs some seconds, on a slow computer ten: it starts while the visitor still looks at the weather
    const io = new IntersectionObserver(
      ([e]) => {
        journey.set({ near: e.isIntersecting });
        if (!e.isIntersecting || come) return;
        come = true;
        window.setTimeout(() => alive && journey.set({ wanted: true }), 900);
        floorReader().then((r) => alive && (read.current = r)).catch(() => undefined);
      },
      { rootMargin: "250% 0px" },
    );
    const here = new IntersectionObserver(([e]) => journey.set({ choosing: e.intersectionRatio > 0.6 }), { threshold: 0.6 });
    const el = document.getElementById("floors");
    if (el) [io, here].forEach((o) => o.observe(el));
    return () => {
      alive = false;
      io.disconnect();
      here.disconnect();
      journey.set({ choosing: false, near: false });
    };
  }, []);

  // the label glides along the edge of the tower
  useGSAP(() => {
    let y = -1;
    const place = () => {
      const el = tag.current;
      const s = ui.get();
      if (!el) return;
      const on = s.mode === "floors" && s.webgl && !!director.scene && !journey.get().floor;
      el.style.opacity = on ? "1" : "0";
      if (!on) return void (y = -1);
      const stage = director.scene!.renderer.domElement;
      const [ex, ey] = director.scene!.toScreen(floorEdge(s.floor));
      const [tx, ty] = [ex * stage.clientWidth, ey * stage.clientHeight];
      y = y < 0 ? ty : y + (ty - y) * 0.16;
      el.style.transform = `translate3d(${tx.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    };
    gsap.ticker.add(place);
    return () => gsap.ticker.remove(place);
  });

  // a click, not a press: a finger that only wants to scroll also starts on the tower
  const point = (e: PointerEvent<HTMLElement> | MouseEvent<HTMLElement>, choose: boolean) => {
    const scene = director.scene;
    if (!scene || !read.current || (!choose && (e as PointerEvent).pointerType !== "mouse")) return;
    const r = scene.renderer.domElement.getBoundingClientRect();
    const f = (e.target as HTMLElement).closest("button, a, input") ? 0 : read.current(...scene.pictureAt((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height));
    e.currentTarget.style.cursor = f ? "pointer" : "";
    if (choose && f) {
      director.setHoverFloor(0);
      director.setScrollFloor(f);
      openFloor(f);
    } else if (!choose) director.setHoverFloor(f);
  };
  const slide = (f: number) => {
    director.setScrollFloor(f);
    placeScroll("floors", at(f));
  };

  return (
    <SceneSection id="floors" mode="floors" label="Choose a floor" pin={4} stops="0 1" onProgress={(p) => director.setScrollFloor(1 + p * 39)}>
      <div className={`shell flex h-full flex-col justify-end pb-5 transition-opacity duration-500 ${open ? "pointer-events-none opacity-0" : ""} wide:flex-row wide:items-center wide:justify-between wide:pb-0 wide:pt-[72px] short:pt-0`} inert={open} onPointerMove={(e) => point(e, false)} onClick={(e) => point(e, true)} onPointerLeave={() => director.setHoverFloor(0)}>
        <div className="flex max-w-[400px] flex-col gap-3 wide:w-[29vw]">
          <RevealText as="h2" className="t-xl narrow:sr-only short:sr-only">Choose a floor</RevealText>
          <div className="relative hidden aspect-[16/10] w-full overflow-hidden rounded-[22px] bg-deep tall:block">
            {GROUPS.map((g, i) => (
              <Image key={g.name} src={g.image} alt={i === group ? `Terraces of the ${g.name}, floors ${g.from} to ${g.to}` : ""} fill sizes="420px" className={`object-cover transition-[opacity,scale] duration-700 ease-soft ${i === group ? "scale-100 opacity-100" : "scale-[1.05] opacity-0"}`} />
            ))}
          </div>
          <div aria-live="polite">
            <p className="t-md text-lamp">{now.name}</p>
            <p className="mt-1 min-h-[3em]">{now.text}</p>
          </div>
          <p className="text-[14px] text-mist">One home on each floor. {now.size}.</p>
          <label className="flex items-center gap-4">
            <span className="w-[74px] shrink-0 font-semibold">Floor {floor}</span>
            <input type="range" min={1} max={40} step={1} value={floor} onChange={(e) => slide(Number(e.target.value))} aria-valuetext={`Floor ${floor}, ${now.name}`} className="range" />
          </label>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <OpenButton floor={floor} />
            <PriceButton floor={floor} className="link text-[15px] narrow:mx-auto" />
          </div>
        </div>
        <ol className="glass hidden w-[min(256px,28vw)] flex-col-reverse gap-0.5 rounded-[26px] p-2 wide:flex">
          {GROUPS.map((g, i) => {
            const on = i === group;
            return (
              <li key={g.name}>
                <button
                  type="button"
                  aria-pressed={on}
                  onPointerEnter={() => director.setHoverFloor(g.from + 2)}
                  onPointerLeave={() => director.setHoverFloor(0)}
                  onClick={() => {
                    director.setHoverFloor(0);
                    glideInto("floors", at(g.from + 2));
                  }}
                  className={`group relative flex h-[min(52px,7.6vh)] w-full items-center gap-3 rounded-[18px] px-3.5 text-left text-[15px] transition-colors duration-500 short:px-3 short:text-[13px] ${on ? "bg-stone font-semibold text-ink" : "hover:bg-stone/8"}`}
                >
                  <span aria-hidden="true" className={`h-px shrink-0 transition-[width,background-color] duration-500 ease-soft ${on ? "w-5 bg-ink" : "w-2 bg-stone/50 group-hover:w-4 group-hover:bg-lamp"}`} />
                  <span className="grow">{g.name}</span>
                  <span className={`text-[13px] ${on ? "" : "text-mist"}`}>{g.from} to {g.to}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <FlightLoader />
      <OpenedFloor />
      {/* on a phone short and small: the arrow buttons stand right beside it */}
      <div ref={tag} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 opacity-0 transition-opacity duration-700 short:hidden">
        <div className="flex -translate-y-1/2 items-center gap-1.5 text-lamp sm:gap-2.5">
          <span className="block h-px w-3 bg-lamp sm:w-8 wide:w-12" />
          <span className="whitespace-nowrap font-display text-[20px] leading-none sm:text-[24px] wide:text-[28px]">{floor}</span>
        </div>
      </div>
    </SceneSection>
  );
}
