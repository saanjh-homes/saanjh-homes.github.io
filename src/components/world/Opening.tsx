"use client";
import { useState } from "react";
import { Rising } from "@/components/ui/Rising";
import { tour } from "@/lib/tour";

/** Stands in front of a 3D view of the homepage until it is there: the tower draws itself, then the view opens. */
export function Opening({ ready, text }: { ready: boolean; text: string }) {
  const floor = tour.use((s) => s.floor);
  const [open, setOpen] = useState(false);
  // a view that was ready before the visitor came needs no loader at all
  const away = ready && open;
  return (
    <div className={`pointer-events-none absolute inset-0 bg-slate transition-opacity duration-[1300ms] ${away ? "opacity-0" : "opacity-100"}`}>
      <Rising at="centre" floor={floor} progress={() => tour.get().loading} done={ready} onRisen={() => setOpen(true)} />
      <p role="status" className="absolute inset-x-0 bottom-[14%] text-center text-[15px] text-mist">{away ? "" : text}</p>
    </div>
  );
}
