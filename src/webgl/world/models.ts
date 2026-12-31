import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

// not a React hook, only named like one
const { useWorkers: addHelpers } = MeshoptDecoder;
let helped = false;
/** Loads packed 3D models. They are unpacked by a helper beside the page: a car or a room has a megabyte of points */
export function models() {
  if (!helped && typeof Worker !== "undefined") {
    helped = true;
    addHelpers(1);
  }
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
}
