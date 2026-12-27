"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { placeText, roomPicture } from "@/data/rooms";
import { REDUCED, gsap, useGSAP } from "@/lib/gsap";
import { homeLink, tour } from "@/lib/tour";
import { PageLink } from "@/components/layout/Curtain";

/** room = where the button leads: the balcony is a part of the terrace */
const SHOW = [
  { id: "great-room", room: "great-room", alt: "The great room, with the lake behind the glass" },
  { id: "balcony", room: "terrace", alt: "Two chairs and a candle on the balcony, the last sun behind the mountains of Lake Geneva" },
];

/** Great room and balcony as pictures, for browsers without 3D graphics. The scroll draws the balcony over the room, like a curtain. */
export function LakeRooms() {
  const root = useRef<HTMLElement>(null);
  const [i, setI] = useState(0);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add({ move: "(prefers-reduced-motion: no-preference)", still: REDUCED }, (c) => {
        const still = !!c.conditions?.still;
        const cards = gsap.utils.toArray<HTMLElement>(".room");
        const tl: gsap.core.Timeline = gsap.timeline({
          // the name changes when the next room covers half of the screen
          onUpdate: () => setI(Math.min(SHOW.length - 1, Math.floor(tl.time() + 0.48))),
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: () => `+=${window.innerHeight * 1.7}`,
            pin: true,
            anticipatePin: 1,
            scrub: still ? true : 0.6,
            invalidateOnRefresh: true,
          },
        });
        cards.slice(1).forEach((card, k) => {
          if (still) return void tl.fromTo(card, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05 }, k + 0.5);
          tl.fromTo(card, { clipPath: "inset(0% 0% 0% 100%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8 }, k + 0.12)
            .fromTo(card.querySelector("img"), { xPercent: 16 }, { xPercent: 0, duration: 0.8 }, k + 0.12)
            .fromTo(cards[k].querySelector("img"), { xPercent: 0 }, { xPercent: -10, duration: 0.8, immediateRender: false }, k + 0.12);
        });
        tl.to({}, { duration: 0.12 });
      });
    },
    { scope: root },
  );
  const now = SHOW[i];
  const floor = tour.use((s) => s.floor);
  const words = placeText(now.id, floor);
  return (
    <section ref={root} aria-label="Great room and balcony" className="h-screen-s relative overflow-hidden bg-deep">
      {SHOW.map((r, k) => (
        <div key={r.id} className="room absolute inset-0 overflow-hidden" style={k ? { clipPath: "inset(0 0 0 100%)" } : undefined}>
          <Image src={roomPicture(r.id, floor).image} alt={r.alt} fill sizes="100vw" quality={82} className="object-cover" style={{ objectPosition: roomPicture(r.id, floor).focus }} />
        </div>
      ))}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-deep/90 via-deep/45 to-transparent" />
      <div className="shell absolute inset-x-0 bottom-0 flex flex-col gap-6 pb-8 md:flex-row md:items-end md:justify-between md:pb-14">
        <div aria-live="polite" className="max-w-[560px]">
          <h3 key={now.id} className="swap t-lg">{words.name}</h3>
          <p key={`${now.id}-t`} className="swap lead mt-2 min-h-[3em]">{words.text}</p>
        </div>
        <PageLink href={homeLink(now.room, floor)} className="cta self-start md:self-auto">Open this room</PageLink>
      </div>
    </section>
  );
}
