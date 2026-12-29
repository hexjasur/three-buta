import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { Bush, BushField, defaultOptions, presets } from '../src/lib/index.js';

const small = { stems: 3, leaves: { density: 5 } };
const shape = (b) => Array.from(b.getObjectByName('leaves').instanceMatrix.array);

test('the same seed gives the same bush, another seed a different one', () => {
  const a = shape(new Bush({ ...small, seed: 5 }));
  assert.deepEqual(a, shape(new Bush({ ...small, seed: 5 })));
  assert.notDeepEqual(a, shape(new Bush({ ...small, seed: 6 })));
});

test('every preset has finite coordinates', () => {
  for (const preset of Object.keys(presets)) {
    const b = new Bush({ preset, ...small });
    for (const m of b.children) {
      assert.ok(m.geometry.attributes.position.array.every(Number.isFinite), `${preset}/${m.name}`);
      if (m.isInstancedMesh) assert.ok(m.instanceMatrix.array.every(Number.isFinite), `${preset}/${m.name}`);
    }
    assert.equal(!!b.getObjectByName('flowers'), !!presets[preset].flowers.count);
    assert.equal(!!b.getObjectByName('berries'), preset === 'berry');
  }
});

test('options do not leak between bushes, a preset keeps the seed and wind', () => {
  const before = structuredClone(defaultOptions);
  const b = new Bush({ ...small, seed: 42, wind: 2 });
  b.loadPreset('autumn');
  assert.equal(b.options.seed, 42);
  assert.equal(b.options.leaves.density, 5);
  assert.equal(b.wind, 2);
  assert.deepEqual(defaultOptions, before);
});

test('wrong names give clear errors', () => {
  assert.throws(() => new Bush({ ...small, leafs: {} }), /leafs/);
  assert.throws(() => new Bush({ ...small, leaves: { colour: 1 } }), /leaves\.colour/);
  assert.throws(() => new Bush({ preset: 'yoq' }), /green, dark, autumn, bloom/);
});

test('edge values: no leaves, flower limit, tall bush', () => {
  assert.equal(new Bush({ stems: 2, leaves: { density: 0 } }).leafCount, 0);
  assert.ok(new Bush({ preset: 'bloom', stems: 6, leaves: { density: 1 }, flowers: { count: 10 } }).getObjectByName('flowers').count <= 10);
  const tall = new Bush({ ...small, height: 4 }), grow = tall.getObjectByName('branches').geometry.attributes.aGrow;
  for (let i = 0; i < grow.count; i++) assert.ok(grow.getX(i) + 0.16 <= 1.2);
});

test('berries stay within the limit, spread to all sides and do not change the shape', () => {
  const plain = new Bush({ leaves: { density: 3 } }), b = new Bush({ leaves: { density: 3 }, berries: { count: 200 } });
  assert.deepEqual(shape(plain), shape(b));
  const m = b.getObjectByName('berries'), sides = [0, 0, 0, 0];
  assert.equal(m.count, 200);
  for (let i = 0; i < m.count; i++) sides[(m.instanceMatrix.array[i * 16 + 12] > 0 ? 1 : 0) + (m.instanceMatrix.array[i * 16 + 14] > 0 ? 2 : 0)]++;
  assert.ok(Math.min(...sides) >= 15, sides.join());
});

test('grow() reaches 1 with update; objects added by the user are kept', () => {
  const b = new Bush(small).grow(1);
  assert.equal(b.growth, 0);
  b.update(0.5); assert.equal(b.growth, 0.5);
  b.update(5); assert.equal(b.growth, 1);
  const extra = b.children[0].clone(); extra.name = 'bird';
  b.add(extra); b.generate();
  assert.ok(b.children.includes(extra));
  b.dispose();
});

test('detail: same shape, fewer triangles, a wrong name throws', () => {
  const list = ['high', 'medium', 'low', 'tiny'].map((detail) => new Bush({ detail, litter: { count: 0 } }));
  const counts = list.map((b) => b.triangleCount);
  assert.ok(counts[0] > counts[1] * 5 && counts[1] > counts[2] * 4 && counts[2] > counts[3] * 2, counts.join());
  const height = (b) => { const g = b.bake(); g.computeBoundingBox(); return g.boundingBox.max.y; };
  for (const b of list) assert.ok(Math.abs(height(b) - height(list[0])) < 0.35, b.options.detail);
  assert.throws(() => new Bush({ detail: 'ultra' }), /high, medium, low, tiny/);
});

