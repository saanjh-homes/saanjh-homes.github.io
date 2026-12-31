"use client";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { whenAwake } from "@/lib/awake";
import { canDrawTower } from "@/lib/canDraw";
import { ui } from "@/lib/director";
import { file } from "@/lib/file";
import { gsap, prefersReduced } from "@/lib/gsap";
import type { Pose, TowerModel } from "@/webgl/tower/TowerModel";
import { isSmall } from "@/components/world/useWorld";

type Props = {
  pose: Pose;
  /** says in words what the picture shows */
  label: string;
  className?: string;
  /** degrees a second while nobody touches it */
  idle?: number;
  /** the visitor can turn it with the mouse or a finger */
  turn?: boolean;
  /** a click on a floor, 1 to 40 */
  onFloor?: (floor: number) => void;
  /** called before every picture, for things that follow the scroll. Give back a pose to use it */
  follow?: () => Pose | void;
  /**
   * A finished picture of the model in its first position, made by website-tools/model_stills.py. It is there at once, the 3D model takes its place later.
   * wide and tall: how far the tower stands beside the middle, -1 to 1. wideFrom: the screens that get the wide picture
   */
  still?: { name: string; wide?: number; tall?: number; wideFrom?: string };
  /** a picture for visitors without 3D graphics, and without JavaScript if there is no `still` */
  children?: ReactNode;
};

/** The tower as a 3D model on a page. It loads when it comes near the screen and rests when it is out of sight. */
export function Tower({ pose, label, className = "", idle = 2.2, turn = false, onFloor, follow, still, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<TowerModel | null>(null);
  const live = useRef({ pose, follow, idle });
  const [ready, setReady] = useState(false);
  const [near, setNear] = useState(false);
  /** the finished picture goes when the model has come in completely */
  const [over, setOver] = useState(false);
  const [failed, setFailed] = useState(false);
  const calm = ui.use((s) => s.calm);
  useEffect(() => {
    live.current = { pose, follow, idle };
  });

  useEffect(() => {
    let off: (() => void) | null = null;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      off = whenAwake(() => setNear(true));
    }, { rootMargin: "60% 0px" });
    if (box.current) io.observe(box.current);
    return () => {
      io.disconnect();
      off?.();
    };
  }, []);
  useEffect(() => {
    const [el, host] = [canvas.current, box.current];
    if (!near || !el || !host) return;
    let gone = false;
    let seen = true;
    let tick: ((t: number) => void) | null = null;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    const ro = new ResizeObserver(() => model.current?.resize(host.clientWidth, host.clientHeight));
    const start = async () => {
      // drawn by the processor it would slow the whole page down: the finished picture stays
      if (!canDrawTower()) throw new Error("no graphics card");
      const first = () => live.current.follow?.() ?? live.current.pose;
      const { TowerModel, buildShape, loadPictures } = await import("@/webgl/tower/TowerModel");
      const [shape, pictures] = await Promise.all([buildShape(isSmall()), loadPictures(isSmall())]);
      if (gone) return;
      const m = new TowerModel(el, isSmall(), first(), shape, pictures);
      model.current = m;
      m.resize(host.clientWidth, host.clientHeight);
      await m.warm();
      if (gone) return;
      let last = gsap.ticker.time;
      tick = (time) => {
        const dt = Math.min(0.06, Math.max(0.001, time - last));
        last = time;
        if (!seen || document.hidden) return;
        const { pose: p, follow: f, idle: i } = live.current;
        m.idle = i;
        m.calm = prefersReduced() || ui.get().calm;
        m.pose(f?.() ?? p);
        m.frame(dt, time);
      };
      gsap.ticker.add(tick);
      io.observe(host);
      ro.observe(host);
      if (process.env.NODE_ENV !== "production") Object.assign(window, { towerModel: m });
      setReady(true);
      // without motion there is no soft change whose end could take the finished picture away
      if (prefersReduced()) setOver(true);
    };
    void start().catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      if (tick) gsap.ticker.remove(tick);
      io.disconnect();
      ro.disconnect();
      model.current?.dispose();
      model.current = null;
      setReady(false);
    };
  }, [near]);

  const hold = useRef<{ x: number; y: number; t: number; id: number; moved: number } | null>(null);
  const down = (e: PointerEvent) => {
    if (e.button === 0) hold.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, moved: 0 };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    if (!h || !turn || h.id !== e.pointerId) return;
    const dx = e.clientX - h.x;
    h.moved += Math.abs(dx);
    if (h.moved < 5) return;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
    model.current?.grab(dx / e.currentTarget.clientWidth, (e.timeStamp - h.t) / 1000);
    hold.current = { ...h, x: e.clientX, t: e.timeStamp };
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    hold.current = null;
    model.current?.letGo();
    if (!h || h.moved > 5 || !onFloor || e.type !== "pointerup") return;
    const r = e.currentTarget.getBoundingClientRect();
    const f = model.current?.floorAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    if (f) onFloor(f);
  };
  return (
    <div ref={box} role="img" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className={`${turn ? "cursor-grab touch-pan-y select-none active:cursor-grabbing" : ""} ${className}`} data-calm={calm || undefined}>
      {children && <div className={`absolute inset-0 ${failed ? "" : still ? "hidden" : "hidden plain:block"}`}>{children}</div>}
      {still && !failed && !over && (
        <picture>
          <source media={still.wideFrom ?? "(min-width: 640px) and (min-aspect-ratio: 11/10)"} srcSet={file(`/img/model/${still.name}-wide.avif`)} />
          <img src={file(`/img/model/${still.name}-tall.avif`)} alt="" fetchPriority="high" draggable={false} style={{ "--tall": still.tall ?? 0, "--wide": still.wide ?? 0 } as CSSProperties} className="pointer-events-none absolute left-[calc(50%+var(--tall)*50%)] top-0 h-full w-auto max-w-none -translate-x-1/2 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)] wide:left-[calc(50%+var(--wide)*50%)]" />
        </picture>
      )}
      <canvas ref={canvas} aria-hidden="true" onTransitionEnd={() => setOver(true)} className={`absolute inset-0 size-full transition-opacity duration-[1400ms] ${ready ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
