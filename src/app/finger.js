import { MathUtils, Object3D, Plane, Raycaster, Vector2, Vector3 } from 'three';

const IDLE = 0.7, TAP = 0.3, SLIP = 0.02;

/**
 * The cursor or a finger touches the bush, but only while it moves itself.
 * Turning the view switches the touch off: the camera would drag the touch point through the bush and shake it.
 */
export class Finger {
  #contact = { position: new Vector3(), radius: 0.24, height: 0.25, strength: 0 };
  #ray = new Raycaster();
  #plane = new Plane();
  #look = new Vector3();
  #mouse = new Vector2();
  #from = new Vector2();
  #left = 0;       // seconds of touch left
  #held = false;
  #poke = false;   // a tap on a phone: the finger comes from the camera's side

  constructor(camera, target) { this.camera = camera; this.target = target; }

  /** x, y: position on the screen, from -1 to 1 */
  move(x, y, touch) {
    this.#mouse.set(x, y);
    if (!this.#held && !touch) { this.#left = IDLE; this.#poke = false; }
    else if (this.#mouse.distanceTo(this.#from) > SLIP) this.#left = 0; // not a tap but a turn of the view
  }

  down(x, y, touch) {
    this.#held = true;
    this.#mouse.set(x, y); this.#from.set(x, y);
    this.#left = touch ? TAP : 0;
    this.#poke = touch;
  }

  up() { this.#held = false; }
  leave() { this.#held = false; this.#left = 0; }

  /** @returns {object[]} the `contacts` list for the bush or the field */
  update(delta, ground) {
    const c = this.#contact, on = this.#left > 0;
    this.#left -= delta;
    // Fades in and out so that the bush does not jerk
    c.strength = MathUtils.clamp(c.strength + (on ? delta / 0.15 : -delta / 0.45), 0, 1);
    if (!c.strength) return [];
    if (!on) return [c]; // fades where it was released
    this.#ray.setFromCamera(this.#mouse, this.camera);
    // one bush: a plane facing the camera; a field: the ground
    if (ground) this.#plane.set(Object3D.DEFAULT_UP, -0.3);
    else this.#plane.setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(this.#look).negate(), this.target);
    if (!this.#ray.ray.intersectPlane(this.#plane, c.position)) { c.strength = 0; return []; }
    if (this.#poke) c.position.addScaledVector(this.#ray.ray.direction, (c.strength - 1) * 0.5);
    c.position.y -= 0.12;
    return [c];
  }
}
