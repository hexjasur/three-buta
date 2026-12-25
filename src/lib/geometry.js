import {
  BufferGeometry, Color, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Vector3,
} from 'three';
import { sideOf } from './skeleton.js';

const { clamp, lerp } = MathUtils;

function make(attributes, index) {
  const g = new BufferGeometry();
  for (const [name, array, size] of attributes) g.setAttribute(name, new Float32BufferAttribute(array, size));
  g.setIndex(index);
  return g;
}

/** Hajmli barg: o'rtasidan buklangan, uchi egilgan. Qator: [uzunlik bo'yicha joyi, yarim eni] */
export function leafGeometry(kind = 'full') {
  if (kind !== 'full') return simpleLeaf(kind);
  const rows = [[0, 0.012], [0.16, 0.014], [0.34, 0.245], [0.58, 0.262], [0.83, 0.115], [1, 0.002]];
  const p = [], uv = [], ix = [], span = 0.262;
  for (const [t, w] of rows) for (const s of [-1, 0, 1]) {
    p.push(s * w, t, Math.abs(s) * w * 0.38 - 0.24 * t * t);
    uv.push(0.5 + (s * w * 0.5) / span, t);
  }
  for (let i = 0; i < rows.length - 1; i++) for (const k of [0, 1]) {
    const a = i * 3 + k;
    ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
  }
  const g = make([['position', p, 3], ['uv', uv, 2]], ix);
  g.computeVertexNormals();
  return g;
}

/** Uzoqdan ko'rinadigan barg: light = 8, flat = 2 uchburchak (to'liq bargda 20) */
function simpleLeaf(kind) {
  const [p, uv, ix] = kind === 'flat'
    ? [[0, 0, 0, -0.25, 0.45, 0.05, 0.25, 0.45, 0.05, 0, 1, -0.2], [0.5, 0, 0, 0.45, 1, 0.45, 0.5, 1], [0, 2, 1, 1, 2, 3]]
    : [
      [0, 0, 0, -0.25, 0.36, 0.065, 0, 0.36, -0.03, 0.25, 0.36, 0.065, -0.22, 0.66, -0.02, 0, 0.66, -0.1, 0.22, 0.66, -0.02, 0, 1, -0.24],
      [0.5, 0, 0.02, 0.36, 0.5, 0.36, 0.98, 0.36, 0.08, 0.66, 0.5, 0.66, 0.92, 0.66, 0.5, 1],
      [0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 5, 4, 2, 3, 5, 3, 6, 5, 4, 5, 7, 5, 6, 7],
    ];
  const g = make([['position', p, 3], ['uv', uv, 2]], ix);
  g.computeVertexNormals();
  return g;
}

/** Besh gulbargli gul, markazi to'qroq */
export function flowerGeometry() {
  const petal = [[0.03, 0, 0, 0], [0.28, -0.17, 0.1, 0.7], [0.28, 0.17, 0.1, 0.7], [0.5, -0.2, 0.13, 1], [0.5, 0.2, 0.13, 1], [0.6, 0, 0.08, 1]];
  const p = [], c = [], ix = [];
  for (let k = 0; k < 5; k++) {
    const a = (k * Math.PI * 2) / 5, b = p.length / 3;
    for (const [r, w, z, t] of petal) {
      p.push(Math.cos(a) * r - Math.sin(a) * w, Math.sin(a) * r + Math.cos(a) * w, z);
      c.push(1, lerp(0.62, 1, t), lerp(0.3, 1, t));
    }
    ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b + 3, b + 5, b + 4);
  }
  const g = make([['position', p, 3], ['color', c, 3]], ix);
  g.computeVertexNormals();
  return g;
}

