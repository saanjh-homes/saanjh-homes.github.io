/** The lower part of the homepage comes to life a little later (components/ui/Later.tsx). Until then no scroll position below it is right. */
let stands = true;
const waiting = new Set<() => void>();
const always = new Set<() => void>();

export const pageStands = () => stands;
export const sleep = () => {
  stands = false;
};
const release = () => {
  stands = true;
  const list = [...waiting];
  waiting.clear();
  list.forEach((f) => f());
};
/** everything is there: whoever wanted to measure or to scroll does it now */
export const wake = () => {
  release();
  always.forEach((f) => f());
};
/** the page goes away before its lower part came: nobody has to wait any more */
export const giveUp = release;
/** once: at once if the page stands, otherwise as soon as it does */
export const whenStands = (call: () => void) => {
  if (stands) call();
  else waiting.add(call);
};
/** every time the lower part comes to life. In development React starts each part twice */
export const onStand = (call: () => void) => {
  always.add(call);
  return () => void always.delete(call);
};
