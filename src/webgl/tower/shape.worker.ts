import { towerShape } from "./shape";

/** builds the tower beside the page, so scrolling never stops for it */
self.onmessage = (e: MessageEvent<{ n: number; rich: boolean }>) => {
  const s = towerShape(e.data.n, e.data.rich);
  (self as unknown as Worker).postMessage(s, Object.values(s).flatMap((m) => Object.values(m).map((a) => a.buffer)));
};
