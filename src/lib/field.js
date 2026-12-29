import {
  Color, DynamicDrawUsage, Frustum, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Quaternion, Sphere, Vector3,
} from 'three';
import { bakeGeometry } from './bake.js';
import { Contacts, createBend, swing } from './contacts.js';
import { plantBush } from './detail.js';
import { createFieldMaterials } from './materials.js';
import { resolveOptions } from './options.js';

const { smoothstep } = MathUtils;
const WHITE = new Color(1, 1, 1), UP = new Vector3(0, 1, 0);
const defaults = {
  kinds: [{ preset: 'green' }], items: [], details: ['medium', 'low', 'tiny'], distances: [12, 34, 110], fade: 0.25,
  wind: 1, shadow: true, shadowDistance: 40, extend: null, onTouch: null,
};

/**
 * Hundreds of bushes: each kind is built once and its copies get lighter with distance.
 * Only the visible bushes are drawn each frame.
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
    if (!this.distances.every((d, i) => d > (this.distances[i - 1] ?? 0))) throw new Error('three-buta: "distances" must be numbers above 0, each larger than the last');
    if (!(o.fade >= 0 && o.fade <= 1)) throw new Error('three-buta: "fade" must be a number from 0 to 1');
    this.fade = o.fade;
    this.shadow = o.shadow; this.shadowDistance = o.shadowDistance; this.onTouch = o.onTouch;
    this.wind = o.wind;
    this.#materials = createFieldMaterials({ ...this.#uniforms, ...this.#contacts.uniforms }, o.extend);
    for (const kind of o.kinds) {
      const full = resolveOptions(kind), plant = plantBush({ ...full, litter: { ...full.litter, count: 0 } });
      this.#kinds.push({
        radius: plant.radius, height: plant.height, items: [], casters: createList(), meshes: [], lists: this.details.map(createList),
        geometries: this.details.map((d) => bakeGeometry(plant, full, d)), caster: null,
      });
    }
    this.place(o.items);
  }

  /** Places the bushes, replacing the previous ones. Item: { x, y, z, scale, rotation, kind, color } */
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
      // A separate light copy casts the shadow and is visible only while shadows are drawn
      const c = k.caster = this.#mesh(k.geometries.at(-1), k.items.length, 'shadow');
      c.castShadow = true; c.receiveShadow = false; c.customDepthMaterial = this.#materials.depth;
      c.onBeforeShadow = () => { c.count = k.casters.items.length; };
      c.onAfterShadow = () => { c.count = 0; };
    }
    return this;
  }

  #mesh(source, capacity, name) {
    // The geometry is shared; only the bend (xyz) and the share of leaves (w) belong to each mesh
    const g = source.clone();
    for (const [key, attribute] of Object.entries(source.attributes)) g.setAttribute(key, attribute);
    g.setIndex(source.index);
    g.setAttribute('aBend', new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage));
    const mesh = new InstancedMesh(g, this.#materials.bush, capacity);
    mesh.name = name; mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true;
    mesh.setColorAt(0, WHITE);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.instanceColor.setUsage(DynamicDrawUsage);
    this.add(mesh);
    return mesh;
  }

  /**
   * Call every frame.
   * @param {number} delta in seconds
   * @param {import('three').Camera} camera
   * @param {Vector3} [focus] shadows are cast around this point, usually the player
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
      for (const l of k.lists) empty(l);
      empty(k.casters);
      for (const it of k.items) {
        const r = Math.max(k.radius, k.height / 2) * it.scale, d = Math.hypot(it.x - eye.x, it.z - eye.z);
        const hit = swing(it.bend, delta, at.set(it.x, it.y, it.z).applyMatrix4(world), k.radius * it.scale * size, k.height * it.scale * size, active);
        if (hit) this.onTouch?.(it, hit.contact, hit.speed);
        if (this.shadow) {
          const edge = this.shadowDistance + r, scale = 1 - this.#blend(Math.hypot(it.x - centre.x, it.z - centre.z), 0, edge);
          if (scale > 0) put(k.casters, it, 1, scale);
        }
        const level = this.distances.findIndex((far) => d < far);
        if (level < 0) continue;
        ball.center.set(it.x, it.y + (k.height / 2) * it.scale, it.z); ball.radius = r * 1.3 + 0.3;
        if (!frustum.intersectsSphere(ball)) continue;
        // Levels do not switch at once: near the limit both are drawn and leaves are swapped one by one
        const t = this.#blend(d, this.distances[level - 1] ?? 0, this.distances[level]), next = k.lists[level + 1];
        put(k.lists[level], it, next ? 1 - t : 1, next ? 1 : 1 - t); // at the last level the bush shrinks away
        if (next && t > 0) put(next, it, t, 1);
      }
      k.meshes.forEach((mesh, i) => { fill(mesh, k.lists[i]); mesh.count = k.lists[i].items.length; });
      if (k.caster) fill(k.caster, k.casters);
    }
  }

  /** Rises smoothly from 0 to 1 while approaching `end` */
  #blend(d, start, end) { return this.fade ? smoothstep(d, Math.max(start, end * (1 - this.fade)), end) : +(d >= end); }

  /** What touches the bushes: [{ position, radius, height, strength }]. Positions are read every frame. */
  get contacts() { return this.#contacts.list; }
  set contacts(list) { this.#contacts.list = list; }

  get wind() { return this.#uniforms.uWind.value; }
  set wind(v) { this.#uniforms.uWind.value = v; }

  get bushCount() { return this.#kinds.reduce((n, k) => n + k.items.length, 0); }
  /** Triangles visible after the last `update`, without shadows */
  get triangleCount() {
    return this.#kinds.reduce((n, k) => n + k.meshes.reduce((m, x) => m + (x.geometry.index.count / 3) * x.count, 0), 0);
  }

  #clearMeshes() {
    for (const k of this.#kinds) {
      for (const mesh of [...k.meshes, k.caster]) {
        if (!mesh) continue;
        this.remove(mesh); mesh.geometry.dispose(); mesh.dispose();
      }
      k.meshes = []; k.caster = null; empty(k.casters);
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

// Bushes to draw: `leaves` = share of leaves shown, `scales` = size. Reused, so frames allocate nothing
const createList = () => ({ items: [], leaves: [], scales: [] });
function empty(list) { list.items.length = list.leaves.length = list.scales.length = 0; }
function put(list, item, leaves, scale) { list.items.push(item); list.leaves.push(leaves); list.scales.push(scale); }

function fill(mesh, { items, leaves, scales }) {
  if (!items.length) return;
  const m = mesh.instanceMatrix, c = mesh.instanceColor, b = mesh.geometry.attributes.aBend;
  items.forEach((it, i) => {
    it.matrix.toArray(m.array, i * 16);
    if (scales[i] < 1) for (let j = 0; j < 12; j++) m.array[i * 16 + j] *= scales[i];
    it.color.toArray(c.array, i * 3);
    b.setXYZW(i, it.bend.x, it.bend.z, it.bend.shake, leaves[i]);
  });
  for (const x of [m, c, b]) { x.clearUpdateRanges(); x.addUpdateRange(0, items.length * x.itemSize); x.needsUpdate = true; }
}
