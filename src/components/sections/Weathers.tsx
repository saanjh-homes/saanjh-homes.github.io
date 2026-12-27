"use client";
import { ui } from "@/lib/director";
import type { Kind } from "@/lib/weather";
import { SceneSection } from "@/components/scene/SceneSection";
import { RevealText } from "@/components/ui/Reveal";
import { Segments } from "@/components/ui/Segments";
import { WeatherIcon } from "@/components/ui/WeatherIcon";

const KINDS: { kind: Kind; name: string; /** name under the icon */ short?: string; text: string }[] = [
  { kind: "clear", name: "Clear", text: "Bright sky, natural sun and soft shadows." },
  { kind: "cloudy", name: "Cloudy", text: "Soft, even light and slow clouds." },
  { kind: "rain", name: "Rain", text: "Falling rain, a wet and shining drive, plants that move in the wind." },
  { kind: "storm", name: "Storm, thunderstorm", short: "Storm", text: "Heavy rain, dark clouds and lightning over the lake." },
  { kind: "lightning", name: "Lightning only", short: "Lightning", text: "Lightning and dark clouds, with no rain drops." },
  { kind: "snow", name: "Snow", text: "Falling snow, a white garden and warm windows." },
  { kind: "fog", name: "Fog", text: "Soft fog between the trees. The top of the tower fades." },
];

const TIMES = [
  { id: "day" as const, name: "Day", icon: <WeatherIcon kind="clear" size={18} /> },
  { id: "night" as const, name: "Night", icon: <WeatherIcon kind="moon" size={18} /> },
];

export function Weathers() {
  const kind = ui.use((s) => s.tryKind);
  const night = ui.use((s) => s.tryNight);
  const now = KINDS.find((k) => k.kind === kind) ?? KINDS[0];
  return (
    <SceneSection id="weather" mode="weather" label="Every kind of weather" pin={0.6} className="shell flex flex-col justify-end wide:justify-between">
      <div className="flex max-w-[470px] flex-col items-start gap-3 wide:max-w-[min(440px,34vw)] wide:pt-[22vh] short:gap-1 short:pt-[18vh]">
        <RevealText as="h2" className="t-xl">The same tower in every weather</RevealText>
        <p aria-live="polite" className="min-h-[3.2em] max-w-[40ch] opacity-90 md:text-[1.0625rem]">{now.text}</p>
      </div>
      <div className="mt-4 flex flex-col items-start gap-2.5 pb-5 text-stone wide:flex-row wide:items-end wide:justify-between wide:pb-8 short:pb-2">
        <div role="group" aria-label="Weather" className="glass grid w-full max-w-[560px] grid-cols-7 gap-1 rounded-[28px] px-2.5 py-3 wide:w-[min(560px,56vw)] wide:px-4">
          {KINDS.map((k) => {
            const on = k.kind === kind;
            return (
              <button key={k.kind} type="button" aria-pressed={on} aria-label={k.name} onClick={() => ui.set({ tryKind: k.kind })} className="group flex min-w-0 flex-col items-center gap-1.5 text-[12px] md:text-[13px]">
                <span className={`chip max-xs:!size-10 ${on ? "chip-on" : ""}`}><WeatherIcon kind={k.kind} size={22} live={on} /></span>
                <span aria-hidden="true" className={`transition-colors duration-500 max-xs:text-[11px] ${on ? "font-semibold text-lamp" : "text-mist group-hover:text-stone"}`}>{k.short ?? k.name}</span>
              </button>
            );
          })}
        </div>
        <Segments items={TIMES} value={night ? "night" : "day"} onPick={(t) => ui.set({ tryNight: t === "night" })} label="Day or night" />
      </div>
    </SceneSection>
  );
}
