"use client";
import { tour } from "@/lib/tour";
import { Explorer } from "./Explorer";
import { Home3D } from "./Home3D";

/** The 3D home where the browser can draw it, the finished pictures everywhere else. */
export function Residence() {
  return tour.use((s) => s.webgl) ? <Home3D /> : <Explorer />;
}
