"use client";
import { useSyncExternalStore } from "react";
import { CONTACT } from "@/data/site";
import { clock, sunTimes } from "@/lib/sun";
import { PageLink } from "@/components/layout/Curtain";
import { Reveal, RevealText } from "@/components/ui/Reveal";

/** Sunset in Geneva today, worked out in the browser (so the page itself can be cached). */
const genevaSunset = () => {
  const d = new Date();
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", hour: "2-digit", hour12: false }).format(d)) % 24;
  let off = h - d.getUTCHours();
  if (off < -2) off += 24;
  const t = sunTimes(d, 46.204, 6.143, off);
  return t ? clock(t.set) : "";
};
const never = () => () => undefined;

/** The last band of a page: the evening light, and the way to us. */
export function ContactBand() {
  const sunset = useSyncExternalStore(never, genevaSunset, () => "");
  return (
    <section aria-label="Contact us" className="shell bg-stone py-20 text-ink md:py-28">
      <RevealText as="h2" className="t-xl max-w-[18ch]">Come and see the light for yourself</RevealText>
      <div className="mt-7 flex flex-col gap-6 md:flex-row md:items-center md:gap-10">
        <Reveal><PageLink href={CONTACT.href} className="cta !bg-ink !text-stone before:!bg-line">{CONTACT.label}</PageLink></Reveal>
        <p className="max-w-[40ch]">{sunset ? `Today the sun sets at ${sunset} over the lake. The best time to arrive is one hour before.` : "The best time to arrive is one hour before sunset."}</p>
      </div>
    </section>
  );
}
