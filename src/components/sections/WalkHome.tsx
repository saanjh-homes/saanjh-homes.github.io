"use client";
import { useEffect, useRef, useState } from "react";
import { placeText } from "@/data/rooms";
import { CONTACT } from "@/data/site";
import { gsap, useGSAP } from "@/lib/gsap";
import { hold, journey } from "@/lib/journey";
import { ownStops } from "@/lib/parts";
import { placeScroll, waitAt } from "@/lib/scroll";
import { clock, sunTimes } from "@/lib/sun";
import { homeLink, tour, tourLooks, tourSky } from "@/lib/tour";
import { PageLink } from "@/components/layout/Curtain";
import { Words } from "@/components/ui/Reveal";
import { Steps } from "@/components/ui/Steps";
import { Opening } from "@/components/world/Opening";
import { SkyControl } from "@/components/world/SkyControl";
import { useTick } from "@/components/world/useTick";
import { Window } from "@/components/world/Window";
import { perSecond } from "@/lib/pace";
import { ABOVE } from "@/webgl/world/rig";
import { wayOf } from "@/webgl/world/ways";
import { LakeRooms } from "./LakeRooms";
import { ContactBand } from "./ContactBand";

/** the walk through the home of the chosen floor */
const walkNow = () => wayOf(tour.get().floor).lake;
/** only these two are shown here. The other rooms have their place on the page of the home */
const AREAS = ["great-room", "balcony"].map((id) => ({ id, name: placeText(id).name }));
const balconyAt = () => walkNow().stops.find((s) => s.id === "balcony")!.at;
/** the way as two parts: 0 to 1 = great room, 1 to 2 = balcony with the view */
const part = (p: number, scroll: number, b = balconyAt()) => (p < b ? p / b : 1 + ((p - b) / (1 - b)) * 0.5 + 0.5 * Math.min(1, Math.max(0, (scroll - share()) / (words() - share()))));
/** from here on the sun goes down, whatever the clock says: the last picture is always the evening over the lake */
const DUSK = 0.34;
/** one second of walking is always the same small piece of scroll, here as well as on the page of the home */
const steps = () => walkNow().time * perSecond();
/** at the end the visitor stands on the balcony: first only the view, then the last words of the page */
const VIEW = 0.55;
const lane = () => steps() + window.innerHeight * (VIEW + 0.7);
/** part of the scroll that belongs to the walk */
const share = () => steps() / lane();
/** part of the scroll where the last words come */
const words = () => (steps() + window.innerHeight * VIEW) / lane();
/** seconds on the balcony before the page can go on: time for the view and the last words */
const STAY = 3;

const genevaSunset = () => {
  const d = new Date();
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", hour: "2-digit", hour12: false }).format(d)) % 24;
  let off = h - d.getUTCHours();
  if (off < -2) off += 24;
  const t = sunTimes(d, 46.204, 6.143, off);
  return t ? clock(t.set) : "";
};

