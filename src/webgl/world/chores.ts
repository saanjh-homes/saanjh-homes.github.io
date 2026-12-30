import { stillFor } from "@/lib/scroll";

type Chore = { job: () => void; done: () => void; mb: number; always: boolean };
/**
 * Work for the graphics card in small pieces: a few milliseconds for each picture of the page. Everything that is new in a scene (textures, programs, reflections)
 * is handed over here before it is seen. Done all at once, at the moment it comes into view, the picture would stand still.
 * While the page scrolls the pieces are smaller still: the card has the next picture of the page to draw as well.
 */
export class Chores {
  private readonly list: Chore[] = [];
  private on = false;
  private over = false;
  /** the visitor looks at a loader: nothing else moves, so the pieces may be larger and he waits less */
  hurry = false;
  /**
   * @param mb how much goes to the card, in megabytes. The time alone does not tell: the card works on it after the page has gone on, and the next big piece waits for it
   * @param always this has to happen even when the rest is not needed any more
   */
  add(job: () => void, mb = 0, always = false): Promise<void> {
    return new Promise((done) => {
      if (this.over) {
        if (always) job();
        return done();
      }
      this.list.push({ job, done, mb, always });
      if (this.on) return;
      this.on = true;
      this.next();
    });
  }
  get empty() {
    return !this.list.length;
  }
  private next() {
    // a page in the background gets no pictures, but it may still get ready
    if (document.hidden) window.setTimeout(this.run, 30);
    else requestAnimationFrame(this.run);
  }
  private readonly run = () => {
    const moves = stillFor() < 200;
    const fast = this.hurry && !moves;
    const end = performance.now() + (moves ? 2 : fast ? 14 : 4);
    let room = moves ? 3 : fast ? 48 : 12;
    do {
      const c = this.list.shift();
      if (!c) break;
      if (!this.over) c.job();
      room -= c.mb;
      c.done();
    } while (room > 0 && performance.now() < end);
    this.on = this.list.length > 0;
    if (this.on) this.next();
  };
  /** what is left is not needed any more */
  stop() {
    this.over = true;
    this.list.splice(0).forEach((c) => {
      if (c.always) c.job();
      c.done();
    });
  }
}
