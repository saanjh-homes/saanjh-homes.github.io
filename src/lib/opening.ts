import { createStore } from "./store";

/**
 * The start of the homepage: a loader over the whole screen, and only when it is over do the menu and the words come (Jay, 31 December 2026).
 * `on` = the loader stands. The class "opening" on <html> says the same to the styles, and is there before the first script (layout.tsx), so no word flashes up.
 * A link to a part of the page (/#floors) comes without it.
 */
export const opening = createStore({ on: true });
/** how much of the tower picture has arrived, 0 to 1, and whether there is a picture to show. Set by the stage behind the loader */
export const arriving = { part: () => 0, done: false };

const root = () => document.documentElement.classList;
export const beginOpening = () => {
  // "opened" already: the scripts came so late that the page has opened by itself (layout.tsx). Then the loader does not come back over the words
  const wanted = window.location.hash.length < 2 && !root().contains("opened");
  root().toggle("opening", wanted);
  root().remove("opened");
  opening.set({ on: wanted });
};
export const endOpening = () => {
  if (root().contains("opening")) root().replace("opening", "opened");
  opening.set({ on: false });
};
