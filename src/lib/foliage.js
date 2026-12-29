import { Color, MathUtils, Quaternion, Vector3 } from 'three';
import { placeBlooms } from './flowers.js';
import { GOLDEN, UP, sideOf } from './skeleton.js';

const { clamp, lerp, smoothstep } = MathUtils;

/** Puts leaves, flowers and berries on the twigs and scatters fallen leaves on the ground. */
export function placeFoliage(rng, twigs, options) {
  const { leaves: L, flowers: F, berries: B, litter } = options;
  const tips = twigs.map((t) => t[t.length - 1].p);
  const mean = tips.reduce((a, p) => a.add(p), new Vector3()).divideScalar(tips.length || 1);
  const core = new Vector3(mean.x, mean.y * 0.72, mean.z);
  const reach = (f) => Math.max(1e-3, tips.map(f).sort((a, b) => a - b)[Math.floor(tips.length * 0.93)] ?? 1);
  const rx = reach((p) => Math.hypot(p.x - core.x, p.z - core.z)), ry = reach((p) => Math.abs(p.y - core.y));
  // 0 = centre of the crown, 1 = its surface. Inner leaves are darker
  const depth = (p) => Math.hypot((p.x - core.x) / rx, (p.y - core.y) / ry, (p.z - core.z) / rx);

  const inner = new Color(L.inner), outer = new Color(L.outer), young = new Color(L.young), petal = new Color(F.color);
  const simple = F.form === 'simple';
  const leaves = [], flowers = [], fallen = [], berries = [];

  for (const pts of twigs) {
    const n = L.density > 0 ? Math.max(1, Math.round(L.density * rng.range(0.75, 1.25))) : 0;
    const spin = rng.range(0, 6.28), tone = rng.range(-0.1, 0.1), last = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const f = clamp((i + rng.range(0.1, 0.9)) / n, 0, 1), x = f * last, j = Math.min(last - 1, Math.floor(x));
      const a = pts[j], p = a.p.clone().lerp(pts[j + 1].p, x - j);
      if (p.y < 0.06) continue;
      const out = p.clone().sub(core);
      out.y = out.y * 1.1 + 0.15;
      out.normalize();
      const dir = a.d.clone().multiplyScalar(lerp(0.35, 0.9, f)).addScaledVector(sideOf(a.d, spin + i * GOLDEN), 0.85)
        .addScaledVector(out, 0.3).addScaledVector(rng.direction(), 0.22).normalize();
      const face = out.clone().multiplyScalar(0.7).addScaledVector(UP, 0.75).addScaledVector(rng.direction(), 0.5);
      const e = clamp(depth(p), 0, 1.15);
      const color = inner.clone().lerp(outer, clamp(e * 0.95 + tone + rng.range(-0.15, 0.15), 0, 1))
        .lerp(young, clamp((f - 0.55) * 1.1 * e + rng.range(-0.2, 0.22), 0, 0.8))
        .offsetHSL(rng.range(-0.012, 0.012), rng.range(-0.05, 0.05), rng.range(-0.025, 0.025));
      leaves.push({
        p, dir, face, out, color,
        ao: lerp(0.3, 1, smoothstep(e, 0.3, 1)) * lerp(0.55, 1, smoothstep(p.y, 0, 0.6)),
        born: a.t + 0.05, phase: rng.next(), size: rng.range(0.072, 0.118) * L.size * lerp(1.05, 0.72, f * f),
      });
    }

    const tip = pts[last];
    if (simple && flowers.length < F.count && depth(tip.p) > 0.72 && rng.next() < 0.85) {
      const out = tip.p.clone().sub(core).normalize();
      const m = Math.min(F.count - flowers.length, 1 + Math.floor(rng.next() * 3));
      for (let i = 0; i < m; i++) {
        const face = out.clone().addScaledVector(UP, 0.35).addScaledVector(rng.direction(), 0.5).normalize();
        flowers.push({
          p: tip.p.clone().addScaledVector(out, 0.035).addScaledVector(rng.direction(), 0.03),
          dir: new Vector3().crossVectors(face, rng.direction()).normalize(), face, out,
          color: petal.clone().offsetHSL(rng.range(-0.015, 0.015), rng.range(-0.1, 0.1), rng.range(-0.06, 0.12)),
          ao: 1, born: tip.t + 0.12, phase: rng.next(), size: rng.range(0.055, 0.082) * F.size,
        });
      }
    }
  }

  const dry = new Color('#7a4a1e');
  for (let i = 0; i < litter.count; i++) {
    const a = rng.range(0, 6.28), r = litter.radius * Math.sqrt(rng.next());
    const p = new Vector3(Math.cos(a) * r, rng.range(0.012, 0.03), Math.sin(a) * r);
    const dir = new Vector3(rng.range(-1, 1), rng.range(-0.12, 0.12), rng.range(-1, 1)).normalize();
    const face = new Vector3(rng.range(-0.3, 0.3), 1, rng.range(-0.3, 0.3));
    let out = UP;
    if (litter.ground) { // the leaf lies along the slope
      const y = litter.ground(p.x, p.z), e = 0.05;
      out = new Vector3(y - litter.ground(p.x + e, p.z), e, y - litter.ground(p.x, p.z + e)).normalize();
      const tilt = new Quaternion().setFromUnitVectors(UP, out);
      p.y += y; dir.applyQuaternion(tilt); face.applyQuaternion(tilt);
    }
    fallen.push({
      p, dir, face, out,
      color: young.clone().lerp(dry, rng.range(0.35, 0.9)), ao: 0.8, born: -1, phase: 0, size: rng.range(0.07, 0.11) * L.size,
    });
  }

  // Berries are placed last, so they do not change the shape of other presets
  if (B.count > 0) {
    const ripe = new Color(B.color), spots = twigs.filter((t) => depth(t[3].p) > 0.62 && t[3].p.y > 0.2);
    rng.shuffle(spots); // spread evenly on all sides
    for (const twig of spots) {
      if (berries.length >= B.count) break;
      const at = twig[2 + Math.floor(rng.next() * 3)], out = at.p.clone().sub(core).normalize();
      const n = Math.min(B.count - berries.length, 2 + Math.floor(rng.next() * 3));
      for (let i = 0; i < n; i++) {
        // The stalk bends and the berry hangs down
        const dir = new Vector3(0, -0.75, 0).addScaledVector(out, 0.75).addScaledVector(rng.direction(), 0.6).normalize();
        berries.push({
          p: at.p.clone(), dir, face: rng.direction(), out,
          color: ripe.clone().offsetHSL(rng.range(-0.012, 0.018), rng.range(-0.08, 0.04), rng.range(-0.07, 0.05)),
          ao: 1, born: at.t + 0.14, phase: rng.next(), size: rng.range(0.1, 0.13) * B.size,
        });
      }
    }
  }
  if (!simple && F.count > 0) {
    // spray flowers open along the whole twig, the others only at its tip
    const spray = F.form === 'spray', spots = twigs.flatMap((t) => t.slice(spray ? 1 : -1)).filter(({ p }) => depth(p) > (spray ? 0.45 : 0.8) && p.y > (spray ? 0.12 : 0.3));
    flowers.push(...placeBlooms(rng, spots, core, F));
  }
  return { leaves, flowers, berries, fallen, radius: rx, height: core.y + ry };
}
