/**
 * The finish of the rooms: fine plaster, contact shadows, soft cloth, clean daylight, calm pool water.
 * On for the whole site since Jay's OK on 25 December 2026. `?look=old` in the address shows the look before it, only to compare.
 */
const read = () => {
  try {
    return new URLSearchParams(window.location.search).get("look") !== "old";
  } catch {
    // on the server there is no address
    return true;
  }
};
export const NEW_LOOK = read();
