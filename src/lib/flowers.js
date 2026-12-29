import { Color, MathUtils, Vector3 } from 'three';
import { GOLDEN, UP, sideOf } from './skeleton.js';

const { lerp } = MathUtils;
export const FORMS = ['simple', 'rose', 'ball', 'cone', 'spray'];

/** Smallest distance between flower heads, so they do not grow into each other */
const GAP = { rose: 0.15, ball: 0.27, cone: 0.2, spray: 0 };

/**
 * Spreads roses and flower clusters evenly over the crown. `spots`: places where a flower may open.
 * Random numbers are drawn after those of leaves and branches, so the flower form never changes the bush's shape.
 */
export function placeBlooms(rng, spots, core, { form, count, size, color, accent }) {
  const flowers = [], centres = [], base = new Color(color), second = new Color(accent ?? color), gap = GAP[form] * Math.max(0.5, size);
  const add = (p, face, out, tone, ao, born, scale) => flowers.push({
    p, face, out, ao, born, size: scale, phase: rng.next(),
    dir: new Vector3().crossVectors(face, rng.direction()).normalize(),
    color: base.clone().lerp(second, MathUtils.clamp(tone, 0, 1)).offsetHSL(rng.range(-0.01, 0.01), rng.range(-0.06, 0.04), rng.range(-0.04, 0.05)),
  });
  rng.shuffle(spots);
  for (const { p, t } of spots) {
    if (flowers.length >= count) break;
    if (gap && centres.some((c) => c.distanceToSquared(p) < gap * gap)) continue;
    centres.push(p);
    const out = p.clone().sub(core).normalize(), born = t + 0.12, tone = rng.next(), k = size * rng.range(0.85, 1.15);
    if (form === 'rose') {
      const face = out.clone().addScaledVector(UP, 0.4).addScaledVector(rng.direction(), 0.25).normalize();
      add(p.clone().addScaledVector(out, 0.03), face, face, tone, 1, born, 0.15 * k);
    } else if (form === 'spray') { // along the twig, in every direction
      const face = out.clone().multiplyScalar(0.7).addScaledVector(rng.direction(), 0.8).normalize();
      add(p.clone().addScaledVector(face, 0.012).addScaledVector(rng.direction(), 0.02), face, out, tone, 1, born, 0.056 * k);
    } else if (form === 'ball') {
      const axis = out.clone().addScaledVector(UP, 0.4).normalize(), r = 0.105 * k, centre = p.clone().addScaledVector(axis, r * 0.5), n = 34;
      for (let i = 0; i < n && flowers.length < count; i++) { // the back is hidden in the leaves and needs no flowers
        const h = 1 - (1.5 * (i + 0.5)) / n, side = sideOf(axis, i * GOLDEN);
        const d = side.multiplyScalar(Math.sqrt(1 - h * h)).addScaledVector(axis, h);
        add(centre.clone().addScaledVector(d, r * rng.range(0.93, 1.05)), d.clone().addScaledVector(rng.direction(), 0.2).normalize(), d, tone + rng.range(-0.12, 0.12), lerp(0.7, 1, (h + 0.5) / 1.5), born, 0.066 * k);
      }
    } else {
      const axis = out.clone().multiplyScalar(0.55).addScaledVector(UP, 0.85).addScaledVector(rng.direction(), 0.15).normalize(), n = 44;
      for (let i = 0; i < n && flowers.length < count; i++) {
        const f = 1 - Math.sqrt(1 - (i + 0.5) / n), side = sideOf(axis, i * GOLDEN); // denser towards the base
        const at = p.clone().addScaledVector(axis, (f * 0.27 - 0.02) * k).addScaledVector(side, (0.066 * (1 - f) ** 0.75 + 0.004) * k);
        const face = side.addScaledVector(axis, 0.35 + f).addScaledVector(rng.direction(), 0.25).normalize();
        add(at, face, face, f * 0.9 + tone * 0.3, lerp(0.78, 1, f), born, 0.046 * k * lerp(1, 0.65, f));
      }
    }
  }
  return flowers;
}
