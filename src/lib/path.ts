"use client";
import { usePathname } from "next/navigation";

/** The address without the slash at the end: GitHub Pages uses /about/, a Node server /about. */
export const usePath = () => usePathname().replace(/(.)\/$/, "$1");

/** Is this link the open page ("page"), or does the open page lie below it ("true": Homes, while one of the homes is open)? */
export const openAt = (path: string, href: string): "page" | "true" | undefined => (href === path ? "page" : href !== "/" && path.startsWith(`${href}/`) ? "true" : undefined);
