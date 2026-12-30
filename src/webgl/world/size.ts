/**
 * How many points a 3D picture gets. The canvas is as fine as the screen, up to 4K. The picture itself has a fixed budget, so a large screen is as smooth as a small one;
 * when nothing moves, many pictures are added together (post.ts) and the canvas becomes as sharp as the screen can show.
 */
const CANVAS = 8.3e6;
const PICTURE = 3.7e6;
const SMALL = 2.6e6;

export class Size {
  /** part of the budget this computer can draw smoothly */
  private scale = 1;
  private slow = 0;
  constructor(private readonly small: boolean) {}
  /** points of the canvas for each CSS pixel, and size of the picture and the canvas in points */
  fit(w: number, h: number) {
    const area = w * h;
    const ratio = Math.min(window.devicePixelRatio || 1, this.small ? 1.5 : 3, Math.sqrt((this.small ? SMALL : CANVAS) / area));
    const k = Math.min(ratio, Math.sqrt((this.small ? SMALL : PICTURE) / area)) * this.scale;
    // the canvas takes whole points, always rounded down
    return { ratio, out: [Math.floor(w * ratio), Math.floor(h * ratio)] as const, size: [Math.round(w * k), Math.round(h * k)] as const };
  }
  /** Slower computers get fewer points, not less light. Answers true when the size has changed. One slow picture (something loads) does not count, only a slow half second */
  measure(ms: number) {
    this.slow = ms > 23 && ms < 120 ? this.slow + ms : Math.max(0, this.slow - ms * 0.6);
    if (this.slow < 650 || this.scale <= 0.6) return false;
    this.scale = Math.max(0.6, this.scale * 0.8);
    this.slow = 0;
    return true;
  }
}
