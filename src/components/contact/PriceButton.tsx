"use client";
import type { HomeKey } from "@/data/floors";
import { PRICE } from "@/data/site";
import { askPrice } from "@/lib/contact";

/** Stands where a price would be: opens the contact form over the page, already filled in with what the visitor looks at. */
export function PriceButton({ className = "cta", home, floor, car, children = PRICE }: { className?: string; home?: HomeKey; floor?: number; car?: string; children?: string }) {
  return <button type="button" aria-haspopup="dialog" className={className} onClick={() => askPrice({ home, floor, car })}>{children}</button>;
}
