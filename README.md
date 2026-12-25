# three-buta

Procedural 3D bushes for [Three.js](https://threejs.org). Every leaf is real folded geometry, not a flat picture. Includes wind, a growth animation, flowers and four presets. No image files to load: textures are drawn in code.

*Buta* is Uzbek for bush.

**[Live demo](https://hexjasur.github.io/three-buta/)**

```sh
npm install three-buta three
```

```js
import { Bush } from 'three-buta';

const bush = new Bush({ preset: 'bloom', seed: 7 });
scene.add(bush);
bush.grow(); // optional: rise out of the ground

// in your render loop, delta in seconds
bush.update(delta);
```

The same seed always gives the same bush. A bush is about 2 units tall; use `bush.scale` to fit your scene.

## Options

| Option | Default | Meaning |
|---|---|---|
| `preset` | – | `green`, `dark`, `autumn` or `bloom` |
| `seed` | `7` | Shape of the bush |
| `stems` | `14` | Stems rising from the ground |
| `height`, `width` | `1` | Stem length and outward lean |
| `wind` | `1` | Wind strength, `0` is still |
| `bark` | `#6d5741` | Branch colour |
| `leaves` | | `density`, `size`, `inner`, `outer`, `young` |
| `flowers` | | `count` (maximum), `size`, `color` |
| `litter` | | Fallen leaves: `count`, `radius` |

```js
bush.set({ leaves: { density: 10, outer: '#7a2f8f' } }); // merge and rebuild
bush.loadPreset('autumn');                               // new look, same shape settings
bush.wind = 2;                                           // immediate, no rebuild
bush.dispose();                                          // free GPU memory
```

## Good to know

- Needs `WebGLRenderer`. `WebGPURenderer` does not support the shader hooks used here.
- Light glowing through leaves uses the scene's first `DirectionalLight`.
- A default bush is roughly 19,000 leaves and 450,000 triangles. For many bushes, lower `stems` and `leaves.density`.

## Development

```sh
npm install
npm run dev        # demo site
npm test
npm run build      # library to build/, demo to dist/
```

### Releasing

```sh
npm version patch   # or minor / major
git push --follow-tags
```

GitHub Actions then publishes the new version to npm and GitHub Packages (`@hexjasur/three-buta`) and opens a GitHub release.

## Credits

The idea of growing plants from sections and recursive branches was inspired by [ez-tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck. The code here is written independently.

## License

MIT © Jasurbek Haydarov