test('bake() returns one valid geometry', () => {
  const b = new Bush({ ...small, preset: 'berry' }), g = b.bake('medium');
  const n = g.attributes.position.count;
  for (const [name, a] of Object.entries(g.attributes)) { assert.equal(a.count, n, name); assert.ok(a.array.every(Number.isFinite), name); }
  assert.ok(Math.max(...g.index.array) < n);
});

test('touch: leans the way it is pushed, springs back, stays still when nothing touches it', () => {
  const b = new Bush(small), bend = () => b.getObjectByName('branches').material;
  const c = { position: new Vector3(-3, 0, 0) }, shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
  bend().onBeforeCompile(shader);
  const u = shader.uniforms.uBend.value;
  b.contacts = [c];
  b.update(1 / 60); assert.equal(u.x, 0);
  for (let i = 0; i < 60; i++) { c.position.x += 0.05; b.update(1 / 60); }
  assert.ok(u.x > 0.1, `x: ${u.x}`);
  assert.ok(Math.abs(u.y) < 0.02);
  assert.ok(u.z > 0.5, 'trembles while something moves');
  assert.equal(shader.uniforms.uTouch.value[0].w, 0.35);
  b.contacts = [];
  for (let i = 0; i < 400; i++) b.update(1 / 60);
  assert.equal(u.length(), 0);
  b.contacts = [c]; c.position.set(0, 50, 0); b.update(1 / 60); b.update(1 / 60);
  assert.equal(u.length(), 0, 'something high above does not touch it');
});

test('BushField: picks a level by distance, calls onTouch, reports errors', () => {
  const touched = [], field = new BushField({
    kinds: [{ preset: 'green', stems: 3 }, { preset: 'berry', stems: 3 }], distances: [10, 20, 40],
    items: [{ x: 0, z: -5 }, { x: 0, z: -15, kind: 1 }, { x: 0, z: -30 }, { x: 0, z: -90 }, { x: 0, z: 60 }],
    onTouch: (item, contact, speed) => touched.push([item.z, speed]),
  });
  const camera = new PerspectiveCamera(50, 1, 0.1, 200), drawn = () => field.children.filter((m) => m.count).map((m) => `${m.name}:${m.count}`).sort();
  field.update(0.016, camera);
  assert.equal(field.bushCount, 5);
  assert.deepEqual(drawn(), ['low:1', 'medium:1', 'tiny:1']);
  const c = { position: new Vector3(-0.5, 0, -5) };
  field.contacts = [c]; field.update(0.016, camera);
  c.position.x += 0.05; field.update(0.016, camera);
  assert.deepEqual(touched.map((t) => t[0]), [-5]);
  assert.ok(Math.abs(touched[0][1] - 3.125) < 0.01);
  assert.throws(() => new BushField({ item: [] }), /item/);
  assert.throws(() => field.place([{ x: 0, z: 0, kind: 9 }]), /kind 9/);
  field.dispose();
});

test('fallen leaves lie along a slope', () => {
  const b = new Bush({ ...small, litter: { count: 40, ground: (x) => x * 0.5 } }), a = b.getObjectByName('litter').instanceMatrix.array;
  for (let i = 0; i < 40; i++) assert.ok(Math.abs(a[i * 16 + 13] - a[i * 16 + 12] * 0.5) < 0.04);
});

test('an invalid value throws and leaves the bush unchanged', () => {
  const b = new Bush({ ...small, seed: 3 }), before = JSON.stringify(b.options), leaves = b.getObjectByName('leaves');
  const wrong = [
    [{ seed: 99, detail: 'ultra' }, /ultra/], [{ seed: 99, leafs: 1 }, /leafs/], [{ seed: NaN }, /"seed"/], [{ stems: -1 }, /"stems".*-1/],
    [{ stems: 'a' }, /"stems".*"a"/], [{ height: 0 }, /"height"/], [{ width: Infinity }, /"width"/], [{ bark: null }, /"bark"/],
    [{ seed: 99, leaves: { density: -1 } }, /"leaves\.density"/], [{ litter: { ground: 1 } }, /"litter\.ground"/], [{ litter: { count: Infinity } }, /"litter\.count"/],
  ];
  for (const [options, message] of wrong) {
    assert.throws(() => b.set(options), message);
    assert.throws(() => new Bush({ ...small, ...options }), message);
    assert.equal(JSON.stringify(b.options), before);
    assert.equal(b.getObjectByName('leaves'), leaves, 'the old bush is still there');
  }
  const { options } = b;
  b.set({ seed: 4, flowers: { count: Infinity }, litter: { ground: () => 0 } });
  assert.equal(b.options, options);
  assert.equal(options.seed, 4);
  b.set({ seed: 5 }); // options that hold a ground function can be copied too
  options.stems = -3;
  assert.throws(() => b.generate(), /"stems"/);
});

