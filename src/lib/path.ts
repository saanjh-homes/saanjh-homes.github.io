"use client";
import { usePathname } from "next/navigation";

/** The address without the slash at the end: GitHub Pages uses /about/, a Node server /about. */
export const usePath = () => usePathname().replace(/(.)\/$/, "$1");
