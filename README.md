<div align="center">

# three-buta

**Procedural 3D bushes for [Three.js](https://threejs.org), with real leaves, wind, flowers and berries.**

[![npm version](https://img.shields.io/npm/v/three-buta?color=2f5a1c)](https://www.npmjs.com/package/three-buta)
[![npm downloads per month](https://img.shields.io/npm/dm/three-buta?logo=npm&logoColor=white&label=downloads&color=2f5a1c)](https://www.npmjs.com/package/three-buta)
[![Three.js r180+](https://img.shields.io/badge/three.js-r180%2B-2f5a1c)](https://threejs.org)
[![Demo deploy](https://github.com/hexjasur/three-buta/actions/workflows/pages.yml/badge.svg)](https://github.com/hexjasur/three-buta/actions/workflows/pages.yml)
[![MIT license](https://img.shields.io/npm/l/three-buta?color=2f5a1c)](https://github.com/hexjasur/three-buta/blob/main/LICENSE)

[![A 3D bush grows out of the ground, sways in the wind and changes between green, flowering, dark, autumn and berry looks](https://raw.githubusercontent.com/hexjasur/three-buta/main/docs/media/demo.gif)](https://hexjasur.github.io/three-buta/)

**[Open the live demo](https://hexjasur.github.io/three-buta/)** · [npm](https://www.npmjs.com/package/three-buta) · [Report a bug](https://github.com/hexjasur/three-buta/issues)

</div>

## Why three-buta

- **Real leaves.** Every leaf is folded 3D geometry, not a flat picture on a card, so close-ups hold up.
- **Alive.** Wind bends branches and flutters leaves on the GPU. `grow()` raises the bush out of the ground.
- **Reacts to touch.** Give it a player or a ball: branches part around it and spring back.
- **Scales up.** `BushField` draws hundreds of bushes with instancing and levels of detail.
- **Repeatable.** The same seed always gives the same bush.
- **Nothing to download.** No models and no image files; bark and leaf textures are drawn in code.
- **Small.** About 15 KB gzipped, or 13 KB without `BushField`, with Three.js as the only peer dependency.
- **Typed.** TypeScript definitions included.

*Buta* is the Uzbek word for bush.

## Presets

| `green` | `bloom` | `berry` | `autumn` | `dark` |
|:---:|:---:|:---:|:---:|:---:|
| ![Green 3D bush](https://raw.githubusercontent.com/hexjasur/three-buta/main/docs/media/green.jpg) | ![3D bush with pink flowers](https://raw.githubusercontent.com/hexjasur/three-buta/main/docs/media/bloom.jpg) | ![3D bush with red berries](https://raw.githubusercontent.com/hexjasur/three-buta/main/docs/media/berry.jpg) | ![Orange autumn 3D bush](https://raw.githubusercontent.com/hexjasur/three-buta/main/docs/media/autumn.jpg) | ![Dark purple 3D bush](https://raw.githubusercontent.com/hexjasur/three-buta/main/docs/media/dark.jpg) |

| `lilac` | `hydrangea` | `rose` | `forsythia` |
|:---:|:---:|:---:|:---:|
| ![3D lilac bush with purple flower cones](https://raw.githubusercontent.com/hexjasur/three-buta/main/docs/media/lilac.jpg) | ![3D hydrangea bush with blue and pink flower balls](https://raw.githubusercontent.com/hexjasur/three-buta/main/docs/media/hydrangea.jpg) | ![3D rose bush with red roses](https://raw.githubusercontent.com/hexjasur/three-buta/main/docs/media/rose.jpg) | ![3D forsythia bush covered in yellow flowers](https://raw.githubusercontent.com/hexjasur/three-buta/main/docs/media/forsythia.jpg) |

A preset is only a few numbers and colours. Nothing is built or loaded for the presets you do not use.

## Install

```sh
npm install three-buta three
```

## Quick start

```js
import { Bush } from 'three-buta';

const bush = new Bush({ preset: 'bloom', seed: 7 });
scene.add(bush);
bush.grow(); // optional growth animation

// in your render loop, delta in seconds
bush.update(delta);
```

<details>
<summary><b>Complete page, no build step</b></summary>

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>three-buta</title>
  <style>body { margin: 0; overflow: hidden }</style>
  <script type="importmap">
    { "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/",
      "three-buta": "https://cdn.jsdelivr.net/npm/three-buta@0.4/build/three-buta.js"
    } }
  </script>
</head>
<body>
<script type="module">
  import * as THREE from 'three';
  import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
  import { Bush } from 'three-buta';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  document.body.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d8e3d3');
  const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 50);
  camera.position.set(3, 2, 5);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.9, 0);

  const sun = new THREE.DirectionalLight('#fff3df', 4);
  sun.position.set(4, 6, 2);
  sun.castShadow = true;
  scene.add(sun, new THREE.HemisphereLight('#d9ebff', '#5d6b35', 2.5));

  const bush = new Bush({ preset: 'bloom' });
  scene.add(bush);
  bush.grow();

  let last = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    bush.update((now - last) / 1000);
    last = now;
    controls.update();
    renderer.render(scene, camera);
  });
</script>
</body>
</html>
```

</details>

## Touch

```js
bush.contacts = [{ position: player.position, radius: 0.35, height: 1.7 }];
```

Set it once. `position` is the lowest point of the thing in world space, and `update()` reads it every frame. The nearest four contacts part the leaves. To let a contact appear or leave gently, change its `strength` between `0` and `1`.

## React Three Fiber

```jsx
import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Bush } from 'three-buta';

export function BushView({ options, ...props }) {
  const group = useRef(null), bush = useRef(null);
  const key = JSON.stringify(options); // rebuild only when the options really change
  useLayoutEffect(() => {
    const b = bush.current = new Bush(JSON.parse(key ?? '{}'));
    group.current.add(b);
    b.grow();
    return () => b.dispose();
  }, [key]);
  useFrame((_, delta) => bush.current.update(delta));
  return <group ref={group} {...props} />;
}

// <Canvas shadows> … <BushView options={{ preset: 'bloom', seed: 7 }} position={[0, 0, 0]} /> … </Canvas>
```

A complete project is in [examples/react-three-fiber](https://github.com/hexjasur/three-buta/tree/main/examples/react-three-fiber).

## Many bushes

```js
import { BushField } from 'three-buta';

const field = new BushField({
  kinds: [{ preset: 'green', seed: 1 }, { preset: 'berry', seed: 2 }],
  items: [{ x: 0, y: 0, z: 0, scale: 0.8, rotation: 1, kind: 0 }, { x: 4, y: 0.2, z: 1, kind: 1 }],
  distances: [12, 34, 110], // where medium, low and tiny detail end
});
scene.add(field);
field.contacts = [{ position: player.position }];

// in your render loop
field.update(delta, camera, player.position);
```

Near each distance leaves are swapped one by one, so the change of detail does not pop. `fade` (default `0.25`) sets how much of the distance that takes; `0` switches at once.

Each kind is grown once and shared by all its copies. `onTouch(item, contact, speed)` tells you when something moves through a bush, `extend(shader)` lets you add your own effects such as snow, and `place(items)` replaces the bushes. Field bushes have no `grow()` animation or litter.

To build your own system, `bush.bake('low')` returns one bush as a single `BufferGeometry`.

## GLB for Blender and game engines

The [demo](https://hexjasur.github.io/three-buta/) has a **Download GLB** button. In code, use `bake()` with Three.js's exporter:

```js
import { Mesh, MeshStandardMaterial, DoubleSide } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const geometry = bush.bake('medium').deleteAttribute('aRoot'); // aRoot is only for BushField's wind
const material = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.7 });
const glb = await new GLTFExporter().parseAsync(new Mesh(geometry, material), { binary: true });
```

Wind and growth run in a shader, so the file holds a still bush.

## Options

Pass any of these to `new Bush({ ... })` or `bush.set({ ... })`.

| Option | Default | Meaning |
|---|---|---|
| `preset` | – | `green`, `bloom`, `berry`, `autumn`, `dark`, `lilac`, `hydrangea`, `rose` or `forsythia` (constructor only) |
| `seed` | `7` | Shape of the bush |
| `detail` | `high` | `high`, `medium`, `low` or `tiny`: same shape, about 440k, 41k, 6k or 1.5k triangles |
| `stems` | `14` | Stems rising from the ground |
| `height`, `width` | `1` | Stem length and outward lean |
| `wind` | `1` | Wind strength, `0` is still |
| `bark` | `#6d5741` | Branch colour |
| `leaves` | | `density`, `size`, `width`, `inner`, `outer`, `young` |
| `flowers` | | `count` (maximum), `size`, `color`, `accent` (second colour) and `form`: `simple`, `rose`, `ball`, `cone` or `spray` |
| `berries` | | `count` (maximum), `size`, `color` |
| `litter` | | Fallen leaves: `count`, `radius`, and `ground: (x, z) => y` to lay them on a slope |

A misspelled option or an impossible value throws an error that names it, and the bush stays as it was.

Mix them freely, for example an autumn bush with purple berries:

```js
new Bush({ preset: 'autumn', berries: { count: 200, color: '#5b2a86' } });
```

## API

| | |
|---|---|
| `bush.update(delta)` | Advance wind and growth; call every frame |
| `bush.grow(seconds = 3.2)` | Play the growth animation |
| `bush.growth` | Set growth yourself, from `0` to `1` |
| `bush.wind` | Change wind immediately, without a rebuild |
| `bush.contacts` | What touches the bush |
| `bush.bake(detail)` | The bush as one geometry |
| `bush.set(options)` | Merge options and rebuild |
| `bush.loadPreset(name)` | New look, same seed and size |
| `bush.leafCount`, `bush.triangleCount` | What the bush costs |
| `bush.dispose()` | Free GPU memory |

`Bush` extends `THREE.Group`, so `position`, `rotation` and `scale` work as usual. A default bush is about 2 units tall.

## Good to know

- Needs Three.js r180 or newer and `WebGLRenderer`. `WebGPURenderer` does not support the shader hooks used here.
- Light glowing through leaves uses the scene's first `DirectionalLight`.
- A default bush has roughly 19,000 leaves and 440,000 triangles in a handful of draw calls. Use a lower `detail` for bushes further away and `BushField` for many. All bushes share their textures.

## Development

```sh
npm install
npm run dev        # demo site
npm test
npm run build      # library to build/, demo to dist/
```

To release, run `npm version patch` (or `minor`, `major`) and `git push --follow-tags`. GitHub Actions publishes to npm and GitHub Packages (`@hexjasur/three-buta`) and opens a GitHub release.

## Credits

The idea of growing plants from sections and recursive branches was inspired by [ez-tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck. The code here is written independently.

## License

[MIT](https://github.com/hexjasur/three-buta/blob/main/LICENSE) © Jasurbek Haydarov
