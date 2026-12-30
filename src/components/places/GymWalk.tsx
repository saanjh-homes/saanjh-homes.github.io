"use client";
import { useRef } from "react";
import { GYM } from "@/data/explore";
import { timed } from "@/lib/pace";
import { gymWay } from "@/webgl/places/gym";
import { PlaceStills } from "./PlaceStills";
import { WalkFrame } from "./WalkFrame";
import { usePlaceWalk, type Built } from "./usePlaceWalk";

const way = timed(gymWay);
const build = async (canvas: HTMLCanvasElement, small: boolean, onLost: () => void): Promise<Built> => {
  const [{ PlaceWorld }, { Guide }, g] = await Promise.all([import("@/webgl/places/PlaceWorld"), import("@/webgl/places/Guide"), import("@/webgl/places/gym")]);
  const world = new PlaceWorld(g.GYM, { canvas, small, onLost });
  const course = g.gymWay();
  return { world, guide: new Guide(world, course, (w, t) => g.gymMoves(w, course, t)) };
};

/** Through the gym. The walk begins in the afternoon sun and ends in the evening. */
export function GymWalk() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const walk = usePlaceWalk({ id: "gym-walk", section, canvas, ...way(), build });
  if (walk.flat) return <PlaceStills stops={GYM} />;
  return <WalkFrame id="gym-walk" place="gym" label="A walk through the gym" stops={GYM} walk={walk} section={section} canvas={canvas} />;
}
