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
  // a browser without a picture to show (hidden window) never answers: do not wait for ever
  const go = () => {
    stop();
    call();
  };
  const timer = window.setTimeout(go, 250);
  const stop = () => {
    window.cancelAnimationFrame(id);
    window.clearTimeout(timer);
  };
  // the second frame begins when the first one has been drawn
  id = window.requestAnimationFrame(() => (id = window.requestAnimationFrame(go)));
  return stop;
}
