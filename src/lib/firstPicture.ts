/**
 * Something that moves parts of the first screen (a held section is put into a box) waits until the browser has shown the page once.
 * On a fast line the scripts can be quicker than the first picture. Then the visitor saw only the menu, and the words a moment later.
 * On every later page, and when the visitor comes back to a place further down, it starts at once.
 * @returns stops the waiting
 */
export function afterFirstPicture(call: () => void) {
  if (performance.getEntriesByType("paint").length || document.hidden || window.scrollY > 0) {
    call();
    return () => undefined;
  }
  let id = 0;
  // The browser tells when the first picture is really on the screen. With a graphics card that is a little later than the next frame:
  // what is moved before counts as new, and the phone speed test fell from 100 to 87 (31 December 2026).
  const seen = new PerformanceObserver(() => {
    id = window.requestAnimationFrame(go);
  });
  // a browser without a picture to show (hidden window) never answers: do not wait for ever
  const timer = window.setTimeout(go, 400);
  const stop = () => {
    seen.disconnect();
    window.cancelAnimationFrame(id);
    window.clearTimeout(timer);
  };
  function go() {
    stop();
    call();
  }
  seen.observe({ type: "paint", buffered: true });
  return stop;
}
