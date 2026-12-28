"use client";
import { useSyncExternalStore } from "react";

const thisYear = () => new Date().getFullYear();
/** a tab that stayed open over New Year looks again when the visitor comes back to it */
const listen = (call: () => void) => {
  document.addEventListener("visibilitychange", call);
  return () => document.removeEventListener("visibilitychange", call);
};

/** The year of today. The pages are finished files, so without this the year of the last build would stay. `built` is that year: it stands there until the scripts run. */
export function Year({ built }: { built: number }) {
  return <>{useSyncExternalStore(listen, thisYear, () => built)}</>;
}
