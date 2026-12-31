/** Numbers of the building that many parts need. */
export const FLOOR_H = 3.45;
/** the floor of a home above the ground, in metres */
export const floorBase = (f: number) => 8.4 + (f - 1) * FLOOR_H;
/** night pictures are stored four times brighter, so that dark tones stay smooth */
export const strength = (image: string) => (image.endsWith("night") ? 0.25 : 1);
