/** Browsers keep the files of world/ for a week. Files that were made again under their old name get a new number here (flight/, step-garden/, view/, the night of scene/), or a visitor sees the old picture with the new code */
export const MADE = "?v=4";
/** a picture as plain points: no change of colours, upside down as the graphics card wants it */
export const bitmap = async (from: string | Blob, flip = true) => {
  let file = from;
  if (typeof file === "string") {
    const r = await fetch(file);
    if (!r.ok) throw new Error(`${file}: ${r.status}`);
    file = await r.blob();
  }
  return createImageBitmap(file, { imageOrientation: flip ? "flipY" : "none", premultiplyAlpha: "none", colorSpaceConversion: "none" });
};
