import { Vector3 } from 'three';

/** Seeded random numbers (mulberry32): the same seed gives the same bush. */
export class RNG {
  constructor(seed = 1) { this.s = seed | 0; }

  next() {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(a, b) { return a + (b - a) * this.next(); }

  /** Shuffles a list in place */
  shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  /** A direction spread evenly over the sphere */
  direction() {
    const z = this.range(-1, 1), a = this.range(0, Math.PI * 2), r = Math.sqrt(1 - z * z);
    return new Vector3(r * Math.cos(a), z, r * Math.sin(a));
  }
}
