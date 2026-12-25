import {
  Color, DynamicDrawUsage, Frustum, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3,
} from 'three';
import { bakeGeometry } from './bake.js';
import { Contacts, createBend, swing } from './contacts.js';
import { plantBush } from './detail.js';
import { createFieldMaterials } from './materials.js';
import { resolveOptions } from './options.js';

const WHITE = new Color(1, 1, 1), UP = new Vector3(0, 1, 0);
const defaults = {
  kinds: [{ preset: 'green' }], items: [], details: ['medium', 'low', 'tiny'], distances: [12, 34, 110],
  wind: 1, shadow: true, shadowDistance: 40, extend: null, onTouch: null,
};

/**
 * Yuzlab buta: har tur bir marta yig'iladi, nusxalari uzoqligiga qarab yengillashadi.
 * Har kadrda faqat ko'rinayotgan butalar chiziladi.
 */
export class BushField extends Group {
  #uniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
  #contacts = new Contacts();
  #materials;
  #kinds = [];

  constructor(options = {}) {
    super();
    this.name = 'BushField';
    for (const k of Object.keys(options)) if (!Object.hasOwn(defaults, k)) throw new Error(`three-buta: unknown option "${k}"`);
    const o = { ...defaults, ...options };
    this.details = [...o.details];
    this.distances = [...o.distances];
    if (this.details.length !== this.distances.length) throw new Error('three-buta: "details" and "distances" must have the same length');
    this.shadow = o.shadow; this.shadowDistance = o.shadowDistance; this.onTouch = o.onTouch;
    this.wind = o.wind;
    this.#materials = createFieldMaterials({ ...this.#uniforms, ...this.#contacts.uniforms }, o.extend);
    for (const kind of o.kinds) {
      const full = resolveOptions(kind), plant = plantBush({ ...full, litter: { ...full.litter, count: 0 } });
      this.#kinds.push({
        radius: plant.radius, height: plant.height, items: [], casters: [], meshes: [], lists: this.details.map(() => []),
        geometries: this.details.map((d) => bakeGeometry(plant, full, d)), caster: null,
      });
    }
    this.place(o.items);
  }

  /** Butalarni joylaydi (avvalgilari o'rniga). Item: { x, y, z, scale, rotation, kind, color } */
  place(items) {
    this.#clearMeshes();
    const q = new Quaternion(), s = new Vector3(), p = new Vector3();
    for (const k of this.#kinds) k.items = [];
    for (const { x, y = 0, z, scale = 1, rotation = 0, kind = 0, color } of items) {
      const k = this.#kinds[kind];
      if (!k) throw new Error(`three-buta: item kind ${kind} does not exist, the field has ${this.#kinds.length}`);
      k.items.push({
        x, y, z, scale, kind, color: color == null ? WHITE : new Color(color), bend: createBend(),
        matrix: new Matrix4().compose(p.set(x, y, z), q.setFromAxisAngle(UP, rotation), s.setScalar(scale)),
      });
    }
    for (const k of this.#kinds) {
      if (!k.items.length) continue;
      k.meshes = k.geometries.map((g, i) => this.#mesh(g, k.items.length, this.details[i]));
      // Soya alohida yengil nusxadan tushadi va faqat soya chizilayotganda ko'rinadi
      const c = k.caster = this.#mesh(k.geometries.at(-1), k.items.length, 'shadow');
      c.castShadow = true; c.receiveShadow = false; c.customDepthMaterial = this.#materials.depth;
      c.onBeforeShadow = () => { c.count = k.casters.length; };
      c.onAfterShadow = () => { c.count = 0; };
    }
    return this;
  }

  #mesh(source, capacity, name) {
    // Geometriya umumiy, faqat egilish har mesh'da o'ziniki
    const g = source.clone();
    for (const [key, attribute] of Object.entries(source.attributes)) g.setAttribute(key, attribute);
    g.setIndex(source.index);
    g.setAttribute('aBend', new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage));
    const mesh = new InstancedMesh(g, this.#materials.bush, capacity);
    mesh.name = name; mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true;
    mesh.setColorAt(0, WHITE);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.instanceColor.setUsage(DynamicDrawUsage);
    this.add(mesh);
    return mesh;
  }

  /**
   * Har kadrda chaqiriladi.
   * @param {number} delta soniyada
   * @param {import('three').Camera} camera
   * @param {Vector3} [focus] soyalar shu nuqta atrofida tushadi, odatda o'yinchi
   */
  update(delta, camera, focus = camera.position) {
    this.#uniforms.uTime.value += delta;
    this.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    const world = this.matrixWorld, size = world.getMaxScaleOnAxis();
    const active = this.#contacts.update(delta, focus);
    inverse.copy(world).invert();
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse);
    centre.copy(focus).applyMatrix4(inverse);
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(world), camera.coordinateSystem);

    for (const k of this.#kinds) {
      for (const l of k.lists) l.length = 0;
      k.casters.length = 0;
      for (const it of k.items) {
        const r = Math.max(k.radius, k.height / 2) * it.scale, d = Math.hypot(it.x - eye.x, it.z - eye.z);
        const hit = swing(it.bend, delta, at.set(it.x, it.y, it.z).applyMatrix4(world), k.radius * it.scale * size, k.height * it.scale * size, active);
        if (hit) this.onTouch?.(it, hit.contact, hit.speed);
        if (this.shadow && Math.hypot(it.x - centre.x, it.z - centre.z) < this.shadowDistance + r) k.casters.push(it);
        const level = this.distances.findIndex((far) => d < far);
        if (level < 0) continue;
        ball.center.set(it.x, it.y + (k.height / 2) * it.scale, it.z); ball.radius = r * 1.3 + 0.3;
        if (frustum.intersectsSphere(ball)) k.lists[level].push(it);
      }
      k.meshes.forEach((mesh, i) => { fill(mesh, k.lists[i]); mesh.count = k.lists[i].length; });
      if (k.caster) fill(k.caster, k.casters);
    }
  }

  /** Butalarga tegadigan narsalar: [{ position, radius, height }]. Joyi har kadrda o'qiladi. */
  get contacts() { return this.#contacts.list; }
  set contacts(list) { this.#contacts.list = list; }

  get wind() { return this.#uniforms.uWind.value; }
  set wind(v) { this.#uniforms.uWind.value = v; }

  get bushCount() { return this.#kinds.reduce((n, k) => n + k.items.length, 0); }
  /** Oxirgi `update` da ko'rinishga tushgan uchburchaklar, soyasiz */
  get triangleCount() {
    return this.#kinds.reduce((n, k) => n + k.meshes.reduce((m, x) => m + (x.geometry.index.count / 3) * x.count, 0), 0);
  }

  #clearMeshes() {
    for (const k of this.#kinds) {
      for (const mesh of [...k.meshes, k.caster]) {
        if (!mesh) continue;
        this.remove(mesh); mesh.geometry.dispose(); mesh.dispose();
      }
      k.meshes = []; k.caster = null; k.casters.length = 0;
    }
  }

  dispose() {
    this.#clearMeshes();
    for (const k of this.#kinds) for (const g of k.geometries) g.dispose();
    this.#materials.dispose();
    this.removeFromParent();
  }
}

const inverse = new Matrix4(), view = new Matrix4(), frustum = new Frustum(), ball = new Sphere();
const eye = new Vector3(), centre = new Vector3(), at = new Vector3();

function fill(mesh, list) {
  if (!list.length) return;
  const m = mesh.instanceMatrix, c = mesh.instanceColor, b = mesh.geometry.attributes.aBend;
  list.forEach((it, i) => {
    it.matrix.toArray(m.array, i * 16);
    it.color.toArray(c.array, i * 3);
    b.setXYZ(i, it.bend.x, it.bend.z, it.bend.shake);
  });
  for (const x of [m, c, b]) { x.clearUpdateRanges(); x.addUpdateRange(0, list.length * x.itemSize); x.needsUpdate = true; }
}
