import { DoubleSide, Mesh, MeshStandardMaterial } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

/** The bush as a single mesh without wind, in a form any program can read */
export function exportMesh(bush, detail = 'medium') {
  const geometry = bush.bake(detail).deleteAttribute('aRoot'), { array } = geometry.attributes.color;
  for (let i = 0; i < array.length; i++) array[i] = Math.min(1, Math.max(0, array[i])); // glTF colours are 0..1
  const map = bush.getObjectByName('leaves')?.material.map ?? null;
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ name: 'three-buta', map, vertexColors: true, side: DoubleSide, roughness: 0.6 }));
  mesh.name = `three-buta-${bush.options.seed}`;
  return mesh;
}

/** @returns {Promise<Blob>} a .glb file */
export async function bushToGLB(bush, detail) {
  const mesh = exportMesh(bush, detail);
  try {
    return new Blob([await new GLTFExporter().parseAsync(mesh, { binary: true })], { type: 'model/gltf-binary' });
  } finally {
    mesh.geometry.dispose(); mesh.material.dispose();
  }
}
