import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import * as lib from '../src/lib/index.js';

// The demo imports the library by its package name, like the alias in vite.config.js
const entry = new URL('../src/lib/index.js', import.meta.url).href;
registerHooks({ resolve: (name, context, next) => (name === 'three-buta' ? { url: entry, shortCircuit: true } : next(name, context)) });
const { DEFAULTS, codeFor, highlight, linkFor, readLink } = await import('../src/app/share.js');
const { Finger } = await import('../src/app/finger.js');
const { exportMesh } = await import('../src/app/export.js');

test('a link restores the settings exactly and drops broken values', () => {
  const state = { kind: 'berry', seed: 123, dens: 9, wide: 140, wind: 0, sun: 20, field: true };
  const link = linkFor(state, 'https://example.com/three-buta/?old=1#x');
  assert.ok(link.startsWith('https://example.com/three-buta/?kind=berry&'));
  assert.deepEqual(readLink(new URL(link).search), state);
  assert.deepEqual(readLink(''), {});
  assert.deepEqual(readLink('?kind=toString&seed=abc&dens=-4&wide=1e3&sun='), {});
  assert.deepEqual(readLink('?dens=999&sun=1'), { dens: 34, sun: 10 });
});

test('the copied code runs and gives the settings on the screen', () => {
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

test('the code shown is the code that is copied', () => {
  for (const state of [{ kind: 'rose', wide: 130, wind: 70 }, { field: true }]) {
    const code = codeFor({ ...DEFAULTS, ...state }), parts = highlight(code);
    assert.equal(parts.map(([, text]) => text).join(''), code);
    assert.ok(parts.some(([kind, text]) => kind === 's' && text === "'three-buta'"));
    assert.ok(parts.some(([kind, text]) => kind === 'c' && text.startsWith('// in your render loop')));
  }
});

test('mesh for GLB: colours are 0..1 and triangles face the same way as their normals', () => {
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

test('the bush stays still while the view turns and bends when the cursor touches it', () => {
  const bush = new lib.Bush({ stems: 3, leaves: { density: 3 } }), camera = new PerspectiveCamera(32, 1.4, 0.1, 60), target = new Vector3(0, 0.92, 0);
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
  bush.getObjectByName('branches').material.onBeforeCompile(shader);
  const bend = shader.uniforms.uBend.value, finger = new Finger(camera, target);
  let angle = 0;
  const frame = () => {
    camera.position.set(Math.sin(angle) * 6, 1.9, Math.cos(angle) * 6); camera.lookAt(target); camera.updateMatrixWorld();
    bush.contacts = finger.update(1 / 60, false); bush.update(1 / 60);
    return bend.length();
  };
  const most = (n, each) => { let top = 0; for (let i = 0; i < n; i++) { each?.(i); top = Math.max(top, frame()); } return top; };

  assert.ok(most(40, (i) => finger.move(-0.3 + i * 0.015, 0, false)) > 0.1, 'the cursor pushes the bush');
  most(400); assert.equal(bend.length(), 0, 'the bush settles when the cursor rests');

  finger.down(0.2, 0, false);
  assert.equal(most(60, (i) => { finger.move(0.2 - i * 0.01, 0, false); angle += 0.03; }), 0, 'while turning');
  finger.up();
  assert.equal(most(60, () => { angle += 0.02; }), 0, 'after the button is released and the camera still turns');
  assert.ok(most(5, () => finger.move(0.25, 0, false)) < 0.1, 'no blow when touching again');
  most(400);

  finger.down(0.1, 0, true);
  assert.ok(most(30) > 0.02, 'a tap on a phone pushes the bush');
  finger.up(); most(400);
  finger.down(0.1, 0, true); finger.move(0.2, 0, true);
  assert.equal(most(60, (i) => { finger.move(0.2 + i * 0.01, 0, true); angle += 0.03; }), 0, 'turning on a phone');
});
