import { MathUtils, Vector3 } from 'three';

const { lerp } = MathUtils;
export const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);
/** The golden angle: leaves and branches do not cover each other */
export const GOLDEN = 2.39996;

const LEVELS = [
  { steps: 11, wobble: 0.13, up: 0.05, kids: 8, from: 0.22 }, // stem
  { steps: 7, wobble: 0.2, up: 0.07, kids: 6, from: 0.15 },   // branch
  { steps: 5, wobble: 0.24, up: 0.06 },                       // twig
];

/** A direction perpendicular to the axis d, at the given angle */
export function sideOf(d, angle) {
  return new Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? SIDE : UP).normalize().applyAxisAngle(d, angle);
}

/**
 * Grows the axes of the bush. Point: { p: position, d: direction, r: radius, t: time of growth }.
 * @returns {{ branches: { points: object[], level: number }[], twigs: object[][] }}
 */
export function growSkeleton(rng, { stems, width, height }) {
  const branches = [], twigs = [];

  const grow = (origin, dir, length, radius, level, born) => {
    const L = LEVELS[level], points = [], step = length / L.steps, d = dir.clone(), p = origin.clone();
    for (let i = 0; i <= L.steps; i++) {
      const f = i / L.steps;
      points.push({ p: p.clone(), d: d.clone(), r: Math.max(0.0011, radius * (1 - f * (level === 2 ? 0.8 : 0.72))), t: born + (f * length) / 3 });
      const out = new Vector3(p.x, 0, p.z);
      if (out.lengthSq() > 1e-6) out.normalize();
      d.addScaledVector(rng.direction(), L.wobble).addScaledVector(UP, L.up).addScaledVector(out, 0.035 * width).normalize();
      if (p.y < 0.4 && d.y < 0.3) d.y = lerp(d.y, 0.4, 0.6); // keep low branches off the ground
      p.addScaledVector(d, step);
    }
    branches.push({ points, level });
    if (level === 2) { twigs.push(points); return; }

    const spin = rng.range(0, 6.28);
    for (let i = 0; i <= L.kids; i++) {
      const tip = i === L.kids;
      const f = tip ? 1 : L.from + ((1 - L.from) * (i + rng.next())) / L.kids;
      const x = f * L.steps, j = Math.min(L.steps - 1, Math.floor(x)), k = x - j, a = points[j], b = points[j + 1];
      const at = a.p.clone().lerp(b.p, k), along = a.d.clone().lerp(b.d, k).normalize(), r = lerp(a.r, b.r, k);
      const side = sideOf(along, spin + i * GOLDEN + rng.range(-0.4, 0.4));
      const angle = tip ? rng.range(0, 0.2) : rng.range(0.55, 1.05);
      const next = along.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle)).normalize();
      const len = level === 0 ? rng.range(0.5, 0.85) * (1.12 - 0.45 * f) : rng.range(0.17, 0.34);
      grow(at, next, len, Math.min(r * (tip ? 1 : 0.68), level === 0 ? 0.015 : 0.0052), level + 1, lerp(a.t, b.t, k));
    }
  };

  for (let i = 0; i < stems; i++) {
    const a = i * GOLDEN + rng.range(-0.3, 0.3), k = Math.sqrt((i + 0.5) / stems), tilt = k * rng.range(0.75, 1.05) * width;
    grow(
      new Vector3(Math.cos(a) * k * 0.13, -0.04, Math.sin(a) * k * 0.13),
      new Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)),
      rng.range(1.15, 1.5) * lerp(1.05, 0.84, k) * height, rng.range(0.019, 0.031), 0, 0,
    );
  }

  // Scale growth times into 0..1, so the tips of a tall bush open in time too
  const last = Math.max(...twigs.map((t) => t[t.length - 1].t));
  if (last > 0.85) for (const b of branches) for (const q of b.points) q.t *= 0.85 / last;
  return { branches, twigs };
}
