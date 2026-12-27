"use client";
import { useEffect, useRef } from "react";
import { findExactPlace, loadWeather, ui } from "@/lib/director";
import { gsap, prefersReduced, useGSAP } from "@/lib/gsap";
import { SunPath } from "@/components/ui/SunPath";

function Choice({ title, text, on, round = true, onClick }: { title: string; text: string; on: boolean; round?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="flex w-full items-start gap-3.5 border-b border-line py-3.5 text-left">
      <span aria-hidden="true" className={`mt-[3px] size-[18px] shrink-0 border-lamp transition-[border-width] duration-300 ${round ? "rounded-full" : "rounded-[3px]"} ${on ? "border-[6px]" : "border-[1.5px] !border-mist/70"}`} />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-[15px] text-mist">{text}</span>
      </span>
    </button>
  );
}

export function WeatherPanel() {
  const { report, minute, asking, refused, calm } = ui.use((s) => s);
  const box = useRef<HTMLElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const shut = () => ui.set({ panel: false });

  useGSAP(() => {
    if (!prefersReduced()) gsap.from(box.current, { y: 40, opacity: 0, duration: 0.55 });
  });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === "Escape" && shut();
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && shut();
    document.addEventListener("keydown", key);
    const id = window.setTimeout(() => document.addEventListener("pointerdown", away), 50);
    return () => {
      clearTimeout(id);
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", away);
      before?.focus({ preventScroll: true });
    };
  }, []);

  const place = report.city ? `in ${report.city}` : "at your location";
  const facts = [minute, report.temp !== null && `${Math.round(report.temp)} °C`, report.live && `wind ${Math.round(report.wind)} km/h`].filter(Boolean).join(", ");
  return (
    <section ref={box} role="dialog" aria-labelledby="weather-title" className="absolute inset-x-0 bottom-0 z-20 flex max-h-full flex-col gap-3.5 glass glass-deep overflow-y-auto rounded-t-[28px] px-6 pb-6 pt-6 text-stone wide:inset-x-auto wide:bottom-8 wide:right-[max(1.25rem,5vw)] wide:w-[420px] wide:rounded-[28px] wide:px-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="weather-title" className="t-lg">{report.live ? `${report.label} ${place}` : report.city}</h2>
          <p className="mt-1.5 text-mist">{facts}</p>
        </div>
        <button ref={close} type="button" aria-label="Close" onClick={shut} className="-mr-2 -mt-1.5 grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-300 hover:bg-stone/10">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m4 4 12 12M16 4 4 16" /></svg>
        </button>
      </div>
      <SunPath width={340} height={58} className="max-w-full" />
      <div>
        <Choice title="My approximate city" text="From your internet connection. Nothing to allow." on={report.from !== "exact"} onClick={() => void loadWeather()} />
        <Choice title={asking ? "Asking your browser…" : "My exact location"} text={refused ? "Your browser did not share it. You can allow it in the browser settings." : "Your browser will ask you first."} on={report.from === "exact"} onClick={findExactPlace} />
        <Choice title="Calm view" text="Less movement and no lightning." on={calm} round={false} onClick={() => ui.set({ calm: !calm })} />
      </div>
      {!report.live && ui.get().known && <p className="text-[15px] text-lamp">Live weather does not answer at the moment. You see a clear day in Geneva.</p>}
      <p className="text-[15px] text-mist">Your location is used for the weather only. We do not store it.</p>
    </section>
  );
}
