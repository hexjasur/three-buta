import { Group, Mesh, Vector3 } from 'three';
import { bakeGeometry } from './bake.js';
import { Contacts, createBend, swing } from './contacts.js';
import { detailOf, plantBush, thin, thinFlowers } from './detail.js';
import { berryGeometry, branchGeometry, flowerGeometry, instanced, leafGeometry } from './geometry.js';
import { createMaterials } from './materials.js';
import { applyPreset, change, resolveOptions, validate } from './options.js';

export class Bush extends Group {
  #uniforms = { uTime: { value: 0 }, uWind: { value: 1 }, uGrow: { value: 1 }, uBend: { value: new Vector3() } };
  #contacts = new Contacts();
  #bend = createBend();
  #size = { radius: 1, height: 2 };
  #materials = createMaterials({ ...this.#uniforms, ...this.#contacts.uniforms });
  #growRate = 0;

  /** @param {object} [options] Sozlamalar va ixtiyoriy `preset` nomi */
  constructor(options = {}) {
    super();
    this.name = 'Bush';
    this.options = resolveOptions(options);
    this.generate();
  }

  /** Sozlamalarni o'zgartirib, butani qayta quradi. Xato bo'lsa hech narsa o'zgarmaydi */
  set(options) { change(this.options, options); return this.generate(); }

  /** Tayyor ko'rinishni qo'llaydi; seed va o'lchamlar saqlanadi */
  loadPreset(name) { applyPreset(this.options, name); return this.generate(); }

  /** `options` ni qo'lda o'zgartirgandan keyin chaqiriladi */
  generate() {
    const o = validate(this.options), m = this.#materials, q = detailOf(o.detail), plant = plantBush(o);
    const { branches, fallen } = plant;
    const leaves = thin(plant.leaves, q.leaves), { flowers, look } = thinFlowers(plant.flowers, q), berries = thin(plant.berries, q.berries);
    this.#clear();
    this.#size = { radius: plant.radius, height: plant.height };

    const add = (mesh, name, depth) => {
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDepthMaterial = depth;
      this.add(mesh);
    };
    add(new Mesh(branchGeometry(branches, o.bark, q), m.bark), 'branches', m.barkDepth);
    const leaf = leafGeometry(q.leaf, o.leaves.width), flower = flowerGeometry(o.flowers.form, look);
    if (leaves.length) add(instanced(leaf, m.leaf, leaves), 'leaves', m.leafDepth);
    if (flowers.length) add(instanced(flower, m.flower, flowers), 'flowers', m.leafDepth);
    if (berries.length) add(instanced(berryGeometry(...q.berry), m.berry, berries), 'berries', m.leafDepth);
    if (fallen.length) add(instanced(leaf, m.leaf, fallen), 'litter', m.leafDepth);
    this.wind = o.wind;
    return this;
  }

  /** Har kadrda chaqiriladi. @param {number} delta soniyada */
  update(delta) {
    this.#uniforms.uTime.value += delta;
    this.#touch(delta);
    if (this.#growRate) {
      this.growth += delta * this.#growRate;
      if (this.growth >= 1) this.#growRate = 0;
    }
  }

  #touch(delta) {
    this.updateWorldMatrix(true, false);
    at.setFromMatrixPosition(this.matrixWorld);
    const active = this.#contacts.update(delta, at), size = this.matrixWorld.getMaxScaleOnAxis(), b = this.#bend;
    swing(b, delta, at, this.#size.radius * size, this.#size.height * size, active);
    this.#uniforms.uBend.value.set(b.x, b.z, b.shake);
  }

  /**
   * Butaga tegadigan narsalar: [{ position: Vector3, radius, height }], dunyo koordinatasida.
   * Joyi har `update` da o'qiladi, shuning uchun ro'yxatni bir marta berish yetarli.
   */
  get contacts() { return this.#contacts.list; }
  set contacts(list) { this.#contacts.list = list; }

  /** Butani bitta BufferGeometry qiladi (yerdagi barglarsiz): o'zingizning InstancedMesh yoki LOD uchun */
  bake(detail = this.options.detail) { return bakeGeometry(plantBush(validate(this.options)), this.options, detail); }

  /** Yerdan o'sib chiqish animatsiyasi; `update` chaqirilib turishi kerak */
  grow(seconds = 3.2) { this.growth = 0; this.#growRate = 1 / seconds; return this; }

  /** 0 = yer ostida, 1 = to'liq o'sgan */
  get growth() { return this.#uniforms.uGrow.value; }
  set growth(v) { this.#uniforms.uGrow.value = Math.min(1, Math.max(0, v)); }

  /** Shamol kuchi: qayta qurmasdan darhol o'zgaradi */
  get wind() { return this.#uniforms.uWind.value; }
  set wind(v) { this.options.wind = this.#uniforms.uWind.value = v; }

  get leafCount() { return this.getObjectByName('leaves')?.count ?? 0; }
  get triangleCount() {
    return this.children.filter((c) => c.isMesh).reduce((n, c) => n + (c.geometry.index.count / 3) * (c.count ?? 1), 0);
  }

  #clear() {
    for (const name of ['branches', 'leaves', 'flowers', 'berries', 'litter']) {
      const mesh = this.children.find((c) => c.name === name);
      if (!mesh) continue;
      this.remove(mesh);
      mesh.geometry.dispose();
      if (mesh.isInstancedMesh) mesh.dispose();
    }
  }

  /** Videokarta xotirasini bo'shatadi */
  dispose() { this.#clear(); this.#materials.dispose(); this.removeFromParent(); }
}

const at = new Vector3();
