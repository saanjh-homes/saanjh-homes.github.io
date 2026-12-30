import { bitmap } from "./bitmap";

/** Unpacks one tile picture beside the page: reading out a million points would stop the picture for a moment. rough = how matt it is, goes into the fourth channel */
export type TileJob = { id: number; url: string; size: number; rough: number | null };
export async function unpack({ url, size, rough }: TileJob, canvas: OffscreenCanvas | HTMLCanvasElement) {
  const b = await bitmap(url);
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d", { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  g.globalCompositeOperation = "copy";
  g.drawImage(b, 0, 0, size, size);
  b.close();
  const d = g.getImageData(0, 0, size, size).data;
  if (rough !== null) for (let p = 3; p < d.length; p += 4) d[p] = Math.min(255, rough * 255 + (d[p - 2] - 150) * -0.12);
  return d;
}
if (typeof document === "undefined") {
  self.onmessage = async (e: MessageEvent<TileJob>) => {
    try {
      const d = await unpack(e.data, new OffscreenCanvas(1, 1));
      self.postMessage({ id: e.data.id, d }, { transfer: [d.buffer] });
    } catch (error) {
      self.postMessage({ id: e.data.id, error: String(error) });
    }
  };
}
