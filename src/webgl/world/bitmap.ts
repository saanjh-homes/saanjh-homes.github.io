import { file } from "@/lib/file";

/** a picture as plain points: no change of colours, upside down as the graphics card wants it */
export const bitmap = async (from: string | Blob, flip = true) => {
  let data = from;
  if (typeof data === "string") {
    const r = await fetch(file(data));
    if (!r.ok) throw new Error(`${data}: ${r.status}`);
    data = await r.blob();
  }
  return createImageBitmap(data, { imageOrientation: flip ? "flipY" : "none", premultiplyAlpha: "none", colorSpaceConversion: "none" });
};