/** Bandli yumaloq rezavor. Band boshi (0,0,0) da, meva y o'qi bo'ylab osiladi */
export function berryGeometry(AROUND = 10, DOWN = 7) {
  const p = [], n = [], c = [], ix = [], R = 0.21;
  const ring = (y, r, ny, nr, color) => {
    for (let j = 0; j <= AROUND; j++) {
      const a = (j / AROUND) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      p.push(x * r, y, z * r); n.push(x * nr, ny, z * nr); c.push(...color);
    }
  };
  const join = (first, rings) => {
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < AROUND; j++) {
      const a = first + i * (AROUND + 1) + j, b = a + AROUND + 1;
      ix.push(a, b, a + 1, a + 1, b, b + 1);
    }
  };
  // Band rangi mevanikiga ko'paytiriladi, shuning uchun to'q
  ring(0, 0.018, 0, 1, [0.3, 1.2, 0.8]); ring(0.62, 0.014, 0, 1, [0.3, 1.2, 0.8]);
  join(0, 2);
  const start = p.length / 3;
  for (let i = 0; i <= DOWN; i++) {
    const a = (i / DOWN) * Math.PI, dark = i === DOWN ? 0.12 : 1; // pastida qora nuqta
    ring(0.6 + R - Math.cos(a) * R, Math.sin(a) * R, -Math.cos(a), Math.sin(a), [dark, dark, dark]);
  }
  join(start, DOWN + 1);
  return make([['position', p, 3], ['normal', n, 3], ['color', c, 3]], ix);
}

/** Hamma shoxlar bitta geometriyada: bitta draw call. `min` dan ingichka uchlar tashlab ketiladi */
export function branchGeometry(branches, bark, { min = 0, seg: sides = [9, 6, 4] } = {}) {
  const P = [], N = [], T = [], C = [], G = [], I = [];
  const old = new Color(bark), fresh = old.clone().lerp(new Color('#7f8f3e'), 0.45), c = new Color(), n = new Vector3(), bi = new Vector3();
  for (const { points: all, level } of branches) {
    const thick = all.filter((q) => q.r >= min).length;
    if (thick < 2) continue;
    const points = all.slice(0, thick + 1); // radius uchga qarab kamayib boradi
    const seg = sides[level], base = P.length / 3, side = sideOf(points[0].d, 0);
    let len = 0;
    points.forEach((q, i) => {
      if (i) len += q.p.distanceTo(points[i - 1].p);
      side.addScaledVector(q.d, -side.dot(q.d)).normalize();
      bi.crossVectors(q.d, side);
      c.copy(old).lerp(fresh, level / 2).multiplyScalar(2.3 * lerp(0.6, 1, clamp(q.p.y / 0.5, 0, 1)));
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2;
        n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(bi, Math.sin(a));
        P.push(q.p.x + n.x * q.r, q.p.y + n.y * q.r, q.p.z + n.z * q.r);
        N.push(n.x, n.y, n.z); T.push(j / seg, len * 5); C.push(c.r, c.g, c.b); G.push(q.t, q.r);
      }
      if (i) for (let j = 0; j < seg; j++) {
        const b = base + i * (seg + 1) + j, a = b - seg - 1;
        I.push(a, a + 1, b, a + 1, b + 1, b);
      }
    });
  }
  const g = make([['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['color', C, 3], ['aGrow', G, 2]], I);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 0.8; // shamol va tegish chetga suradi
  return g;
}

/** Barg, gul yoki rezavorning joyi, yo'nalishi va o'lchami */
export function pose(item, target) {
  Z.copy(item.face).addScaledVector(item.dir, -item.face.dot(item.dir)).normalize();
  X.crossVectors(item.dir, Z);
  return target.makeBasis(X, item.dir, Z).scale(S.setScalar(item.size)).setPosition(item.p);
}
const X = new Vector3(), Z = new Vector3(), S = new Vector3();

/** Barg yoki gullarni bitta InstancedMesh qiladi */
export function instanced(geometry, material, items) {
  const g = geometry.clone(), mesh = new InstancedMesh(g, material, items.length);
  const out = new Float32Array(items.length * 3), extra = new Float32Array(items.length * 3);
  const M = new Matrix4();
  items.forEach((l, i) => {
    mesh.setMatrixAt(i, pose(l, M));
    mesh.setColorAt(i, l.color);
    l.out.toArray(out, i * 3);
    extra.set([l.ao, l.born, l.phase], i * 3);
  });
  g.setAttribute('aOut', new InstancedBufferAttribute(out, 3));
  g.setAttribute('aX', new InstancedBufferAttribute(extra, 3));
  mesh.computeBoundingSphere();
  mesh.boundingSphere.radius += 0.8;
  return mesh;
}
