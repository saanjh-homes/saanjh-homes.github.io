import * as THREE from "three";
import type { Chores } from "./chores";

/**
 * A fitting room for new things: they are drawn once into a tiny picture of the same kind as the real one, one after the other. Then the graphics card has their programs,
 * points and pictures, and nothing stands still when they come into view.
 */
export class Fitting {
  /** with smoothed edges, and without */
  readonly rooms: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly chores: Chores, private readonly camera: THREE.Camera, samples: number, depth: boolean) {
    const like = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter };
    this.rooms = [new THREE.WebGLRenderTarget(4, 4, { ...like, samples }), new THREE.WebGLRenderTarget(4, 4, like)];
    if (depth) this.rooms.forEach((t) => (t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)));
  }
  /**
   * The programs of new things, made beside the page. They have to know the kind of picture they will draw into: made for the screen itself, the card would throw them away
   * and make them once more at the first drawing, and the page waits for that.
   */
  programs(what: THREE.Object3D) {
    this.renderer.setRenderTarget(this.rooms[0]);
    const made = this.renderer.compileAsync(what, this.camera);
    this.renderer.setRenderTarget(null);
    return made.catch(() => undefined);
  }
  /** @param old nobody needs these things any more */
  async tryOn(list: THREE.Object3D[], old: () => boolean) {
    if (!list.length || old()) return;
    const scene = new THREE.Scene();
    // only borrowed: they keep their real parent
    scene.children = list;
    await this.programs(scene);
    // handed over all together: waiting for each one would take a whole picture of the page for every chair
    await Promise.all(
      list.map((n) =>
        this.chores.add(() => {
          if (old()) return;
          // every part keeps its own settings: rain and snow stand around the visitor and may never be left out of the picture. Parts that are hidden now are drawn too
          const was: [THREE.Object3D, boolean, boolean][] = [];
          n.traverse((q) => {
            was.push([q, q.visible, q.frustumCulled]);
            q.visible = true;
            q.frustumCulled = false;
          });
          scene.children = [n];
          for (const to of this.rooms) {
            this.renderer.setRenderTarget(to);
            this.renderer.render(scene, this.camera);
          }
          was.forEach(([q, seen, cull]) => ((q.visible = seen), (q.frustumCulled = cull)));
        }, 6),
      ),
    );
    scene.children = [];
  }
  dispose() {
    this.rooms.forEach((t) => (t.depthTexture?.dispose(), t.dispose()));
  }
}
