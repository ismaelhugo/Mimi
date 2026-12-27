import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

let loaderPromise: Promise<GLTFLoader> | null = null;

/**
 * Lazily initializes a shared `GLTFLoader` with `MeshoptDecoder` support so compressed
 * `.glb` models load cleanly offline/on-device without loading Three's GLTF code on `/`.
 */
export function getSharedGltfLoader(): Promise<GLTFLoader> {
  if (!loaderPromise) {
    loaderPromise = Promise.all([
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/libs/meshopt_decoder.module.js'),
    ]).then(async ([{ GLTFLoader: LoaderClass }, { MeshoptDecoder }]) => {
      await MeshoptDecoder.ready;
      const loader = new LoaderClass();
      loader.setMeshoptDecoder(MeshoptDecoder);
      return loader;
    });
  }
  return loaderPromise;
}