test('BushField: levels change without popping', () => {
  const field = new BushField({ kinds: [{ stems: 3 }], distances: [10, 20, 40], items: [{ x: 0, z: 0 }], shadowDistance: 30 });
  const camera = new PerspectiveCamera(50, 1, 0.1, 200);
  const at = (z) => {
    camera.position.z = z; field.update(0, camera);
    const [medium, low, tiny] = ['medium', 'low', 'tiny'].map((n) => {
      const m = field.children.find((c) => c.name === n);
      return m.count ? { leaves: m.geometry.attributes.aBend.getW(0), scale: m.instanceMatrix.array[5] } : { leaves: 0, scale: 0 };
    });
    return { medium, low, tiny };
  };
  assert.deepEqual(at(7), { medium: { leaves: 1, scale: 1 }, low: { leaves: 0, scale: 0 }, tiny: { leaves: 0, scale: 0 } });
  assert.equal(at(12).low.leaves, 1);
  let last = at(1);
  for (let z = 1; z < 42; z += 0.05) {
    const now = at(z), leaves = now.medium.leaves + now.low.leaves + now.tiny.leaves;
    if (z < 40) assert.ok(Math.abs(leaves - 1) < 1e-6, `z=${z}: ${leaves}`);
    for (const k of ['medium', 'low', 'tiny']) for (const p of ['leaves', 'scale']) {
      if (k === 'tiny' && z > 40 && p === 'leaves') continue; // already gone
      if (p === 'scale' && (k !== 'tiny' || z < 30)) continue;
      assert.ok(Math.abs(now[k][p] - last[k][p]) < 0.05, `${k}.${p} z=${z}`);
    }
    last = now;
  }
  assert.equal(at(41).tiny.scale, 0);
  field.fade = 0;
  assert.equal(at(9.9).medium.leaves, 1); assert.equal(at(9.9).low.leaves, 0); assert.equal(at(10.1).low.leaves, 1);
  assert.throws(() => new BushField({ distances: [10, 5, 40] }), /distances/);
  assert.throws(() => new BushField({ fade: 2 }), /fade/);
});

test('every preset works at every level, the flower form does not change the shape', () => {
  for (const preset of Object.keys(presets)) for (const [detail, most] of [['medium', 90000], ['low', 11000], ['tiny', 3000]]) {
    const b = new Bush({ preset, detail, litter: { count: 0 } }), g = b.bake(detail);
    for (const [name, a] of Object.entries(g.attributes)) assert.ok(a.array.every(Number.isFinite), `${preset}/${detail}/${name}`);
    assert.equal(g.index.count / 3, b.triangleCount);
    assert.ok(b.triangleCount < most, `${preset}/${detail}: ${b.triangleCount}`);
  }
  const plain = shape(new Bush(small));
  for (const form of ['rose', 'ball', 'cone', 'spray']) {
    const b = new Bush({ ...small, flowers: { form, count: 90, accent: '#fff' } });
    assert.deepEqual(shape(b), plain, form);
    const n = b.getObjectByName('flowers').count;
    assert.ok(n > 5 && n <= 90, `${form}: ${n}`);
  }
  assert.throws(() => new Bush({ flowers: { form: 'star' } }), /simple, rose, ball, cone, spray/);
});

test('touch: a contact that returns to the list does not hit the bush, strength weakens it', () => {
  const push = (contact, frames) => {
    const b = new Bush(small), shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    b.getObjectByName('branches').material.onBeforeCompile(shader);
    for (const list of frames(contact)) { b.contacts = list; b.update(1 / 60); }
    return { bend: shader.uniforms.uBend.value, touch: shader.uniforms.uTouch.value[0] };
  };
  const c = { position: new Vector3(-3, 0, 0) };
  const back = push(c, function* () { yield [c]; yield []; c.position.x = -2.7; yield []; c.position.x = -0.5; c.position.z = 0.1; yield [c]; });
  assert.equal(back.bend.z, 0, 'no trembling');
  const still = (strength) => push({ position: new Vector3(-0.5, 0, 0), strength }, function* (x) { for (let i = 0; i < 20; i++) yield [x]; });
  assert.equal(still(0).bend.length(), 0);
  assert.equal(still(0.5).touch.w, 0.175);
  assert.ok(still(0.5).bend.x < still(1).bend.x * 0.6);
});
