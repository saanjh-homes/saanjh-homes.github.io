import * as THREE from "three";
import type { Chores } from "./chores";

/** points in one strip: 1 MB */
const STRIP = 262144;
/** Three remembers these settings, so they have to go through it */
type State = { pixelStorei(key: number, value: number | boolean): void };

/** cuts a picture into strips of whole rows and hands them over one by one */
export function strips(chores: Chores, width: number, height: number, put: (y: number, rows: number) => void) {
  const rows = Math.max(1, Math.floor(STRIP / width));
  const all: Promise<void>[] = [];
  for (let y = 0; y < height; y += rows) {
    const n = Math.min(rows, height - y);
    all.push(chores.add(() => put(y, n), (n * width * 4) / 1048576));
  }
  return Promise.all(all);
}

/**
 * Brings a texture to the graphics card before it is seen. A sheet of light has 16 MB, a picture of the flight 50 MB: in one piece the page stands still
 * until the card has taken it. So the card first only makes room, and then gets the picture in strips.
 */
export async function bring(renderer: THREE.WebGLRenderer, chores: Chores, t: THREE.Texture) {
  const pic = t.image as ImageBitmap;
  const { width, height } = pic;
  const whole = width * height <= STRIP * 1.5 || Math.max(width, height) > renderer.capabilities.maxTextureSize;
  // Three makes the room and sets how the texture is read, but leaves the points to us
  t.source.dataReady = whole;
  t.needsUpdate = true;
  await chores.add(() => renderer.initTexture(t), whole ? (width * height * 4) / 1048576 : 1);
  if (whole) return;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const state = renderer.state as unknown as State;
  /** false: the texture was thrown away meanwhile */
  const bound = () => {
    const { __webglTexture } = renderer.properties.get(t) as { __webglTexture?: WebGLTexture };
    if (__webglTexture) renderer.state.bindTexture(gl.TEXTURE_2D, __webglTexture);
    return !!__webglTexture;
  };
  await strips(chores, width, height, (y, rows) => {
    if (!bound()) return;
    state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    state.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, width, rows, gl.RGBA, gl.UNSIGNED_BYTE, pic);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    renderer.state.unbindTexture();
  });
  if (t.generateMipmaps) await chores.add(() => bound() && (gl.generateMipmap(gl.TEXTURE_2D), renderer.state.unbindTexture()), 2);
}
