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
