"use client";
import { useEffect, useState } from "react";
import { journey, waits } from "@/lib/journey";
import { tour } from "@/lib/tour";
import { ui } from "@/lib/director";
import { Rising } from "@/components/ui/Rising";

/** the 3D home itself comes first, then the pictures of the flight and its first drawing */
const HOME = 0.3;
const done = () => {
  const { ready, part } = journey.get();
  return ready ? HOME + (1 - HOME) * part : HOME * tour.get().loading;
};

/**
 * In front of the tower until the flight is ready: at the first visit to "Choose a floor", and later when somebody clicks faster than his computer can follow.
 * The flight then runs from beginning to end without a stop. A computer that is quick enough never shows it.
 */
export function FlightLoader() {
  const webgl = tour.use((s) => s.webgl);
  const on = journey.use((s) => (s.choosing && !s.once && !s.scene) || waits(s)) && webgl;
  const floor = ui.use((s) => s.floor);
  const [stays, setStays] = useState(false);
  // it comes after a moment, so that nothing flashes, and leaves softly
  useEffect(() => {
    const id = window.setTimeout(() => setStays(on), on ? 220 : 700);
    return () => window.clearTimeout(id);
  }, [on]);
  const seen = on && stays;
  return (
    <div data-loader={seen ? "on" : "off"} className={`pointer-events-none absolute inset-0 z-10 flex items-end justify-center pb-[46vh] transition-opacity duration-700 wide:pb-[9vh] short:pb-4 ${seen ? "opacity-100" : "opacity-0"}`}>
      {stays && <Card floor={floor} on={on} />}
    </div>
  );
}

function Card({ floor, on }: { floor: number; on: boolean }) {
  // never backwards, also when the visitor moves on to another floor, and never quite still: some steps take seconds on a slow computer
  const [part, setPart] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setPart((p) => (p < done() * 100 ? Math.min(done() * 100, p + 7) : p < done() * 100 + 14 ? p + 0.4 : p)), 100);
    return () => window.clearInterval(id);
  }, [on]);
  const full = on ? Math.min(99, Math.round(part)) : 100;
  return (
    <div className="glass flex w-[272px] items-center gap-4 rounded-[24px] py-3 pl-4 pr-5 text-stone">
      <div aria-hidden="true" className="relative h-[84px] w-[34px] shrink-0">
        {/* the drawing keeps room for itself: 58 % of its height is the tower */}
        <Rising at="centre" floor={floor} progress={done} done={false} className="left-1/2! top-1/2! h-[138px]! w-[120px]! -translate-x-1/2 -translate-y-1/2" />
      </div>
      <div className="grow">
        <p role="status" className="text-[15px] font-semibold leading-snug">Getting your flight ready</p>
        <div aria-hidden="true" className="mt-2 flex items-center gap-3">
          <span className="h-[2px] grow overflow-hidden rounded-full bg-stone/20">
            <span className="block h-full origin-left bg-lamp transition-transform duration-300" style={{ transform: `scaleX(${full / 100})` }} />
          </span>
          <span className="w-8 text-right text-[13px] tabular-nums text-mist">{full}%</span>
        </div>
      </div>
    </div>
  );
}
