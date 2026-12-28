"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { Tower } from "@/components/tower/Tower";
import { RevealText, Words } from "@/components/ui/Reveal";
import { useQuery } from "@/lib/query";
import type { Topic } from "@/lib/request";
import type { Pose } from "@/webgl/tower/TowerModel";
import { RequestForm } from "./RequestForm";

const TOPICS: { id: Topic; name: string }[] = [{ id: "contact", name: "A question" }, { id: "price", name: "Pricing" }, { id: "visit", name: "A visit" }];

/** The contact page: a form, and the tower at night beside it. Every field that is filled in lights a few more floors. `/contact?floor=7` or `?car=suv` fills in what the visitor looked at. */
export function ContactView() {
  const [topic, setTopic] = useState<Topic>("contact");
  const [part, setPart] = useState(0);
  const [sent, setSent] = useState(false);
  const lit = useRef(0);
  const floor = Number(useQuery("floor") ?? 0);
  const car = useQuery("car") ?? undefined;
  const floors = sent ? 40 : Math.round(part * 40);
  const follow = (): Pose => {
    const wide = window.innerWidth >= 1024;
    // the light climbs, it does not jump
    lit.current += Math.max(-0.5, Math.min(0.5, floors + 1 - lit.current)) * 0.7;
    return { floors: [1, 40], span: wide ? 204 : 200, look: wide ? 80 : 83, tilt: 6, night: 0.86, light: [1, 0.015], litTo: lit.current };
  };
  return (
    <div className="grid bg-stone text-ink lg:min-h-screen-s lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="shell flex flex-col justify-center pb-16 pt-28 max-lg:order-2 max-lg:pt-12 lg:pt-28">
        <RevealText as="h1" now className="t-hero">Contact us</RevealText>
        <RevealText now delay={0.15} className="lead mt-4">Tell us what you would like to know. A person reads it, and a person answers.</RevealText>
        <div role="group" aria-label="What is it about?" className="mb-8 mt-7 flex lg:mb-7 lg:mt-6 flex-wrap gap-2">
          {TOPICS.map((t) => (
            <button key={t.id} type="button" aria-pressed={t.id === topic} onClick={() => setTopic(t.id)} className={`min-h-11 rounded-full px-5 text-[15px] font-semibold transition-[background-color,color,box-shadow] duration-500 ${t.id === topic ? "bg-ink text-stone" : "shadow-[inset_0_0_0_1px_rgb(38_48_60/0.35)] hover:shadow-[inset_0_0_0_1px_rgb(38_48_60/1)]"}`}>{t.name}</button>
          ))}
        </div>
        <RequestForm key={`${floor}${car}`} topic={topic} floor={floor} car={car} onFilled={setPart} onSent={() => setSent(true)} />
      </div>
      <div className="relative h-[52svh] overflow-hidden bg-deep text-stone max-lg:order-1 lg:sticky lg:top-0 lg:h-screen-s">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_55%,#2f3c50,transparent)]" />
        <Tower turn idle={3} className="absolute inset-0" label={`The tower at night. ${floors} of 40 floors have light.`} pose={{ floors: [1, 40], span: 204, look: 80, night: 0.86 }} follow={follow} still={{ name: "contact", wideFrom: "(min-width: 1024px)" }}>
          <Image src="/img/tower/night" alt="" fill sizes="(max-width: 1024px) 100vw, 42vw" className="object-cover object-[51.6%_50%]" />
        </Tower>
        <div aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-deep to-transparent px-6 pb-6 pt-16 text-center text-[15px] text-mist lg:pb-10">
          <Words text={sent ? "All forty floors are lit. Thank you." : floors ? `${floors} of 40 floors have light` : "Every field you fill in lights more floors"} />
        </div>
      </div>
    </div>
  );
}
