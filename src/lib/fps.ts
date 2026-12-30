import { createStore } from "./store";

/** The FPS meter for tests. Visitors never see it: it is switched on with ?fps at the end of an address, and off with ?fps=off or its own cross. */
export const meter = createStore({ on: false });

const KEY = "saanjh-fps";
const kept = (value?: string) => {
  // a browser may refuse to keep anything
  try {
    if (value === undefined) return sessionStorage.getItem(KEY);
    sessionStorage.setItem(KEY, value);
  } catch {}
  return null;
};
/** on or off for this tab, also after a reload */
export function switchMeter(on: boolean) {
  kept(on ? "1" : "0");
  meter.set({ on });
}
export function readMeter() {
  const asked = new URLSearchParams(window.location.search).get("fps");
  if (asked !== null) switchMeter(asked !== "off" && asked !== "0");
  else if (kept() === "1") meter.set({ on: true });
}
