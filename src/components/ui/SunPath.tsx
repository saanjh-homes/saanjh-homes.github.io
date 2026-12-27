"use client";
import { useMemo, useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { director, ui } from "@/lib/director";
import { clock } from "@/lib/sun";

type Props = { width?: number; height?: number; className?: string };

/** The sun's way over the visitor's day. Above the line it is day, below it is night. The dot follows the scene. */
export function SunPath({ width = 230, height = 46, className }: Props) {
  const report = ui.use((s) => s.report);
  const dot = useRef<SVGCircleElement>(null);
  const shape = useMemo(() => {
    void report;
    const { rise, set } = director.day;
    const mid = (rise + set) / 2;
    const zero = Math.cos(((set - mid) / 12) * Math.PI);
    const e = (h: number) => Math.cos(((h - mid) / 12) * Math.PI) - zero;
    const k = (height - 14) / 2;
    const base = 7 + (1 - zero) * k;
    const at = (h: number): [number, number] => [4 + ((h - mid + 12) / 24) * (width - 8), base - e(h) * k];
    const line = (a: number, b: number) =>
      Array.from({ length: 33 }, (_, i) => at(a + ((b - a) * i) / 32))
        .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
        .join("");
    return { rise, set, mid, base, at, day: line(rise, set), night: line(mid - 12, rise) + line(set, mid + 12) };
  }, [report, width, height]);

  useGSAP(
    () => {
      let last = -1;
      const move = () => {
        const h = ((director.hour - shape.mid + 12) % 24 + 24) % 24 + shape.mid - 12;
        if (!dot.current || Math.abs(h - last) < 0.004) return;
        last = h;
        const [x, y] = shape.at(h);
        dot.current.setAttribute("cx", x.toFixed(1));
        dot.current.setAttribute("cy", y.toFixed(1));
        dot.current.setAttribute("fill", h >= shape.rise && h <= shape.set ? "#ffc27a" : "currentColor");
      };
      gsap.ticker.add(move);
      return () => gsap.ticker.remove(move);
    },
    { dependencies: [shape], revertOnUpdate: true },
  );

  return (
    <svg role="img" aria-label={`Sun path: sunrise ${clock(shape.rise)}, sunset ${clock(shape.set)}`} width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="none" stroke="currentColor" className={`shrink-0 overflow-visible ${className ?? ""}`}>
      <path d={`M0 ${shape.base.toFixed(1)}H${width}`} strokeOpacity=".45" />
      <path d={shape.day} strokeWidth="1.5" />
      <path d={shape.night} strokeOpacity=".5" />
      <circle ref={dot} cx={-20} cy={0} r="5" stroke="none" />
    </svg>
  );
}
