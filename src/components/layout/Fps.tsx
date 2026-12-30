"use client";
import { Suspense, lazy, useEffect } from "react";
import { meter, readMeter, switchMeter } from "@/lib/fps";

// loaded only when it is switched on, so it costs a visitor nothing
const FpsMeter = lazy(() => import("./FpsMeter"));

/** Holds the place for the FPS meter: http://localhost:3000/?fps */
export function Fps() {
  const on = meter.use((s) => s.on);
  useEffect(() => {
    readMeter();
    if (process.env.NODE_ENV === "production") return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "F" || !e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("input, textarea, select")) return;
      switchMeter(!meter.get().on);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return on ? <Suspense fallback={null}><FpsMeter /></Suspense> : null;
}
