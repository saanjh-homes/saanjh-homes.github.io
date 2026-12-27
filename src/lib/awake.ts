/**
 * Heavy work (3D models, the lower part of the homepage) waits for the first sign of a visitor: mouse, finger, wheel or key.
 * If nobody moves it starts by itself after a quiet moment. So text and pictures are never late, also on a slow phone.
 */
const SIGNS = ["pointermove", "pointerdown", "touchstart", "wheel", "keydown", "scroll"] as const;
/** true from the first sign on, so the next page does not wait again. A link to a part of the page needs that part at once */
let awake = typeof window !== "undefined" && window.location.hash.length > 1;
export const isAwake = () => awake;
// heard all the time, also after a quiet moment has already started the heavy work: otherwise "Back to tower" waits nine seconds for the floors.
// Not the scroll: the browser and the page also scroll by themselves
if (typeof window !== "undefined")
  SIGNS.filter((s) => s !== "scroll").forEach((s) => window.addEventListener(s, () => void (awake = true), { passive: true, once: true }));

/** @param quiet how long to wait without a sign, in milliseconds */
export function whenAwake(call: () => void, quiet = 4000) {
  if (awake) {
    call();
    return () => undefined;
  }
  let timer = 0;
  const stop = () => {
    window.clearTimeout(timer);
    SIGNS.forEach((s) => window.removeEventListener(s, sign));
  };
  const go = () => {
    stop();
    call();
  };
  const sign = () => {
    awake = true;
    go();
  };
  SIGNS.forEach((s) => window.addEventListener(s, sign, { passive: true }));
  timer = window.setTimeout(go, quiet);
  return stop;
}
