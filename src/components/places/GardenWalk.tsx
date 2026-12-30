"use client";
import { useRef } from "react";
import { GARDEN_STOPS } from "@/data/explore";
import { prefersReduced } from "@/lib/gsap";
import { timed } from "@/lib/pace";
import { gardenWay } from "@/webgl/places/garden";
import type { PictureWorld } from "@/webgl/places/PictureWorld";
import { PlaceStills } from "./PlaceStills";
import { WalkFrame } from "./WalkFrame";
import { usePlaceWalk, type Built } from "./usePlaceWalk";

const way = timed(gardenWay);
const build = async (canvas: HTMLCanvasElement, small: boolean, onLost: () => void): Promise<Built<PictureWorld>> => {
  const [{ PictureWorld }, { Guide }, g] = await Promise.all([import("@/webgl/places/PictureWorld"), import("@/webgl/places/Guide"), import("@/webgl/places/garden")]);
  const world = new PictureWorld(g.GARDEN, { canvas, small, calm: prefersReduced(), onLost });
  const course = g.gardenWay();
  world.share = course.share;
  return { world, guide: new Guide(world, course, (w, t) => g.gardenMoves(w, course, t)) };
};

/** Up the stair of the step garden in the evening, to the pergola and the sunset. */
export function GardenWalk() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const walk = usePlaceWalk<PictureWorld>({ id: "garden-walk", section, canvas, ...way(), build });
  if (walk.flat) return <PlaceStills stops={GARDEN_STOPS} />;
  return <WalkFrame id="garden-walk" place="step-garden" label="A walk up the step garden" stops={GARDEN_STOPS} walk={walk} section={section} canvas={canvas} />;
}
