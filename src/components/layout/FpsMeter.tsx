"use client";
import { useEffect, useRef, useState } from "react";
import { switchMeter } from "@/lib/fps";
import { usePath } from "@/lib/path";

/** a picture that stays longer than this is seen as a stop, in milliseconds */
const STOP = 50;
/** so long after the last move the page still counts as scrolling */
const REST = 250;
/** the first moment of a page belongs to loading, not to a section */
const LOADING = 1500;
/** how many pictures the graph shows */
const BARS = 120;
const RATES = [30, 50, 60, 75, 90, 100, 120, 144, 165, 240];
const COLOURS = { good: "#a9cf9a", fair: "#ffc27a", bad: "#ff8a73" };

type Stop = { times: number; longest: number };
const empty = () => ({ rate: 60, now: 0, scroll: { pictures: 0, time: 0 }, lowest: Infinity, stops: new Map<string, Stop>() });

/** the part of the page in the middle of the screen, by the name it has for screen readers */
function placeNow() {
  const open = document.querySelector("dialog[open], [role=dialog][aria-modal=true]");
  if (open) return open.getAttribute("aria-label") ?? "Window";
  for (const el of document.elementsFromPoint(window.innerWidth / 2, window.innerHeight / 2)) {
    const part = el.closest("section, footer");
    if (part) return part.getAttribute("aria-label") ?? (part.tagName === "FOOTER" ? "Footer" : (part.querySelector("h1, h2, h3")?.textContent ?? "Page"));
  }
  return "Page";
}
const colourOf = (fps: number, rate: number) => (fps >= rate * 0.9 ? COLOURS.good : fps >= rate * 0.6 ? COLOURS.fair : COLOURS.bad);
const average = (s: ReturnType<typeof empty>) => (s.scroll.time > 300 ? Math.round((1000 * s.scroll.pictures) / s.scroll.time) : 0);
const worst = (s: ReturnType<typeof empty>) => [...s.stops].sort((a, b) => b[1].longest - a[1].longest);

