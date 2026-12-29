import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import * as lib from '../src/lib/index.js';

// Demo kutubxonani paket nomi bilan chaqiradi (vite'dagi alias kabi)
const entry = new URL('../src/lib/index.js', import.meta.url).href;
registerHooks({ resolve: (name, context, next) => (name === 'three-buta' ? { url: entry, shortCircuit: true } : next(name, context)) });
const { DEFAULTS, codeFor, highlight, linkFor, readLink } = await import('../src/app/share.js');
const { exportMesh } = await import('../src/app/export.js');

test('havola sozlamalarni aynan qaytaradi, buzuq qiymatlarni tashlaydi', () => {
  const state = { kind: 'berry', seed: 123, dens: 9, wide: 140, wind: 0, sun: 20, field: true };
  const link = linkFor(state, 'https://example.com/three-buta/?old=1#x');
  assert.ok(link.startsWith('https://example.com/three-buta/?kind=berry&'));
  assert.deepEqual(readLink(new URL(link).search), state);
  assert.deepEqual(readLink(''), {});
  assert.deepEqual(readLink('?kind=toString&seed=abc&dens=-4&wide=1e3&sun='), {});
  assert.deepEqual(readLink('?dens=999&sun=1'), { dens: 34, sun: 10 });
});

test('nusxalangan kod ishlaydi va ekrandagi sozlamalarni beradi', () => {
  const run = (state) => {
    const code = codeFor({ ...DEFAULTS, ...state }).replace(/^import .*$/m, '');
    const added = [];
    new Function('Bush', 'BushField', 'scene', 'delta', 'camera', code)(lib.Bush, class extends lib.BushField { update() {} }, { add: (x) => added.push(x) }, 0.1, null);
    return added[0];
  };
  for (const kind of Object.keys(lib.presets)) assert.equal(run({ kind, dens: 4 }).options.leaves.outer, lib.presets[kind].leaves.outer);
  const { options } = run({ kind: 'berry', seed: 55, wide: 130, wind: 70, dens: 5 });
  assert.deepEqual([options.seed, options.width, options.wind, options.leaves.density], [55, 1.3, 2, 5]);
  assert.equal(run({ field: true }).bushCount, 110);
});

test("ko'rsatilgan kod nusxalanadigan kod bilan bir xil", () => {
  for (const state of [{ kind: 'rose', wide: 130, wind: 70 }, { field: true }]) {
    const code = codeFor({ ...DEFAULTS, ...state }), parts = highlight(code);
    assert.equal(parts.map(([, text]) => text).join(''), code);
    assert.ok(parts.some(([kind, text]) => kind === 's' && text === "'three-buta'"));
    assert.ok(parts.some(([kind, text]) => kind === 'c' && text.startsWith('// in your render loop')));
  }
});

test('GLB uchun mesh: ranglar 0..1, uchburchaklar normali bilan bir tomonga qaraydi', () => {
  const g = exportMesh(new lib.Bush({ preset: 'berry', stems: 3 })).geometry, { position: p, normal: n, color } = g.attributes, ix = g.index.array;
  assert.equal(g.attributes.aRoot, undefined);
  assert.ok(color.array.every((v) => v >= 0 && v <= 1));
  let wrong = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const at = (a, k) => [a.getX(ix[i + k]), a.getY(ix[i + k]), a.getZ(ix[i + k])];
    const [a, b, c] = [0, 1, 2].map((k) => at(p, k)), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const m = [0, 1, 2].map((k) => at(n, k)).reduce((s, v) => s.map((x, k) => x + v[k]), [0, 0, 0]);
    if ((u[1] * w[2] - u[2] * w[1]) * m[0] + (u[2] * w[0] - u[0] * w[2]) * m[1] + (u[0] * w[1] - u[1] * w[0]) * m[2] < -1e-12) wrong++;
  }
  assert.ok(wrong / (ix.length / 3) < 0.001, `${wrong}`);
});
