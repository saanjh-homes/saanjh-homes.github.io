/** where a camera stood (plan metres) and looked (degrees) */
export type Key = readonly [x: number, y: number, z: number, yaw: number, pitch: number];

/** The soft line through a row of places, `u` counted in places: 3.5 = half way between the fourth and the fifth. The same line stands in website-tools/places/between.py (`pose`). */
export const along = (keys: readonly Key[], u: number): Key => {
  const n = keys.length;
  const i = Math.min(n - 2, Math.max(0, Math.floor(u)));
  const f = u - i;
  const [a, b, c, d] = [keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(n - 1, i + 2)]];
  const round = (j: number) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f ** 3);
  return [round(0), round(1), round(2), round(3), round(4)];
};
