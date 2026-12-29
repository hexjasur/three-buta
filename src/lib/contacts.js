import { MathUtils, Vector3, Vector4 } from 'three';

const { clamp } = MathUtils;
/** How many contacts the shader handles at once */
export const MAX_CONTACTS = 4;
const STIFFNESS = 70, DAMPING = 5, SHOVE = 9, LIMIT = 0.8, STEP = 1 / 60;

/** Things touching the bush. Works out their speed and passes them to the shader. */
export class Contacts {
  uniforms = {
    uTouch: { value: Array.from({ length: MAX_CONTACTS }, () => new Vector4()) },
    uTouchH: { value: new Array(MAX_CONTACTS).fill(0) },
  };
  /** @type {{ position: Vector3, radius?: number, height?: number, strength?: number }[]} */
  list = [];
  active = [];
  #seen = new WeakMap();
  #frame = 0;

  /** @param {Vector3} near the four contacts closest to this point are used */
  update(delta, near) {
    const frame = ++this.#frame;
    this.active = this.list.map((c) => {
      let s = this.#seen.get(c);
      if (!s) this.#seen.set(c, s = { last: c.position.clone(), velocity: new Vector3() });
      // Not in the list last frame: the distance covered meanwhile is not a blow
      if (s.frame !== frame - 1) { s.last.copy(c.position); s.velocity.set(0, 0, 0); }
      s.frame = frame; s.strength = clamp(c.strength ?? 1, 0, 1);
      s.position = c.position; s.radius = c.radius ?? 0.35; s.height = c.height ?? 1.7;
      if (delta > 0) {
        s.velocity.subVectors(c.position, s.last).divideScalar(delta);
        if (s.velocity.lengthSq() > 900) s.velocity.set(0, 0, 0); // a teleport, not a speed
        s.last.copy(c.position);
      }
      s.contact = c;
      return s;
    }).sort((a, b) => a.position.distanceToSquared(near) - b.position.distanceToSquared(near));
    for (let i = 0; i < MAX_CONTACTS; i++) {
      const c = this.active[i];
      this.uniforms.uTouch.value[i].set(c?.position.x ?? 0, c?.position.y ?? 0, c?.position.z ?? 0, c ? c.radius * c.strength : 0);
      this.uniforms.uTouchH.value[i] = c?.height ?? 0;
    }
    return this.active;
  }
}

/** How a bush is bent: x and z are the lean, shake is the strength of trembling */
export const createBend = () => ({ x: 0, z: 0, vx: 0, vz: 0, shake: 0 });

/**
 * Pushes one bush and springs it back. `at` is in world coordinates.
 * @returns {{ contact: object, speed: number } | null} the fastest thing moving through the bush
 */
export function swing(bend, delta, at, radius, height, active) {
  let ax = 0, az = 0, hit = null;
  for (const c of active) {
    const dx = at.x - c.position.x, dz = at.z - c.position.z, dist = Math.hypot(dx, dz), reach = radius + c.radius;
    if (dist >= reach || c.position.y > at.y + height || c.position.y + c.height < at.y) continue;
    const k = clamp((reach - dist) / (c.radius * 2), 0, 1) * c.strength, speed = Math.hypot(c.velocity.x, c.velocity.z);
    ax += c.velocity.x * k * SHOVE + (dx / reach) * k * 8;
    az += c.velocity.z * k * SHOVE + (dz / reach) * k * 8;
    bend.shake = Math.max(bend.shake, k * clamp(speed / 3, 0, 1));
    if (speed > 0.15 && (!hit || speed > hit.speed)) hit = { contact: c.contact, speed };
  }
  if (!ax && !az && !bend.shake && !bend.x && !bend.z && !bend.vx && !bend.vz) return null;
  for (let left = Math.min(delta, 0.1); left > 1e-6; left -= STEP) {
    const h = Math.min(left, STEP);
    bend.vx += (ax - bend.x * STIFFNESS - bend.vx * DAMPING) * h;
    bend.vz += (az - bend.z * STIFFNESS - bend.vz * DAMPING) * h;
    bend.x += bend.vx * h; bend.z += bend.vz * h;
  }
  const size = Math.hypot(bend.x, bend.z);
  if (size > LIMIT) { bend.x *= LIMIT / size; bend.z *= LIMIT / size; }
  bend.shake *= Math.exp(-2.4 * delta);
  if (!ax && !az && size < 1e-3 && bend.shake < 1e-2 && Math.hypot(bend.vx, bend.vz) < 1e-2) Object.assign(bend, createBend());
  return hit;
}
