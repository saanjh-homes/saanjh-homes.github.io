/**
 * Work for the graphics card in small pieces: a few milliseconds for each picture of the page. Everything that is new in a scene (textures, programs, reflections)
 * is handed over here before it is seen. Done all at once, at the moment it comes into view, the picture would stand still.
 */
export class Chores {
  private readonly list: { job: () => void; done: () => void }[] = [];
  private on = false;
  private over = false;
  /** @param each milliseconds for one picture of the page */
  constructor(private readonly each = 4) {}
  add(job: () => void): Promise<void> {
    return new Promise((done) => {
      if (this.over) return done();
      this.list.push({ job, done });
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
    const end = performance.now() + this.each;
    do {
      const c = this.list.shift();
      if (!c) break;
      if (!this.over) c.job();
      c.done();
    } while (performance.now() < end);
    this.on = this.list.length > 0;
    if (this.on) this.next();
  };
  /** what is left is not needed any more */
  stop() {
    this.over = true;
    this.list.splice(0).forEach((c) => c.done());
  }
}
