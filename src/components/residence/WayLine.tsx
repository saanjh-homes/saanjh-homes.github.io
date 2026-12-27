"use client";
import { useEffect, useRef } from "react";
import { placeText } from "@/data/rooms";
import { gsap, useGSAP } from "@/lib/gsap";
import type { Stop } from "@/webgl/world/path";

/** The whole walk as one fine line. The marks are the rooms: a click goes there, the light shows how far you are. */
export function WayLine({ stops, now, progress, onPick, on }: { stops: Stop[]; now: string; progress: () => number; onPick: (s: Stop) => void; on: boolean }) {
  const bar = useRef<HTMLSpanElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const read = useRef(progress);
  useEffect(() => {
    read.current = progress;
  });
  useGSAP(() => {
    const move = () => {
      const p = Math.min(1, Math.max(0, read.current()));
      if (bar.current) bar.current.style.transform = `scaleX(${p.toFixed(4)})`;
      if (head.current && line.current) head.current.style.transform = `translateX(${(p * line.current.clientWidth).toFixed(1)}px)`;
    };
    gsap.ticker.add(move);
    return () => gsap.ticker.remove(move);
  }, []);
  return (
    <div role="group" aria-label="Rooms on the walk" inert={!on} className={`transition-[opacity,transform] duration-700 ease-soft ${on ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}>
      <div ref={line} className="relative h-9">
        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-stone/30" />
        <span ref={bar} aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px origin-left scale-x-0 bg-lamp" />
        {stops.map((s) => {
          const here = s.id === now;
          const name = placeText(s.id).name;
          return (
            <button key={s.id} type="button" aria-current={here || undefined} aria-label={`Walk on from: ${name}`} onClick={() => onPick(s)} style={{ left: `${s.at * 100}%` }} className="group absolute top-0 grid h-9 w-6 -translate-x-1/2 place-items-center">
              <span className={`size-[7px] rounded-full transition-[background-color,scale] duration-500 ${here ? "scale-0" : "bg-stone/75 group-hover:scale-150 group-hover:bg-lamp"}`} />
              <span aria-hidden="true" className={`glass pointer-events-none absolute bottom-[calc(100%-2px)] whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold opacity-0 transition-[opacity,translate] duration-300 group-hover:-translate-y-0.5 group-hover:opacity-100 group-focus-visible:opacity-100 ${s.at < 0.06 ? "left-0" : s.at > 0.94 ? "right-0" : ""}`}>{name}</span>
            </button>
          );
        })}
        <span ref={head} aria-hidden="true" className="absolute left-0 top-1/2"><span className="absolute -left-[6px] -top-[6px] size-3 rounded-full bg-lamp shadow-[0_0_0_4px_rgb(255_194_122/0.18),0_0_18px_2px_rgb(255_194_122/0.5)]" /></span>
      </div>
    </div>
  );
}
