/** Calls once when an element comes into view (or has already been passed). One observer for the whole site: much lighter than a ScrollTrigger for every line of text. */
const waiting = new WeakMap<Element, () => void>();
let eye: IntersectionObserver | null = null;

export function whenSeen(el: Element, call: () => void) {
  eye ??= new IntersectionObserver(
    (list) => {
      for (const e of list) {
        if (!e.isIntersecting && e.boundingClientRect.top > 0) continue;
        const run = waiting.get(e.target);
        waiting.delete(e.target);
        eye?.unobserve(e.target);
        run?.();
      }
    },
    { rootMargin: "0px 0px -13% 0px" },
  );
  waiting.set(el, call);
  eye.observe(el);
  return () => {
    waiting.delete(el);
    eye?.unobserve(el);
  };
}
