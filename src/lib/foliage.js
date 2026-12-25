import { Color, MathUtils, Vector3 } from 'three';
import { GOLDEN, UP, sideOf } from './skeleton.js';

const { clamp, lerp, smoothstep } = MathUtils;

/** Novdalarga barg va gul joylaydi, yerga to'kilgan barglarni sochadi. */
export function placeFoliage(rng, twigs, options) {
  const { leaves: L, flowers: F, litter } = options;
  const tips = twigs.map((t) => t[t.length - 1].p);
  const mean = tips.reduce((a, p) => a.add(p), new Vector3()).divideScalar(tips.length || 1);
  const core = new Vector3(mean.x, mean.y * 0.72, mean.z);
  const reach = (f) => Math.max(1e-3, tips.map(f).sort((a, b) => a - b)[Math.floor(tips.length * 0.93)] ?? 1);
  const rx = reach((p) => Math.hypot(p.x - core.x, p.z - core.z)), ry = reach((p) => Math.abs(p.y - core.y));
  // 0 = toj markazi, 1 = tashqi yuzasi. Ichkaridagi barg qorong'iroq
  const depth = (p) => Math.hypot((p.x - core.x) / rx, (p.y - core.y) / ry, (p.z - core.z) / rx);

  const inner = new Color(L.inner), outer = new Color(L.outer), young = new Color(L.young), petal = new Color(F.color);
  const leaves = [], flowers = [], fallen = [];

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
    if (flowers.length < F.count && depth(tip.p) > 0.72 && rng.next() < 0.85) {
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
    fallen.push({
      p: new Vector3(Math.cos(a) * r, rng.range(0.012, 0.03), Math.sin(a) * r),
      dir: new Vector3(rng.range(-1, 1), rng.range(-0.12, 0.12), rng.range(-1, 1)).normalize(),
      face: new Vector3(rng.range(-0.3, 0.3), 1, rng.range(-0.3, 0.3)), out: UP,
      color: young.clone().lerp(dry, rng.range(0.35, 0.9)), ao: 0.8, born: -1, phase: 0, size: rng.range(0.07, 0.11) * L.size,
    });
  }
  return { leaves, flowers, fallen };
}
