import { MathUtils, Object3D, Plane, Raycaster, Vector2, Vector3 } from 'three';

const IDLE = 0.7, TAP = 0.3, SLIP = 0.02;

/**
 * Kursor yoki barmoq butaga tegadi, lekin faqat o'zi harakatlanganda.
 * Ekran burilayotganda tegish o'chadi: aks holda kamera tegish nuqtasini suradi va buta titraydi.
 */
export class Finger {
  #contact = { position: new Vector3(), radius: 0.24, height: 0.25, strength: 0 };
  #ray = new Raycaster();
  #plane = new Plane();
  #look = new Vector3();
  #mouse = new Vector2();
  #from = new Vector2();
  #left = 0;       // yana necha soniya tegib turadi
  #held = false;
  #poke = false;   // telefonda bosish: barmoq kamera tomondan keladi

  constructor(camera, target) { this.camera = camera; this.target = target; }

  /** x, y: ekrandagi joy, -1 dan 1 gacha */
  move(x, y, touch) {
    this.#mouse.set(x, y);
    if (!this.#held && !touch) { this.#left = IDLE; this.#poke = false; }
    else if (this.#mouse.distanceTo(this.#from) > SLIP) this.#left = 0; // bu bosish emas, burish
  }

  down(x, y, touch) {
    this.#held = true;
    this.#mouse.set(x, y); this.#from.set(x, y);
    this.#left = touch ? TAP : 0;
    this.#poke = touch;
  }

  up() { this.#held = false; }
  leave() { this.#held = false; this.#left = 0; }

  /** @returns {object[]} buta yoki maydonning `contacts` ro'yxati */
  update(delta, ground) {
    const c = this.#contact, on = this.#left > 0;
    this.#left -= delta;
    // Ravon paydo bo'ladi va ravon yo'qoladi: buta silkinmaydi
    c.strength = MathUtils.clamp(c.strength + (on ? delta / 0.15 : -delta / 0.45), 0, 1);
    if (!c.strength) return [];
    if (!on) return [c]; // qo'yib yuborilgan joyida so'nadi
    this.#ray.setFromCamera(this.#mouse, this.camera);
    // bitta buta: kameraga qaragan tekislik, maydon: yer
    if (ground) this.#plane.set(Object3D.DEFAULT_UP, -0.3);
    else this.#plane.setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(this.#look).negate(), this.target);
    if (!this.#ray.ray.intersectPlane(this.#plane, c.position)) { c.strength = 0; return []; }
    if (this.#poke) c.position.addScaledVector(this.#ray.ray.direction, (c.strength - 1) * 0.5);
    c.position.y -= 0.12;
    return [c];
  }
}
