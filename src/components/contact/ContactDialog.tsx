"use client";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { CARS } from "@/data/cars";
import { groupOf } from "@/data/floors";
import { HOMES, roomIn } from "@/data/homes";
import { PRICE } from "@/data/site";
import { contact } from "@/lib/contact";
import { gsap, prefersReduced } from "@/lib/gsap";
import { usePath } from "@/lib/path";
import { lockScroll } from "@/lib/scroll";
import { ICONS } from "@/components/ui/Segments";
import { RequestForm } from "./RequestForm";

/** The contact form over the page. The browser's own dialog keeps the keyboard inside. */
export function ContactDialog() {
  const { open, ask } = contact.use((s) => s);
  const path = usePath();
  const box = useRef<HTMLDialogElement>(null);
  const leaving = useRef(false);

  useEffect(() => {
    const el = box.current;
    if (!open || !el) return;
    // the button that opened it gets the focus back
    const from = document.activeElement as HTMLElement | null;
    el.showModal();
    lockScroll(true, "contact");
    if (!prefersReduced()) {
      gsap.fromTo(el, { clipPath: "inset(100% 0% 0% 0% round 26px)", y: 46 }, { clipPath: "inset(0% 0% 0% 0% round 26px)", y: 0, duration: 0.85, ease: "power3.inOut", clearProps: "clipPath,transform" });
      gsap.fromTo(el.querySelectorAll(".dialog-shot"), { scale: 1.18 }, { scale: 1, duration: 1.5, ease: "power3.out" });
      gsap.fromTo(el.querySelectorAll(".dialog-item"), { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.07, delay: 0.32, clearProps: "all" });
    }
    return () => {
      leaving.current = false;
      gsap.killTweensOf(el);
      el.close();
      from?.focus({ preventScroll: true });
      lockScroll(false, "contact");
    };
  }, [open]);
  // another page: the form belongs to the page it was opened on
  useEffect(() => () => contact.set({ open: false }), [path]);

  if (!open) return null;
  const shut = () => {
    if (leaving.current) return;
    leaving.current = true;
    if (prefersReduced()) return contact.set({ open: false });
    gsap.to(box.current, { autoAlpha: 0, y: 26, duration: 0.32, ease: "power2.in", onComplete: () => contact.set({ open: false }) });
  };
  const car = CARS.find((c) => c.id === ask.car);
  const home = HOMES.find((h) => h.key === ask.home) ?? (ask.floor ? HOMES[groupOf(ask.floor)] : undefined);
  const shot = car ? { image: `/img/places/parking-car-${car.id}`, focus: "58% 50%" } : home ? roomIn(home, home.show[0]) : { image: "/img/tower/sunset", focus: "50% 50%" };
  // beside the form stands a tall cut of a wide picture: the file has to be as wide as the whole picture would be, not as wide as the cut. The tower has a tall picture of its own
  const tall = car || home ? { ...shot, sizes: "1200px" } : { image: "/img/tower/sunset-tall", focus: "50% 0%", sizes: "480px" };
  return (
    <dialog
      ref={box}
      aria-labelledby="contact-title"
      // Escape closes only this, not the walk behind it
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        shut();
      }}
      onClick={(e) => e.target === e.currentTarget && shut()}
      className="m-auto w-[min(1040px,calc(100vw-1.5rem))] max-w-none overflow-hidden rounded-[26px] bg-stone p-0 text-ink backdrop:bg-deep/75"
    >
      <div className="grid max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
        <div className="relative h-[17svh] overflow-hidden bg-slate md:h-auto">
          <Image src={shot.image} alt="" fill sizes="100vw" className="dialog-shot object-cover md:hidden" style={{ objectPosition: shot.focus }} />
          <Image src={tall.image} alt="" fill sizes={tall.sizes} className="dialog-shot object-cover max-md:hidden" style={{ objectPosition: tall.focus }} />
        </div>
        <div className="px-5 pb-6 pt-5 md:px-9 md:pb-8 md:pt-8">
          <div className="dialog-item mb-6 flex items-start justify-between gap-4">
            <div>
              <h2 id="contact-title" className="t-lg">{PRICE}</h2>
              <p className="mt-1.5 max-w-[46ch] text-[15px]">{car ? `${car.name} in ${car.paint}. ` : home ? `${home.title}, floors ${home.from} to ${home.to}. ` : ""}Tell us how to reach you, and we answer personally.</p>
            </div>
            <button type="button" aria-label="Close" onClick={shut} className="-mr-2 -mt-1.5 grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-300 hover:bg-ink/10">{ICONS.close}</button>
          </div>
          <RequestForm topic="price" home={home?.key} floor={ask.floor} car={ask.car} className="dialog-item" />
        </div>
      </div>
    </dialog>
  );
}
