import type { Spot } from "./way";

/** What a walk needs from the picture it leads through. Two kinds: `PlaceWorld` is built from 3D parts, `PictureWorld` from finished pictures that keep their depth. */
export interface Stage {
  /** where the visitor stands and looks */
  pose: Spot;
  ready: boolean;
  /** width of the screen divided by its height */
  readonly aspect: number;
  /** 1 = this place is outside, in front of a hall that is cut open, 0 = inside. Not there: always inside */
  outside?(p: Spot): number;
  /** degrees the head may turn to the sides and up or down. Not there: free */
  readonly reach?: [number, number];
  /** 0 to 1, how far the way is loaded. Not there: all of it */
  readonly until?: number;
  /** a place close by (0 to 1 on the way) that is better to stand still. Not there: all places are the same */
  calmAt?(p: number): number;
  /** `stand` puts the visitor at a place with a lot to draw, to try out how fast this computer is */
  start(onStep?: (part: number) => void, stand?: () => void): Promise<void>;
  /** the next picture comes softly over the one on screen now */
  dissolve(): void;
  /** answers whether something was drawn */
  frame(dt: number, moving: boolean): boolean;
  measure(ms: number): void;
  resize(w: number, h: number): void;
  dispose(): void;
}