/** The last picture of the page: from the great room of the chosen floor out to the balcony, into the evening. */
export function WalkHome() {
  const p = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const [stop, setStop] = useState("great-room");
  const [end, setEnd] = useState(false);
  const ready = journey.use((s) => s.ready && s.stands);
  const webgl = tour.use((s) => s.webgl);
  const floor = tour.use((s) => s.floor);
  const moving = tour.use((s) => s.moving);
  const [late, setLate] = useState(false);
  const lit = useRef("");
  const stayed = useRef(0);

  // while the visitor was elsewhere the light may have been changed for a flight: it is set again when he comes back
  useEffect(() => journey.subscribe(() => void (journey.get().scene !== "walk" && (lit.current = ""))), []);

  useTick("walk", (w, dt) => {
    const { world, rig } = w;
    const want = Math.min(1, p.current / share());
    if (rig.mode === "free" || rig.mode === "above") {
      rig.descend(1, walkNow().at(want, { ...ABOVE }), "walk");
      rig.walkTo(want, true);
    }
    world.inside();
    world.standOn(tour.get().floor);
    rig.walkTo(want);
    // the page waits for the visitor: first until he stands on the balcony, then until he has seen the view
    const there = rig.progress > 0.985;
    stayed.current = there ? Math.min(STAY, stayed.current + dt) : 0;
    waitAt("walk", there ? share() + (1 - share()) * (rig.calm ? 1 : stayed.current / STAY) : rig.leash * share());
    const back = rig.settle();
    if (back !== null) placeScroll("walk", back * share());
    world.dash = 0;
    world.air = Math.min(1, Math.max(0, (rig.progress - 0.86) / 0.1));
    // time of day: the visitor's own light first, then the evening
    const auto = tour.get().light === "auto";
    const dusk = auto ? Math.min(1, Math.max(0, (rig.progress - DUSK) / 0.4)) : 0;
    const key = `${tour.get().light}${tour.get().weather}${dusk.toFixed(2)}${Math.floor(Date.now() / 60000)}`;
    if (key !== lit.current) {
      lit.current = key;
      const a = tourLooks();
      // the last light: the sun has just gone behind the mountains and the lamps are on
      const s = { ...tourLooks("evening"), sunset: 0.74, blue: 0.26 };
      const mixed = { ...a };
      (Object.keys(a) as (keyof typeof a)[]).forEach((k) => (mixed[k] = a[k] * (1 - dusk) + s[k] * dusk));
      world.setLooks(mixed, tourSky());
    }
    if (dusk > 0.4 !== late) setLate(dusk > 0.4);
    const id = rig.progress < balconyAt() ? "great-room" : "balcony";
    if (id !== stop) setStop(id);
    const last = rig.progress > 0.985 && p.current > words();
    if (last !== end) setEnd(last);
  });

  useGSAP(
    () => {
      gsap.to(".guide", { autoAlpha: end ? 0 : 1, duration: 0.6 });
      gsap.to(".finale", { autoAlpha: end ? 1 : 0, duration: end ? 1.1 : 0.4, delay: end ? 0.35 : 0 });
    },
    { dependencies: [end], scope: root },
  );

  /** another part of the walk, with a soft change of picture */
  const leap = (at: number) => {
    const rig = hold.world?.rig;
    if (!rig || rig.mode !== "walk") return;
    placeScroll("walk", at * share());
    rig.leap(at);
  };
  // the page arrows: great room, balcony, last words
  useEffect(
    () =>
      ownStops("walk", ({ from, length }) => {
        const out = balconyAt() + 0.004;
        return [{ y: from + 2, go: () => leap(0.002) }, { y: from + length * share() * out, go: () => leap(out) }, { y: from + length * Math.min(1, words() + 0.06) }];
      }),
    [],
  );

  if (!webgl)
    return (
      <div data-bare className="relative bg-slate">
        <LakeRooms />
        <ContactBand />
      </div>
    );
  const now = placeText(stop, floor);
  return (
    <Window id="walk" scene="walk" label="Great room and balcony" pin={lane} onProgress={(v) => (p.current = v)} className="text-stone" bare>
      <div ref={root}>
        <div className="absolute inset-0" onPointerMove={(e) => e.pointerType === "mouse" && hold.world?.rig.point((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1)} onPointerLeave={() => hold.world?.rig.rest()} />
        <div aria-hidden="true" className="guide scrim" />
        <div className="guide shell pointer-events-none absolute inset-x-0 bottom-0 flex flex-col pb-5 md:pb-8">
          <div aria-live="polite" className="max-w-[560px] md:max-w-[min(560px,46vw)]">
            <p className="text-[14px] font-semibold text-lamp">Floor {floor}</p>
            <Words as="h2" text={now.name} className="t-lg mt-1" />
            <Words text={now.text} delay={0.12} className="lead mt-2" />
          </div>
          <div className="mt-5 flex items-end justify-between gap-5 md:mt-7 md:gap-12">
            <Steps items={AREAS} now={stop} progress={() => part(hold.world?.rig.progress ?? 0, p.current)} onPick={(i) => leap(i ? balconyAt() + 0.004 : 0.002)} label="Areas" className="pointer-events-auto grow md:max-w-[460px]" />
            <SkyControl tight className="pointer-events-auto shrink-0" shows={late ? "evening" : undefined} />
          </div>
        </div>
        <div aria-hidden="true" className="finale invisible pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(24,29,38,.88),rgba(24,29,38,.4)_34%,transparent_60%)] opacity-0 md:bg-[radial-gradient(ellipse_78%_92%_at_84%_112%,rgba(24,29,38,.92),rgba(24,29,38,.62)_38%,transparent_74%)]" />
        <div className="finale shell invisible absolute inset-x-0 bottom-0 pb-8 opacity-0 md:pb-12">
          <div className="flex flex-col gap-5 md:ml-auto md:w-[52%] md:gap-7">
            {end && <Words as="h2" text="Come and see the light for yourself" delay={0.5} className="t-xl" />}
            <div className="flex flex-col items-start gap-5">
              <div className="flex shrink-0 flex-col items-start gap-5 md:flex-row md:items-center md:gap-4">
                <PageLink href={`${CONTACT.href}?floor=${floor}`} className="cta shrink-0">{CONTACT.label}</PageLink>
                <PageLink href={homeLink()} className="ghost shrink-0">Walk through all rooms</PageLink>
              </div>
              <p className="max-w-[36ch]">{end && ready ? `Today the sun sets at ${genevaSunset()} over the lake. The best time to arrive is one hour before.` : ""}</p>
            </div>
          </div>
        </div>
        <Opening ready={ready && !moving} text="Opening the home" />
      </div>
    </Window>
  );
}
