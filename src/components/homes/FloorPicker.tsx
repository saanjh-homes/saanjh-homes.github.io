"use client";
import Image from "next/image";
import { useRef, useState, type KeyboardEvent } from "react";
import { PriceButton } from "@/components/contact/PriceButton";
import { PageLink } from "@/components/layout/Curtain";
import { Tower } from "@/components/tower/Tower";
import { Reveal, RevealText, Words } from "@/components/ui/Reveal";
import { groupOf } from "@/data/floors";
import { HOMES, showFloor, type Home } from "@/data/homes";
import { homeLink } from "@/lib/tour";

const HEIGHT = (f: number) => Math.round(8.4 + (f - 1) * 3.45);

/** The five floors with this home, pulled out of the 3D tower. One of them is lit, and that is the one the buttons are for. */
export function FloorPicker({ home }: { home: Home }) {
  const [floor, setFloor] = useState(showFloor(home));
  const row = useRef<HTMLDivElement>(null);
  const floors = Array.from({ length: home.to - home.from + 1 }, (_, i) => home.from + i);
  const key = (e: KeyboardEvent) => {
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!way) return;
    e.preventDefault();
    const next = Math.min(home.to, Math.max(home.from, floor + way));
    setFloor(next);
    row.current?.querySelectorAll("button")[next - home.from]?.focus();
  };
  return (
    <div className="relative grid items-center overflow-hidden rounded-[26px] bg-deep lg:min-h-[min(44rem,86svh)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
      <div className="relative z-10 px-6 pb-8 pt-2 max-lg:order-2 md:px-10 lg:py-12">
        <RevealText as="h2" className="t-xl">Choose your floor</RevealText>
        <RevealText className="lead mt-4">{home.terrace}</RevealText>
        <div ref={row} role="group" aria-label="Floor" onKeyDown={key} className="mt-7 flex gap-2">
          {floors.map((f) => (
            <button key={f} type="button" aria-pressed={f === floor} aria-label={`Floor ${f}`} onClick={() => setFloor(f)} className={`grid size-12 place-items-center rounded-full font-display text-[20px] transition-[background-color,color,box-shadow] duration-500 ${f === floor ? "bg-lamp text-ink" : "shadow-[inset_0_0_0_1px_rgb(232_229_222/0.28)] hover:shadow-[inset_0_0_0_1px_rgb(232_229_222/0.9)]"}`}>{f}</button>
          ))}
        </div>
        <Words text={`Floor ${floor}, about ${HEIGHT(floor)} m above the garden.`} className="mt-6 text-mist" />
        <Reveal className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
          <PageLink href={homeLink(undefined, floor)} className="cta">Open floor {floor} in 3D</PageLink>
          <PriceButton floor={floor} className="link" />
        </Reveal>
      </div>
      <Tower turn idle={2.4} label={`Floors ${home.from} to ${home.to} of the tower. Floor ${floor} is lit.`} onFloor={(f) => groupOf(f) === HOMES.indexOf(home) && setFloor(f)} pose={{ floors: [home.from, home.to], one: floor, open: 0.9, span: 52, cut: 9, turn: -28, tilt: 9, light: [1.15, 0.05] }} className="relative h-[23rem] max-lg:order-1 md:h-[30rem] lg:-ml-[12%] lg:h-full">
        <Image src={home.facade} alt="" fill sizes="(max-width: 1024px) 100vw, 60vw" className="object-cover" />
      </Tower>
    </div>
  );
}
