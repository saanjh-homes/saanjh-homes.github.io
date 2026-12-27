"use client";
import { ui } from "@/lib/director";

/** Soft shading behind the words, in the colour of the light. Left on wide screens, below on phones. */
export function Shade() {
  const tone = ui.use((s) => s.tone);
  const mode = ui.use((s) => s.mode);
  const part = ui.use((s) => s.part);
  const night = part === "Night" || part === "Blue hour" || mode === "fog" || mode === "weather";
  const layer = (rgb: string, a: number, b: number, t: number, on: boolean) => (
    <div key={rgb} className={`absolute inset-0 transition-opacity duration-[1100ms] ${on ? "opacity-100" : "opacity-0"}`}>
      <div className="absolute inset-0 narrow:hidden" style={{ background: `linear-gradient(90deg, rgba(${rgb},${a}) 0%, rgba(${rgb},${(a * 0.7).toFixed(2)}) 26%, rgba(${rgb},0) 52%)` }} />
      <div className="absolute inset-x-0 bottom-0 h-[170px] narrow:hidden" style={{ background: `linear-gradient(0deg, rgba(${rgb},${b}) 20%, rgba(${rgb},0))` }} />
      <div className={`absolute inset-x-0 bottom-0 h-[62%] transition-opacity duration-1000 wide:hidden ${mode === "fog" ? "opacity-0" : ""}`} style={{ background: `linear-gradient(0deg, rgba(${rgb},.95) 34%, rgba(${rgb},.72) 62%, rgba(${rgb},0))` }} />
      {/* in the fog the words stand above, so that the garden stays free for the finger */}
      <div className={`absolute inset-x-0 top-0 h-[58%] transition-opacity duration-1000 wide:hidden ${mode === "fog" ? "" : "opacity-0"}`} style={{ background: `linear-gradient(180deg, rgba(${rgb},.86) 45%, rgba(${rgb},0))` }} />
      {t > 0 && <div className="absolute inset-x-0 top-0 h-[150px]" style={{ background: `linear-gradient(180deg, rgba(${rgb},${t}), rgba(${rgb},0))` }} />}
    </div>
  );
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {layer("42,51,64", 0.7, 0.7, 0.6, tone === "light" && !night)}
      {layer("24,30,40", 0.6, 0.66, 0.58, tone === "light" && night)}
      {layer("226,231,238", 0.66, 0.74, 0.3, tone === "dark")}
    </div>
  );
}
