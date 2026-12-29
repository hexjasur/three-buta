import { RNG } from './rng.js';
import { placeFoliage } from './foliage.js';
import { growSkeleton } from './skeleton.js';

/**
 * Levels of detail. Numbers are the most leaves, flowers and berries drawn.
 * The remaining ones grow larger, so the crown keeps its volume.
 * `share`: for a bush covered in flowers, keep this share of them instead of `flowers`. `far`: use lighter flowers.
 * `min`: thinner branches are not drawn. `seg`: sides of a stem, a branch and a twig.
 */
export const DETAIL = {
  high: { leaf: 'full', leaves: Infinity, flowers: Infinity, share: 1, far: false, berries: Infinity, min: 0, seg: [9, 6, 4], berry: [10, 7] },
  medium: { leaf: 'light', leaves: 3600, flowers: 170, share: 0.5, far: false, berries: 130, min: 0.0034, seg: [6, 4, 3], berry: [6, 4] },
  low: { leaf: 'flat', leaves: 1500, flowers: 80, share: 0.32, far: true, berries: 45, min: 0.007, seg: [4, 3, 3], berry: [4, 3] },
  tiny: { leaf: 'flat', leaves: 520, flowers: 30, share: 0.12, far: true, berries: 0, min: 0.017, seg: [3, 3, 3], berry: [4, 3] },
};

export function detailOf(name) {
  if (!Object.hasOwn(DETAIL, name)) throw new Error(`three-buta: unknown detail "${name}". Available: ${Object.keys(DETAIL).join(', ')}`);
  return DETAIL[name];
}

/** The full description of a bush. Every level of detail comes from this one, so the shape stays the same. */
export function plantBush(options) {
  const rng = new RNG(options.seed * 7919 + 13);
  const { branches, twigs } = growSkeleton(rng, options);
  return { branches, ...placeFoliage(rng, twigs, options) };
}

/** Flowers for one level. A bush covered in flowers must keep its colour far away: more of them stay, each one lighter */
export function thinFlowers(items, q) {
  const dense = items.length > 500;
  return { flowers: thin(items, Math.max(q.flowers, dense ? Math.ceil(items.length * q.share) : 0)), look: !q.far ? 'near' : dense ? 'square' : 'far' };
}

/** Thins a list evenly and enlarges the items that stay */
export function thin(items, max) {
  if (items.length <= max) return items;
  const grow = (items.length / Math.max(1, max)) ** 0.4;
  return Array.from({ length: max }, (_, i) => {
    const item = items[Math.floor((i * items.length) / max)];
    return { ...item, size: item.size * grow };
  });
}
