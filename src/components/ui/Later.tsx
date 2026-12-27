"use client";
import { Suspense, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { isAwake, whenAwake } from "@/lib/awake";
import { giveUp, sleep, wake } from "@/lib/standing";

let sign: Promise<void> | null = null;
/** resolves when the visitor moves, or after a long quiet moment */
const visitor = () => (sign ??= new Promise((done) => whenAwake(done, 9000)));

function Gate({ until, children, onStand }: { until: Promise<void> | null; children: ReactNode; onStand: () => void }) {
  // the finished HTML stays on the screen while this waits, only its scripts come later
  if (until) use(until);
  useEffect(() => onStand(), [onStand]);
  return children;
}

/** For everything below the first screen of a long page: it is complete HTML from the beginning, and gets its movement when somebody is there to see it. */
export function Later({ children }: { children: ReactNode }) {
  // decided once: a part that began to wait has to end the same way
  const [until] = useState(() => (typeof window !== "undefined" && !isAwake() ? visitor() : null));
  const stands = useRef(false);
  const stand = useCallback(() => {
    stands.current = true;
    wake();
  }, []);
  useEffect(() => {
    // after a change of pages the children are ready before this runs
    if (!stands.current) sleep();
    return () => {
      stands.current = false;
      giveUp();
    };
  }, []);
  return (
    <Suspense fallback={null}>
      <Gate until={until} onStand={stand}>{children}</Gate>
    </Suspense>
  );
}
