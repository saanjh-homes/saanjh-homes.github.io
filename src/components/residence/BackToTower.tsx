"use client";
import { useGo } from "@/components/layout/Curtain";
import { ICONS } from "@/components/ui/Segments";

/** The way out of a home. The menu bar is hidden there, so this stands in its place. */
export function BackToTower({ className = "" }: { className?: string }) {
  const go = useGo();
  return (
    <button type="button" onClick={() => go("/#floors")} className={`glass pointer-events-auto flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full pl-3.5 pr-4 text-[14px] font-semibold text-stone transition-colors duration-500 hover:bg-lamp hover:text-ink ${className}`}>
      {ICONS.back}Back to tower
    </button>
  );
}
