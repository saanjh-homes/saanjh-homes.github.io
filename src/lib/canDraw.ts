/** can this browser show 3D at all? */
export const canDraw = () => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ok = !!gl && gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) >= 16 && !!gl.getExtension("EXT_color_buffer_float");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
};
