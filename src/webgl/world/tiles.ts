import { unpack, type TileJob } from "./tiles.worker";

/** Tile pictures as plain points, unpacked by a helper beside the page. Without the helper (old browsers) the page does it itself. */
export class Tiles {
  private readonly helper: Worker | null;
  private readonly waiting = new Map<number, { ok: (d: Uint8ClampedArray) => void; bad: (e: unknown) => void }>();
  private n = 0;
  constructor() {
    this.helper = typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" ? new Worker(new URL("./tiles.worker.ts", import.meta.url), { type: "module" }) : null;
    if (!this.helper) return;
    this.helper.onmessage = (e: MessageEvent<{ id: number; d?: Uint8ClampedArray; error?: string }>) => {
      const w = this.waiting.get(e.data.id);
      this.waiting.delete(e.data.id);
      if (e.data.d) w?.ok(e.data.d);
      else w?.bad(new Error(e.data.error));
    };
    this.helper.onerror = () => {
      this.waiting.forEach((w) => w.bad(new Error("tiles")));
      this.waiting.clear();
    };
  }
  get(url: string, size: number, rough: number | null): Promise<Uint8ClampedArray> {
    const job: TileJob = { id: ++this.n, url: new URL(url, location.href).href, size, rough };
    const here = () => unpack(job, document.createElement("canvas"));
    if (!this.helper) return here();
    return new Promise<Uint8ClampedArray>((ok, bad) => {
      this.waiting.set(job.id, { ok, bad });
      this.helper!.postMessage(job);
    }).catch(here);
  }
  dispose() {
    this.helper?.terminate();
    this.waiting.clear();
  }
}
