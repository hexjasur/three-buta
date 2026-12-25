import { Group, Mesh } from 'three';
import { placeFoliage } from './foliage.js';
import { berryGeometry, branchGeometry, flowerGeometry, instanced, leafGeometry } from './geometry.js';
import { createMaterials } from './materials.js';
import { defaultOptions, merge } from './options.js';
import { presets } from './presets.js';
import { RNG } from './rng.js';
import { growSkeleton } from './skeleton.js';

export class Bush extends Group {
  #uniforms = { uTime: { value: 0 }, uWind: { value: 1 }, uGrow: { value: 1 } };
  #materials = createMaterials(this.#uniforms);
  #growRate = 0;

  /** @param {object} [options] Sozlamalar va ixtiyoriy `preset` nomi */
  constructor({ preset, ...options } = {}) {
    super();
    this.name = 'Bush';
    this.options = structuredClone(defaultOptions);
    if (preset) this.#applyPreset(preset);
    merge(this.options, options);
    this.generate();
  }

  #applyPreset(name) {
    if (!Object.hasOwn(presets, name)) throw new Error(`three-buta: unknown preset "${name}". Available: ${Object.keys(presets).join(', ')}`);
    merge(this.options, presets[name]);
  }

  /** Sozlamalarni o'zgartirib, butani qayta quradi */
  set(options) { merge(this.options, options); return this.generate(); }

  /** Tayyor ko'rinishni qo'llaydi; seed va o'lchamlar saqlanadi */
  loadPreset(name) { this.#applyPreset(name); return this.generate(); }

  /** `options` ni qo'lda o'zgartirgandan keyin chaqiriladi */
  generate() {
    this.#clear();
    const o = this.options, m = this.#materials, rng = new RNG(o.seed * 7919 + 13);
    const { branches, twigs } = growSkeleton(rng, o);
    const { leaves, flowers, berries, fallen } = placeFoliage(rng, twigs, o);

    const add = (mesh, name, depth) => {
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDepthMaterial = depth;
      this.add(mesh);
    };
    add(new Mesh(branchGeometry(branches, o.bark), m.bark), 'branches', m.barkDepth);
    const leaf = leafGeometry(), flower = flowerGeometry();
    if (leaves.length) add(instanced(leaf, m.leaf, leaves), 'leaves', m.leafDepth);
    if (flowers.length) add(instanced(flower, m.flower, flowers), 'flowers', m.leafDepth);
    if (berries.length) add(instanced(berryGeometry(), m.berry, berries), 'berries', m.leafDepth);
    if (fallen.length) add(instanced(leaf, m.leaf, fallen), 'litter', m.leafDepth);
    this.wind = o.wind;
    return this;
  }

  /** Har kadrda chaqiriladi. @param {number} delta soniyada */
  update(delta) {
    this.#uniforms.uTime.value += delta;
    if (this.#growRate) {
      this.growth += delta * this.#growRate;
      if (this.growth >= 1) this.#growRate = 0;
    }
  }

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
