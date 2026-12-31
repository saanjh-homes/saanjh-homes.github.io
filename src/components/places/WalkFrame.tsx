"use client";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import type { PlaceKey, Stop } from "@/data/explore";
import { file } from "@/lib/file";
import { gsap } from "@/lib/gsap";
import { InOnePiece } from "@/components/ui/InOnePiece";
import { RevealText, Words } from "@/components/ui/Reveal";
import { Steps } from "@/components/ui/Steps";
import type { usePlaceWalk } from "./usePlaceWalk";

type Props = {
  id: string;
  place: PlaceKey;
  label: string;
  stops: Stop[];
  walk: Pick<ReturnType<typeof usePlaceWalk>, "hand" | "ready" | "stop" | "begun" | "leap" | "progress" | "loaded">;
  section: RefObject<HTMLElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  /** the visitor looks at one thing more closely: the words of the walk make room */
  away?: boolean;
  /** a button under the words of one stop */
  more?: { at: string; node: ReactNode };
  onGrab?: () => void;
  /** lies between the picture and the words */
  over?: ReactNode;
  children?: ReactNode;
};

/** from this shape of the screen on the walk starts with its wide camera */
const WIDE: Partial<Record<PlaceKey, string>> = { parking: "11/10", "step-garden": "4/5" };

/** What every walk through a place has: the finished picture, the 3D picture over it, the words, and the line with the stops. */
export function WalkFrame({ id, place, label, stops, walk, section, canvas, away = false, more, onGrab, over, children }: Props) {
  const { hand, ready, stop, begun, leap, progress, loaded } = walk;
  const s = stops.find((q) => q.id === stop) ?? stops[0];
  const start = stop === stops[0].id;
  const first = start && !begun && !away;
  // the frame round the section: a pinned section is moved into another box, React may only take away what stands where it put it
  return (
    <div>
      <InOnePiece id={id} />
      <section ref={section} id={id} data-clear aria-label={label} className="relative h-screen-s min-h-[20rem] overflow-hidden bg-slate text-stone">
        <picture>
          {/* the same limits as in the walks, or picture and 3D do not match: `lying` in PlaceWorld.ts, parkingCourse(), choose() in PictureWorld.ts */}
          {place === "parking" && <source media="(min-aspect-ratio: 39/20) and (max-height: 559px)" srcSet={file("/img/model/parking-long.avif")} />}
          <source media={`(min-aspect-ratio: ${WIDE[place] ?? "1/1"})`} srcSet={file(`/img/model/${place}-wide.avif`)} />
          <img src={file(`/img/model/${place}-tall.avif`)} alt={stops[0].alt} fetchPriority="high" draggable={false} className="absolute inset-0 size-full object-cover" />
        </picture>
        <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 size-full transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`} />
        <div
          {...hand}
          onPointerDown={(e) => {
            hand.onPointerDown(e);
            onGrab?.();
          }}
          className="absolute inset-0 cursor-grab touch-pan-y select-none active:cursor-grabbing"
        />
        {over}
        {/* on wide screens the words stand at the left: the shade leaves the right side of the place clear */}
        <div aria-hidden="true" className={`scrim [@media(max-height:480px)]:h-full md:[mask-image:linear-gradient(to_right,#000_48%,rgb(0_0_0/0.28)_82%)] transition-opacity duration-1000 ${first ? "opacity-45" : ""}`} />

        {/* a phone held sideways: the words reach up into the bright sky, so they get a shade from their own side */}
        <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 left-0 hidden w-[72%] bg-gradient-to-r from-slate/80 via-slate/55 to-transparent transition-opacity duration-700 [@media(max-height:480px)]:block ${away ? "opacity-0" : ""}`} />

        {/* the first screen: the words stand at the top, the place itself stays free */}
        <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 h-[46%] bg-gradient-to-b from-slate/75 via-slate/40 to-transparent transition-opacity duration-700 ${first ? "" : "opacity-0"}`} />
        <div aria-hidden={!first} className={`shell pointer-events-none absolute inset-x-0 top-0 pt-[88px] transition-[opacity,visibility] duration-700 md:pt-[104px] ${first ? "" : "invisible opacity-0"}`}>
          <RevealText as="h1" now className="t-xl">{stops[0].title}</RevealText>
          <RevealText now delay={0.2} className="lead mt-2 max-w-[48ch] md:mt-3">{stops[0].text}</RevealText>
        </div>

        {/* on the way */}
        <div className={`shell pointer-events-none absolute inset-x-0 bottom-0 flex flex-col pb-5 transition-[opacity,visibility] duration-500 md:pb-8 ${away ? "invisible opacity-0" : ""}`}>
          <div aria-live="polite" className="max-w-[560px] md:max-w-[min(560px,46vw)]">
            {!start && (
              <>
                <Words as="h2" text={s.title} className="t-lg" />
                <Words text={s.text} delay={0.12} className="lead mt-2" />
              </>
            )}
          </div>
          {more && (
            <div className={`grid transition-[grid-template-rows,opacity] duration-700 ease-soft ${stop === more.at ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
              <div className="overflow-hidden" inert={stop !== more.at}>{more.node}</div>
            </div>
          )}
          <Steps items={stops} now={stop} progress={progress} onPick={(i) => leap(stops[i].id)} label="Stops of the walk" className="pointer-events-auto mt-5 md:mt-7 md:max-w-[760px]" />
        </div>
        <Loading on={!ready} loaded={loaded} />
        {children}
        <noscript>
          <style>{`#${id} canvas{display:none}`}</style>
        </noscript>
      </section>
    </div>
  );
}

/** a thin line that fills while the files arrive. The finished picture stands behind it, so nothing is hidden */
function Loading({ on, loaded }: { on: boolean; loaded: () => number }) {
  const line = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!on) return;
    const move = () => void (line.current && (line.current.style.transform = `scaleX(${loaded().toFixed(3)})`));
    gsap.ticker.add(move);
    return () => gsap.ticker.remove(move);
  }, [loaded, on]);
  return (
    <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 h-0.5 overflow-hidden transition-opacity delay-300 duration-700 ${on ? "opacity-100" : "opacity-0"}`}>
      <span ref={line} className="absolute inset-0 origin-left bg-lamp transition-transform duration-500" style={{ transform: "scaleX(0)" }} />
    </span>
  );
}
