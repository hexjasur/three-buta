import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bush, defaultOptions, presets } from '../src/lib/index.js';

const small = { stems: 3, leaves: { density: 5 } };
const shape = (b) => Array.from(b.getObjectByName('leaves').instanceMatrix.array);

test('bir xil seed bir xil buta, boshqa seed boshqa buta beradi', () => {
  const a = shape(new Bush({ ...small, seed: 5 }));
  assert.deepEqual(a, shape(new Bush({ ...small, seed: 5 })));
  assert.notDeepEqual(a, shape(new Bush({ ...small, seed: 6 })));
});

test('hamma presetda koordinatalar chekli son', () => {
  for (const preset of Object.keys(presets)) {
    const b = new Bush({ preset, ...small });
    for (const m of b.children) {
      assert.ok(m.geometry.attributes.position.array.every(Number.isFinite), `${preset}/${m.name}`);
      if (m.isInstancedMesh) assert.ok(m.instanceMatrix.array.every(Number.isFinite), `${preset}/${m.name}`);
    }
    assert.equal(!!b.getObjectByName('flowers'), preset === 'bloom');
    assert.equal(!!b.getObjectByName('berries'), preset === 'berry');
  }
});

test('sozlamalar aralashmaydi, preset seed va shamolga tegmaydi', () => {
  const before = structuredClone(defaultOptions);
  const b = new Bush({ ...small, seed: 42, wind: 2 });
  b.loadPreset('autumn');
  assert.equal(b.options.seed, 42);
  assert.equal(b.options.leaves.density, 5);
  assert.equal(b.wind, 2);
  assert.deepEqual(defaultOptions, before);
});

test("noto'g'ri nomlar tushunarli xato beradi", () => {
  assert.throws(() => new Bush({ ...small, leafs: {} }), /leafs/);
  assert.throws(() => new Bush({ ...small, leaves: { colour: 1 } }), /leaves\.colour/);
  assert.throws(() => new Bush({ preset: 'yoq' }), /green, dark, autumn, bloom/);
});

test("chetki qiymatlar: bargsiz, gul chegarasi, baland buta", () => {
  assert.equal(new Bush({ stems: 2, leaves: { density: 0 } }).leafCount, 0);
  assert.ok(new Bush({ preset: 'bloom', stems: 6, leaves: { density: 1 }, flowers: { count: 10 } }).getObjectByName('flowers').count <= 10);
  const tall = new Bush({ ...small, height: 4 }), grow = tall.getObjectByName('branches').geometry.attributes.aGrow;
  for (let i = 0; i < grow.count; i++) assert.ok(grow.getX(i) + 0.16 <= 1.2);
});

test('rezavorlar chegaradan oshmaydi, hamma tomonga tarqaladi va shaklni o\'zgartirmaydi', () => {
  const plain = new Bush({ leaves: { density: 3 } }), b = new Bush({ leaves: { density: 3 }, berries: { count: 200 } });
  assert.deepEqual(shape(plain), shape(b));
  const m = b.getObjectByName('berries'), sides = [0, 0, 0, 0];
  assert.equal(m.count, 200);
  for (let i = 0; i < m.count; i++) sides[(m.instanceMatrix.array[i * 16 + 12] > 0 ? 1 : 0) + (m.instanceMatrix.array[i * 16 + 14] > 0 ? 2 : 0)]++;
  assert.ok(Math.min(...sides) >= 15, sides.join());
});

test("grow() update bilan 1 gacha boradi; foydalanuvchi qo'shgan obyekt saqlanadi", () => {
  const b = new Bush(small).grow(1);
  assert.equal(b.growth, 0);
  b.update(0.5); assert.equal(b.growth, 0.5);
  b.update(5); assert.equal(b.growth, 1);
  const extra = b.children[0].clone(); extra.name = 'qush';
  b.add(extra); b.generate();
  assert.ok(b.children.includes(extra));
  b.dispose();
});
