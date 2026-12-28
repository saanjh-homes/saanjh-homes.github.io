"use client";
import { useRef } from "react";
import { director, ui } from "@/lib/director";
import { gsap, useGSAP } from "@/lib/gsap";
import { glideInto, placeScroll } from "@/lib/scroll";
import { clock } from "@/lib/sun";
import { SceneSection } from "@/components/scene/SceneSection";
import { RevealText } from "@/components/ui/Reveal";
import { Horizon } from "@/components/ui/Horizon";

const PARTS = [
  { name: "Morning", at: 0.03, text: "Soft gold light from the side and a thin mist on the lake." },
  { name: "Afternoon", at: 0.3, text: "The clearest light of the day. Flowers show their strongest colours." },
  { name: "Sunset", at: 0.555, text: "The sun goes down behind the mountains and the terraces light up." },
  { name: "Blue hour", at: 0.775, text: "Deep blue sky, warm windows, first lights on the far shore." },
  { name: "Night", at: 1, text: "Moon, stars, a line of light on every floor and soft fog in the garden." },
];

/** the scroll of this section on the way of the sun: a little space stays free at both ends */
const onWay = (p: number) => 0.045 + p * 0.91;
const HOURS = PARTS.map((p) => ({ id: p.name, name: p.name, at: onWay(p.at) }));

export function DayOfLight() {
  // before and after its turn the section keeps its first or its last hour
  const part = ui.use((s) => (s.mode === "day" ? s.part : director.dayProgress > 0.5 ? "Night" : "Morning"));
  const time = useRef<HTMLParagraphElement>(null);
  const now = PARTS.find((p) => p.name === part) ?? PARTS[0];

  useGSAP(() => {
    const show = () => {
      if (ui.get().mode === "day" && time.current) {
        const t = clock(director.hour);
        if (time.current.textContent !== t) time.current.textContent = t;
      }
    };
    gsap.ticker.add(show);
    return () => gsap.ticker.remove(show);
  });

  return (
    <SceneSection
      id="day"
      mode="day"
      label="One day of light"
      pin={3}
      stops={PARTS.map((p) => p.at).join(" ")}
      className="shell flex flex-col justify-end wide:justify-between"
      onProgress={(p) => {
        director.dayProgress = p;
      }}
    >
      <div className="flex max-w-[460px] flex-col gap-3 wide:max-w-[min(440px,34vw)] wide:pt-[22vh] short:gap-2 short:pt-[18vh]">
        <RevealText as="h2" className="t-xl">One day of light</RevealText>
        <p aria-live="polite" className="lead min-h-[3.2em]">{now.text}</p>
        <p ref={time} aria-label="Hour of the day in the picture" className="font-display text-[30px] leading-none text-lamp">08:30</p>
      </div>
      <div className="mt-5 pb-5 wide:pb-8 short:pb-2">
      <Horizon
        className="glass rounded-[28px] px-3 pb-1 pt-1.5 text-stone wide:px-6"
        label="Part of the day"
        hours={HOURS}
        active={now.name}
        height={72}
        peak={onWay(0.2)}
        set={onWay(0.6)}
        value={() => onWay(director.dayProgress)}
        onPick={(id) => glideInto("day", PARTS.find((q) => q.name === id)!.at)}
        onDrag={(x) => placeScroll("day", Math.min(1, Math.max(0, (x - 0.045) / 0.91)))}
      />
      </div>
    </SceneSection>
  );
}
