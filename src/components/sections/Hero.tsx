"use client";
import { findExactPlace, ui, weatherText } from "@/lib/director";
import { sunAt } from "@/lib/sun";
import { PageLink } from "@/components/layout/Curtain";
import { SceneSection } from "@/components/scene/SceneSection";
import { Reveal, RevealText } from "@/components/ui/Reveal";
import { WeatherIcon } from "@/components/ui/WeatherIcon";
import { SkyControl } from "@/components/world/SkyControl";
import { homeLink, tour } from "@/lib/tour";
import { WeatherPanel } from "./WeatherPanel";

function WeatherLine() {
  const { report, known, minute, sunset, refused, asking } = ui.use((s) => s);
  const dark = known && !sunset && report.kind === "clear" && minute !== "" && sunAt(new Date(), report.lat, report.lon).alt < -1;
  const own = tour.use((s) => s.light !== "auto" || s.weather !== "auto");
  const text = !known ? "Looking up your weather" : sunset ? "Saanjh at sunset" : weatherText(report, minute);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[15px] wide:flex-nowrap">
      <div className="flex min-w-0 items-center gap-3 wide:gap-6">
        <button type="button" onClick={() => ui.set({ panel: true })} aria-haspopup="dialog" className="flex min-h-11 items-center gap-2.5 text-left">
          <WeatherIcon kind={sunset || !known ? "clear" : dark ? "moon" : report.kind} />
          <span>{text}</span>
          <span className="sr-only">, open weather and location</span>
        </button>
        {known && report.from !== "exact" && (
          <button type="button" className="link text-[14px] max-lg:hidden" onClick={refused ? () => ui.set({ panel: true }) : findExactPlace}>
            {asking ? "Asking your browser…" : "Use my exact location"}
          </button>
        )}
      </div>
      <div className="flex items-center gap-2 narrow:w-full narrow:justify-between">
        <button
          type="button"
          aria-pressed={sunset}
          className="glass flex min-h-[52px] items-center gap-2.5 whitespace-nowrap rounded-full px-5 text-[14px] font-semibold text-stone transition-colors duration-500 hover:bg-line/70"
          onClick={() => {
            if (own) tour.set({ light: "auto", weather: "auto" });
            ui.set({ sunset: !sunset });
          }}
        >
          {sunset ? "Back to live weather" : "See it at sunset"}
        </button>
        <SkyControl live />
      </div>
    </div>
  );
}

export function Hero() {
  const panel = ui.use((s) => s.panel);
  const floor = tour.use((s) => s.floor);
  return (
    <SceneSection id="top" mode="live" label="Saanjh" className="shell flex flex-col justify-end wide:justify-between">
      <div className="flex max-w-[620px] flex-col gap-4 wide:max-w-[min(31rem,35vw)] wide:gap-5 wide:pt-[24vh] short:gap-3 short:pt-[19vh]">
        <RevealText as="h1" now delay={0.25} className="t-hero">
          Home by the time the lights come on
        </RevealText>
        <RevealText now delay={0.6} className="lead">
          Forty homes above Lake Geneva. One on each floor.
        </RevealText>
        <Reveal now delay={0.85} className="mt-1 flex flex-wrap gap-2.5">
          <PageLink href="/#floors" className="cta narrow:grow">Choose a floor</PageLink>
          <PageLink href={homeLink(undefined, floor)} className="ghost narrow:grow">Step inside</PageLink>
        </Reveal>
      </div>
      <Reveal now delay={1.1} className="pb-5 pt-3 wide:pb-8 short:pb-3">
        <WeatherLine />
      </Reveal>
      {panel && <WeatherPanel />}
    </SceneSection>
  );
}
