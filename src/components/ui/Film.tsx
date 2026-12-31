"use client";
import { useEffect, useRef, useState } from "react";
import { ui } from "@/lib/director";
import { file } from "@/lib/file";
import { REDUCED } from "@/lib/gsap";

const UPRIGHT = "(max-aspect-ratio: 4/5)";

/**
 * A short film without sound and without buttons, over a still picture of the same view.
 * It shows only when it really plays: with less motion, calm view or data saving the still picture stays.
 */
export function Film({ wide, tall, near, on }: { wide: string; tall: string; /** close enough to load */ near: boolean; /** on screen now */ on: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState("");
  const [plays, setPlays] = useState(false);
  const calm = ui.use((s) => s.calm);

  useEffect(() => {
    const saves = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!near || calm || saves || window.matchMedia(REDUCED).matches) return;
    const m = window.matchMedia(UPRIGHT);
    const choose = () => {
      setPlays(false);
      setSrc(file(m.matches ? tall : wide));
    };
    choose();
    m.addEventListener("change", choose);
    return () => m.removeEventListener("change", choose);
  }, [near, calm, tall, wide]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !src) return;
    if (on && !calm) {
      v.muted = true;
      // a phone in power saving mode says no: then the picture stays
      v.play().catch(() => setPlays(false));
      return;
    }
    // goes on until the next slide covers it
    const t = window.setTimeout(() => v.pause(), 1600);
    return () => window.clearTimeout(t);
  }, [on, src, calm]);

  return <video ref={ref} src={src || undefined} muted loop playsInline preload="auto" disablePictureInPicture tabIndex={-1} aria-hidden="true" onPlaying={() => setPlays(true)} className={`pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-700 ${plays && !calm ? "opacity-100" : "opacity-0"}`} />;
}
