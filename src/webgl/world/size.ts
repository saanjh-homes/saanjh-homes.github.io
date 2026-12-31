/**
 * How many points a 3D picture gets. The canvas is as fine as the screen, up to 4K. The picture itself has a fixed budget, so a large screen is as smooth as a small one;
 * when nothing moves, many pictures are added together (post.ts) and the canvas becomes as sharp as the screen can show.
 */
const CANVAS = 8.3e6;
const PICTURE = 3.7e6;
const SMALL = 2.6e6;
/** the smallest part of the budget. Even then the picture gets as sharp as the screen when the visitor stands still */
const LEAST = 0.5;
/** milliseconds of smooth movement before a smaller picture may grow again. Three times as long after every time it was too much */
const PROOF = 1800;
/** milliseconds for one picture, with some air left for the page itself */
const GOAL = 12.5;

export class Size {
  /** part of the budget this computer can draw smoothly */
  private scale = 1;
  private slow = 0;
  private smooth = 0;
  private proof = PROOF;
  constructor(private readonly small: boolean) {}
  /** points of the canvas for each CSS pixel, and size of the picture and the canvas in points */
  fit(w: number, h: number) {
    const area = w * h;
    const ratio = Math.min(window.devicePixelRatio || 1, this.small ? 1.5 : 3, Math.sqrt((this.small ? SMALL : CANVAS) / area));
    const k = Math.min(ratio, Math.sqrt((this.small ? SMALL : PICTURE) / area)) * this.scale;
    // the canvas takes whole points, always rounded down
    return { ratio, out: [Math.floor(w * ratio), Math.floor(h * ratio)] as const, size: [Math.round(w * k), Math.round(h * k)] as const };
  }
  /** One picture took this long at full size, tried out before anybody sees it: a slower card starts with the right size, not after a second of stutter. Answers true when the size has changed */
  expect(ms: number) {
    if (ms <= GOAL) return false;
    // the time grows with the number of points, that is with the square of the size
    this.scale = Math.max(LEAST, Math.sqrt(GOAL / ms));
    return true;
  }
  /** Slower computers get fewer points, not less light. Answers true when the size has changed. One slow picture (something loads) does not count, only a slow half second */
  measure(ms: number) {
    this.slow = ms > 23 && ms < 120 ? this.slow + ms : Math.max(0, this.slow - ms * 0.6);
    this.smooth = ms < 19 ? this.smooth + ms : 0;
    if (this.slow < 650 || this.scale <= LEAST) return false;
    this.scale = Math.max(LEAST, this.scale * 0.8);
    this.slow = 0;
    this.proof *= 3;
    return true;
  }
  /**
   * Asked when the visitor comes to rest: everything has moved smoothly, so there may be more points the next time. The first try before anybody sees the picture is often too careful,
   * and one busy moment of the computer is not a reason for a soft picture until the end of the visit. Answers true when the size has changed
   */
  grow() {
    if (this.scale >= 1 || this.smooth < this.proof) return false;
    this.scale = Math.min(1, this.scale * 1.14);
    this.smooth = 0;
    return true;
  }
}
