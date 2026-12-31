import * as THREE from "three";
import { file } from "@/lib/file";
import { strips } from "./bring";
import type { Chores } from "./chores";
import type { Tiles } from "./tiles";

/** one tile: a picture, with how matt it is for the fourth channel, or one plain value */
export type Tile = { url: string; rough: number | null } | number;

/** All tile pictures of a place as one sheet with layers. Each tile goes to the graphics card by itself and in strips, without a second copy of everything in the memory of the page */
export async function tileSheet(renderer: THREE.WebGLRenderer, chores: Chores, pics: Tiles, list: Tile[], size: number, srgb: boolean, small: boolean) {
  const t = new THREE.DataArrayTexture(null, size, size, list.length);
  t.format = THREE.RGBAFormat;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = Math.min(small ? 4 : 12, renderer.capabilities.getMaxAnisotropy());
  t.generateMipmaps = true;
  // Three only makes the empty room for all tiles
  t.source.dataReady = false;
  t.needsUpdate = true;
  await chores.add(() => renderer.initTexture(t));
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const bound = () => renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, (renderer.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture);
  // through Three, because it remembers these settings
  const set = (k: number, v: number | boolean) => (renderer.state as unknown as { pixelStorei(k: number, v: number | boolean): void }).pixelStorei(k, v);
  await Promise.all(
    list.map(async (tile, i) => {
      const d = typeof tile === "number" ? new Uint8ClampedArray(size * size * 4).fill(tile) : await pics.get(file(tile.url), size, tile.rough);
      await strips(chores, size, size, (y, rows) => {
        bound();
        set(gl.UNPACK_FLIP_Y_WEBGL, false);
        set(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        set(gl.UNPACK_ALIGNMENT, 4);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, y, i, size, rows, 1, gl.RGBA, gl.UNSIGNED_BYTE, d, y * size * 4);
      });
    }),
  );
  // the small copies for far away, once for all tiles
  await chores.add(() => {
    bound();
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  }, 3);
  return t;
}
