"use client";
import { useCallback, type RefObject } from "react";

/** How far the page has come through a tall section, 0 to 1: 0 when its top reaches the top of the screen, 1 when its end reaches the bottom. */
export function useProgress(ref: RefObject<HTMLElement | null>) {
  return useCallback(() => {
    const el = ref.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
  }, [ref]);
}
