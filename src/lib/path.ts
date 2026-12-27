"use client";
import { usePathname } from "next/navigation";

/** The address without the slash at the end: GitHub Pages uses /cars/, a Node server /cars. */
export const usePath = () => usePathname().replace(/(.)\/$/, "$1");
