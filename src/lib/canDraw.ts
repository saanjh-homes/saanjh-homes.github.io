/**
 * What the graphics of this visitor can do. full = everything, part = the tower but not the rooms (very old graphics chips),
 * slow = the processor draws because there is no graphics card or the browser may not use it, none = no 3D at all
 */
export type Graphics = "full" | "part" | "slow" | "none";

/** names of programs that draw with the processor: Chrome, Linux, Windows and macOS */
const BY_PROCESSOR = /swiftshader|llvmpipe|softpipe|swrast|software|basic render/i;
let known: Graphics | null = null;

function look(): Graphics {
  // in the development version the messages can be looked at with /?graphics=slow and /?graphics=none
  const asked = process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).get("graphics");
  if (asked === "slow" || asked === "none") return asked;
  try {
    const open = (strict: boolean) => document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: strict });
    // the browser itself refuses the strict question when it would be slow
    const quick = open(true);
    const gl = quick ?? open(false);
    if (!gl) return "none";
    let name = String(gl.getParameter(gl.RENDERER));
    // Chrome and Safari tell the real name only here. It never leaves the browser
    if (/^webkit/i.test(name)) name = String(gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
    const rooms = gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) >= 16 && !!gl.getExtension("EXT_color_buffer_float");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !quick || BY_PROCESSOR.test(name) ? "slow" : rooms ? "full" : "part";
  } catch {
    return "none";
  }
}

/** asked once for each visit of the site: the question costs time */
export const graphics = () => (known ??= look());
/** the rooms and the walks */
export const canDraw = () => graphics() === "full";
/** the tower */
export const canDrawTower = () => canDraw() || graphics() === "part";