/** How many pictures the browser shows in one second, now and while the page scrolls, and in which part of the page it stood still. */
export default function FpsMeter() {
  const path = usePath();
  const [wide, setWide] = useState(() => window.innerWidth >= 768);
  const [copied, setCopied] = useState(false);
  const sum = useRef(empty());
  const opened = useRef(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    opened.current = performance.now();
  }, [path]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const part = (name: string) => el.querySelector<HTMLElement>(`[data-${name}]`);
    const graph = el.querySelector("canvas");
    const pen = graph?.getContext("2d");
    const times: number[] = [];
    let id = 0;
    let last = 0;
    let y = window.scrollY;
    let moved = -REST;
    let place = placeNow();
    let run = { pictures: 0, time: 0 };
    let drawn = 0;
    let written = 0;

    const draw = () => {
      if (!graph || !pen) return;
      const [w, h] = [graph.width, graph.height];
      const { rate } = sum.current;
      pen.clearRect(0, 0, w, h);
      const step = w / BARS;
      times.slice(-BARS).forEach((ms, i) => {
        // a full bar is 100 ms
        const tall = Math.max(2, Math.min(1, ms / 100) * h);
        pen.fillStyle = colourOf(1000 / ms, rate);
        pen.fillRect(i * step, h - tall, Math.max(1, step - 1), tall);
      });
    };
    const write = () => {
      const s = sum.current;
      // the pictures nothing had to wait for show how fast this screen is
      const quick = [...times].sort((a, b) => a - b)[Math.floor(times.length * 0.3)] ?? 16.7;
      s.rate = RATES.reduce((a, b) => (Math.abs(b - 1000 / quick) < Math.abs(a - 1000 / quick) ? b : a));
      const put = (name: string, text: string, colour = "") => {
        const at = part(name);
        if (!at) return;
        if (at.textContent !== text) at.textContent = text;
        at.style.color = colour;
      };
      put("now", s.now ? String(s.now) : "", s.now ? colourOf(s.now, s.rate) : "");
      put("rate", `of ${s.rate} FPS`);
      const mean = average(s);
      put("scroll", mean ? String(mean) : "Scroll the page", mean ? colourOf(mean, s.rate) : "");
      put("lowest", Number.isFinite(s.lowest) ? String(s.lowest) : "Not yet", Number.isFinite(s.lowest) ? colourOf(s.lowest, s.rate) : "");
      put("place", place);
      const list = worst(s).slice(0, 4);
      put("none", list.length ? "" : "None so far");
      el.querySelectorAll<HTMLElement>("[data-stop]").forEach((row, i) => {
        row.hidden = !list[i];
        if (!list[i]) return;
        row.children[0].textContent = list[i][0];
        row.children[1].textContent = `${list[i][1].times} x, ${Math.round(list[i][1].longest)} ms`;
      });
    };
    const tick = (t: number) => {
      id = requestAnimationFrame(tick);
      const ms = last ? t - last : 0;
      last = t;
      if (ms <= 0) return;
      const s = sum.current;
      times.push(ms);
      if (times.length > 240) times.shift();
      const now = window.scrollY;
      if (Math.abs(now - y) > 0.5) moved = t;
      y = now;
      const loading = t - opened.current < LOADING;
      const scrolls = t - moved < REST && !loading;
      if (scrolls) {
        s.scroll.pictures++;
        s.scroll.time += ms;
      }
      if (ms > STOP) {
        const name = loading ? "While the page opens" : place;
        const old = s.stops.get(name) ?? { times: 0, longest: 0 };
        s.stops.set(name, { times: old.times + 1, longest: Math.max(old.longest, ms) });
      }
      run.pictures++;
      run.time += ms;
      if (run.time >= 500) {
        s.now = Math.round((1000 * run.pictures) / run.time);
        if (scrolls) s.lowest = Math.min(s.lowest, s.now);
        run = { pictures: 0, time: 0 };
      }
      // the meter itself stays cheap: the graph ten times, the words four times in a second
      if (t - drawn > 100) {
        drawn = t;
        draw();
      }
      if (t - written > 250) {
        written = t;
        place = placeNow();
        write();
      }
    };
    // a hidden tab gets no pictures: that is no stop
    const hidden = () => {
      last = 0;
      run = { pictures: 0, time: 0 };
    };
    document.addEventListener("visibilitychange", hidden);
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [wide]);

  const copy = () => {
    const s = sum.current;
    const lines = [
      `Page ${path}, window ${window.innerWidth} x ${window.innerHeight}, sharpness ${window.devicePixelRatio}`,
      `While scrolling: ${average(s) || "not measured"} FPS of ${s.rate}, lowest ${Number.isFinite(s.lowest) ? s.lowest : "not measured"}`,
      ...worst(s).map(([name, q]) => `Stop in "${name}": ${q.times} times, longest ${Math.round(q.longest)} ms`),
    ];
    void navigator.clipboard?.writeText(lines.join("\n")).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }).catch(() => undefined);
  };

  // no blur behind it: that would slow down what it measures
  return (
    <div ref={box} role="group" aria-label="FPS meter" className={`fixed left-3 top-[84px] z-[95] rounded-[16px] bg-deep/97 text-[13px] leading-snug text-stone shadow-[inset_0_0_0_1px_rgb(232_229_222/0.16)] ${wide ? "w-[264px] p-3.5" : "p-1.5 pl-3"}`}>
      <div className="flex items-center gap-2">
        <button type="button" aria-expanded={wide} aria-label={wide ? "Make the FPS meter small" : "Show all of the FPS meter"} onClick={() => setWide(!wide)} className="flex min-h-9 grow items-baseline gap-2 text-left">
          <span data-now className="min-w-[1.3em] font-display text-[30px] leading-none tabular-nums" />
          <span data-rate className="text-mist" />
        </button>
        <button type="button" aria-label="Switch the FPS meter off" onClick={() => switchMeter(false)} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-stone/10">
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="m1.5 1.5 9 9m0-9-9 9" /></svg>
        </button>
      </div>
      {wide && (
        <>
          <canvas width={480} height={80} aria-hidden="true" className="mt-2 block h-10 w-full rounded-[6px] bg-stone/6" />
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 [&>dd]:text-right [&>dd]:font-semibold [&>dt]:text-mist">
            <dt>While you scroll</dt><dd data-scroll />
            <dt>Lowest</dt><dd data-lowest />
            <dt>You are here</dt><dd data-place className="truncate" />
          </dl>
          <p className="mt-3 border-t border-stone/14 pt-2.5 font-semibold">Where it stopped</p>
          <p data-none className="text-mist empty:hidden" />
          <ul>
            {[0, 1, 2, 3].map((i) => (
              <li key={i} data-stop hidden className="flex justify-between gap-3 [&[hidden]]:hidden"><span className="truncate text-mist" /><span className="shrink-0 font-semibold text-lamp tabular-nums" /></li>
            ))}
          </ul>
          <div className="mt-2 flex gap-5">
            <button type="button" onClick={() => void (sum.current = empty())} className="min-h-9 underline decoration-stone/40 underline-offset-4 hover:decoration-stone">Start again</button>
            <button type="button" onClick={copy} className="min-h-9 underline decoration-stone/40 underline-offset-4 hover:decoration-stone">{copied ? "Copied" : "Copy result"}</button>
          </div>
        </>
      )}
    </div>
  );
}
