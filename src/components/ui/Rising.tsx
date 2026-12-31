"use client";
import { useEffect, useRef, useState } from "react";
import { LINES } from "@/data/lines";
import { gsap, prefersReduced } from "@/lib/gsap";
import { homeCut } from "@/webgl/camera";

type Line = { p: number[]; len: number[]; cx: number; cy: number; w: number };
let lines: Line[] | null = null;
const read = () =>
  (lines ??= LINES.map((d) => {
    const p: number[] = [];
    const len = [0];
    let [x, y, x0, x1, y0, y1] = [0, 0, 1e9, 0, 1e9, 0];
    for (let i = 0; i < d.length; i += 2) {
      x += d[i] / 10;
      y += d[i + 1] / 10;
      if (i) len.push(len[len.length - 1] + Math.hypot(d[i], d[i + 1]) / 10);
      p.push(x, y);
      [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
    }
    return { p, len, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0 };
  }));
const ss = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** a line starts this many floors before the one below it is complete */
const OVERLAP = 15;
const FULL = 40 + OVERLAP;

type Props = {
  /** scene = exactly over the tower of the homepage picture, centre = in the middle of the screen */
  at: "scene" | "centre";
  /** how much has loaded, 0 to 1 */
  progress: () => number;
  /** everything is there */
  done: boolean | (() => boolean);
  /** faster than usual, for somebody who has seen it before */
  pace?: number;
  /** the floor that is drawn at the moment */
  onFloor?: (floor: number) => void;
  /** this floor is drawn in lamp light, and the way inside leads through it */
  floor?: number;
  /** the tower stands and the view behind it may come in */
  onRisen?: () => void;
  className?: string;
};

/** The loader: the outlines of the forty floors draw themselves from the ground up while the files arrive. */
export function Rising({ at, progress, done, floor = 40, pace = 1, onFloor, onRisen, className = "" }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [gone, setGone] = useState(false);
  const now = useRef({ progress, done, floor, pace, onFloor, onRisen });
  useEffect(() => {
    now.current = { progress, done, floor, pace, onFloor, onRisen };
  });
  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext("2d");
    if (!el || !g || gone) return;
    const L = read();
    const still = prefersReduced();
    let level = still ? FULL : 0;
    let leave = 0;
    let told = false;
    let seen = false;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(el);
    const draw = (_t: number, ms: number) => {
      const dt = Math.min(0.05, ms / 1000);
      const { progress: part, done: there, floor: lit, onRisen: risen, onFloor: tell } = now.current;
      const all = typeof there === "function" ? there() : there;
      if (!seen) {
        // off the screen: no work, and nothing left to show once everything is there
        if (!all) return;
        if (!told) risen?.();
        told = true;
        return setGone(true);
      }
      // never faster than the eye likes, never quite still while something is loading
      const goal = all ? FULL : Math.min(FULL * 0.94, part() * FULL + 5);
      const speed = (all ? 30 : level < goal ? 21 : 1.1) * now.current.pace;
      level = Math.min(all ? FULL : FULL * 0.96, level + speed * dt);
      if (all && level >= FULL) {
        if (!told) risen?.();
        told = true;
        leave = Math.min(1, leave + dt / (still ? 0.3 : at === "scene" ? 1.1 : 1.35));
      }
      tell?.(Math.max(1, Math.min(40, Math.round((level / FULL) * 40))));
      const [w, h] = [el.clientWidth, el.clientHeight];
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
        el.width = Math.round(w * dpr);
        el.height = Math.round(h * dpr);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, el.width, el.height);
      let [k, ox, oy] = [1, 0, 0];
      if (at === "scene") {
        const c = homeCut(w / h);
        k = w / (c.w * 1440);
        ox = -c.x * 1440 * k;
        oy = -(1 - c.y - c.h) * 810 * k;
      } else {
        k = Math.min((h * 0.58) / 494, (w * 0.5) / 171);
        ox = w / 2 - 743 * k;
        oy = h * 0.47 - 428 * k;
      }
      const one = L[lit - 1];
      // the way inside: the chosen floor comes closer and opens, the others step back
      const e = at === "centre" && !still ? ss(0, 1, leave) : 0;
      const zoom = 1 + e * ((w * 0.72) / (one.w * k) - 1);
      const [fx, fy] = [one.cx * k + ox, one.cy * k + oy];
      const [tx, ty] = [fx + (w / 2 - fx) * e, fy + (h * 0.52 - fy) * e];
      g.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (tx - fx * zoom), dpr * (ty - fy * zoom));
      g.lineJoin = g.lineCap = "round";
      L.forEach((l, i) => {
        const u = Math.min(1, Math.max(0, (level - i) / OVERLAP));
        if (u <= 0) return;
        const gold = i + 1 === lit;
        const show = at === "scene" || still ? 1 - leave : gold ? 1 - ss(0.45, 1, leave) : 1 - ss(0, 0.45, leave);
        if (show <= 0.003) return;
        const to = l.len[l.len.length - 1] * (1 - (1 - u) ** 2.4);
        g.beginPath();
        g.moveTo(l.p[0] * k + ox, l.p[1] * k + oy);
        for (let j = 1; j < l.len.length; j++) {
          const v = Math.min(1, (to - l.len[j - 1]) / Math.max(1e-6, l.len[j] - l.len[j - 1]));
          if (v <= 0) break;
          const [ax, ay, bx, by] = [l.p[j * 2 - 2], l.p[j * 2 - 1], l.p[j * 2], l.p[j * 2 + 1]];
          g.lineTo((ax + (bx - ax) * v) * k + ox, (ay + (by - ay) * v) * k + oy);
        }
        g.strokeStyle = gold ? "#ffc27a" : "rgb(140 156 179)";
        g.globalAlpha = show * (gold ? 1 : 0.86);
        g.lineWidth = (gold ? 1.7 : 1.15) / zoom;
        g.stroke();
      });
      g.globalAlpha = 1;
      if (leave >= 1) setGone(true);
    };
    gsap.ticker.add(draw);
    return () => {
      io.disconnect();
      gsap.ticker.remove(draw);
    };
  }, [at, gone]);
  if (gone) return null;
  return <canvas ref={canvas} aria-hidden="true" className={`pointer-events-none absolute inset-0 size-full ${className}`} />;
}
