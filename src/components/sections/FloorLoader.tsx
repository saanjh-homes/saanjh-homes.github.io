"use client";
import { useEffect, useState } from "react";
import { GROUPS, groupOf } from "@/data/floors";
import { journey } from "@/lib/journey";
import { tour } from "@/lib/tour";
import { Rising } from "@/components/ui/Rising";

/** so long takes the dark ground to come, milliseconds. The same number stands in globals.css (.floor-loader) */
const COVER = 460;
/** the 3D part of the homepage itself comes first, then the rooms of this floor */
const FIRST = 0.3;
const part = () => {
  const s = journey.get();
  return s.ready ? FIRST + (1 - FIRST) * s.part : FIRST * tour.get().loading;
};
const there = () => journey.get().open && !journey.get().next;

/**
 * Between the tower and an opened floor (Jay, 31 December 2026: a loader in place of the flight). Dark ground comes over the page, the tower draws itself with the chosen floor in lamp light,
 * and through this floor one looks straight into the home. Behind the ground everything is loaded and drawn once, so nothing is left to do when it goes.
 */
export function FloorLoader({ onBack }: { onBack: () => void }) {
  const run = journey.use((s) => s.loads);
  const [over, setOver] = useState(0);
  const on = journey.use((s) => s.scene === "floor" && (!s.shown || s.next > 0));
  useEffect(() => {
    if (!run) return;
    const id = window.setTimeout(() => (on ? journey.set({ covered: true }) : setOver(run)), on ? COVER : 1500);
    return () => {
      window.clearTimeout(id);
      if (on) journey.set({ covered: false });
    };
  }, [on, run]);
  if (!run || over === run) return null;
  return <Ground key={run} on={on} onBack={onBack} />;
}

function Ground({ on, onBack }: { on: boolean; onBack: () => void }) {
  // the floor stays the same while the loader goes, also when the visitor went back to the tower
  const [floor] = useState(() => journey.get().next || journey.get().floor);
  const open = journey.use((s) => s.shown && !s.next);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), 1600);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <div data-loader={on ? "on" : "off"} inert={!on} className={`floor-loader fixed inset-0 z-[70] touch-none text-stone ${on ? "" : `pointer-events-none ${open ? "opens" : "goes"}`}`}>
      <div aria-hidden="true" className="floor-ground absolute inset-0 bg-slate" />
      <Rising at="centre" floor={floor} pace={2} progress={part} done={there} onRisen={() => journey.set({ shown: true, next: 0 })} />
      <div className="floor-words shell absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 pb-6 md:pb-9">
        <p role="status" className="flex items-baseline gap-3">
          <span className="sr-only">Opening floor</span>
          <span className="font-display text-[clamp(4.2rem,8.4vw,8rem)] leading-[0.8] tabular-nums text-lamp">{floor}</span>
          <span className="text-[15px] text-mist">{GROUPS[groupOf(floor)].name}</span>
        </p>
        <button type="button" onClick={onBack} className={`ghost transition-opacity! duration-700 ${slow ? "opacity-100" : "pointer-events-none opacity-0"}`}>Back to the tower</button>
      </div>
    </div>
  );
}
