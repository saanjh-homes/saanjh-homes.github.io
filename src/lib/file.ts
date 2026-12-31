/**
 * The address of a file in public/, with a mark made from what is in its folder (next.config.ts works the marks out).
 * Browsers keep these files for a week. When a file is made again under its old name, the mark changes and every visitor gets the new one at once.
 * Without it Jay saw the new picture of the gym and then the old 3D gym his browser had kept (31 December 2026). So: never write "/world/..." or "/scene/..." into a request without file().
 */
const MARKS = JSON.parse(process.env.FILE_MARKS ?? "{}") as Record<string, string>;
export const file = (path: string) => {
  const mark = MARKS[path.split("/").slice(1, -1).slice(0, 3).join("/")];
  return mark && !path.includes("?") ? `${path}?v=${mark}` : path;
};
