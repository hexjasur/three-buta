import { BufferGeometry, Float32BufferAttribute, Matrix4, Vector3 } from 'three';
import { detailOf, thin, thinFlowers } from './detail.js';
import { berryGeometry, branchGeometry, flowerGeometry, leafGeometry, pose } from './geometry.js';

/**
 * Butun butani bitta geometriyaga yig'adi: bitta draw call, InstancedMesh bilan ko'paytirsa bo'ladi.
 * aRoot.xyz = barg bandining joyi (barg yaxlit harakatlanadi), aRoot.w = bandidan uzoqligi (0 = barg emas).
 */
export function bakeGeometry(plant, options, detail) {
  const q = detailOf(detail), P = [], N = [], C = [], T = [], R = [], I = [];
  const M = new Matrix4(), v = new Vector3(), n = new Vector3();

  const wood = branchGeometry(plant.branches, options.bark, q), a = wood.attributes;
  for (let i = 0; i < a.position.count; i++) {
    P.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
    N.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
    // Po'stloq barg teksturasining tekis joyini oladi: hammasiga bitta material yetadi
    C.push(a.color.getX(i) * 0.62, a.color.getY(i) * 0.62, a.color.getZ(i) * 0.62);
    T.push(0.3, 0.03);
    R.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i), 0);
  }
  for (const i of wood.index.array) I.push(i);
  wood.dispose();

  const add = (items, shape, kind) => {
    const { position, normal, uv, color } = shape.attributes;
    for (const item of items) {
      const base = P.length / 3, ao = 0.35 + 0.65 * item.ao;
      pose(item, M);
      for (let k = 0; k < position.count; k++) {
        v.fromBufferAttribute(position, k);
        const flex = kind === 'berry' ? 0 : Math.max(0.01, v.y);
        v.applyMatrix4(M);
        n.fromBufferAttribute(normal, k).transformDirection(M);
        if (kind !== 'berry') { // toj yumaloq hajmdek yoritiladi
          if (n.dot(item.out) < 0) n.negate();
          n.lerp(item.out, 0.45).normalize();
        }
        P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z);
        C.push(item.color.r * ao * (color ? color.getX(k) : 1), item.color.g * ao * (color ? color.getY(k) : 1), item.color.b * ao * (color ? color.getZ(k) : 1));
        T.push(uv ? uv.getX(k) : 0.3, uv ? uv.getY(k) : 0.03);
        R.push(item.p.x, item.p.y, item.p.z, flex);
      }
      // Uchburchak normali qaragan tomonga aylantiriladi: oddiy material va GLB'da barg orqasi qorayib qolmaydi
      const { array } = shape.index;
      for (let i = 0; i < array.length; i += 3) {
        const a = base + array[i], b = base + array[i + 1], c = base + array[i + 2];
        const [ax, ay, az] = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]];
        v.set(P[b * 3] - ax, P[b * 3 + 1] - ay, P[b * 3 + 2] - az).cross(n.set(P[c * 3] - ax, P[c * 3 + 1] - ay, P[c * 3 + 2] - az));
        const same = v.x * (N[a * 3] + N[b * 3] + N[c * 3]) + v.y * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + v.z * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]) >= 0;
        I.push(a, same ? b : c, same ? c : b);
      }
    }
    shape.dispose();
  };
  add(thin(plant.leaves, q.leaves), leafGeometry(q.leaf, options.leaves.width), 'leaf');
  const { flowers, look } = thinFlowers(plant.flowers, q);
  add(flowers, flowerGeometry(options.flowers.form, look), 'flower');
  add(thin(plant.berries, q.berries), berryGeometry(...q.berry), 'berry');

  const g = new BufferGeometry();
  for (const [name, array, size] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', T, 2], ['aRoot', R, 4]]) {
    g.setAttribute(name, new Float32BufferAttribute(array, size));
  }
  g.setIndex(I);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 0.8; // shamol va tegish chetga suradi
  return g;
}
