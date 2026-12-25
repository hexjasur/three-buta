import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { RNG } from './rng.js';

function paint(w, h, draw) {
  if (typeof document === 'undefined') return null; // Node (SSR, test): teksturasiz
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Barg tomirlari. Oqish-kulrang: haqiqiy rangni har barg o'zi beradi */
const leafTexture = () => paint(256, 512, (g, w, h) => {
  const r = new RNG(99);
  g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(${r.next() < 0.5 ? '255,255,255' : '90,90,70'},.07)`;
    g.beginPath(); g.arc(r.range(0, w), r.range(0, h), r.range(2, 11), 0, 7); g.fill();
  }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const y = h * (0.86 - i * 0.082);
    for (const [lw, c, o] of [[9, 'rgba(60,70,40,.22)', 5], [3.5, 'rgba(255,255,225,.75)', 0]]) {
      g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(w / 2, y + o);
      g.quadraticCurveTo(w / 2 + s * w * 0.27, y - 22 + o, w / 2 + s * w * 0.5, y - 78 + o); g.stroke();
    }
  }
  g.strokeStyle = '#fffff0'; g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
});

const barkTexture = () => {
  const t = paint(128, 256, (g, w, h) => {
    const r = new RNG(3);
    g.fillStyle = '#b5b5b5'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r.range(0, w), y = r.range(-40, h), v = r.next() < 0.55 ? 40 : 245;
      g.strokeStyle = `rgba(${v},${v},${v},${r.range(0.08, 0.4)})`; g.lineWidth = r.range(0.6, 3.2);
      g.beginPath(); g.moveTo(x, y);
      g.bezierCurveTo(x + r.range(-5, 5), y + 20, x + r.range(-6, 6), y + 40, x + r.range(-5, 5), y + r.range(40, 90)); g.stroke();
    }
  });
  if (t) t.wrapS = t.wrapT = RepeatWrapping;
  return t;
};

const make = { leaf: leafTexture, bark: barkTexture }, shared = new Map();

/** Hamma butaga bitta tekstura. Oxirgi buta `release` qilganda xotira bo'shaydi. */
export function shareTexture(name) {
  if (!shared.has(name)) shared.set(name, { texture: make[name](), users: 0 });
  const entry = shared.get(name);
  let held = true;
  entry.users++;
  return {
    texture: entry.texture,
    release() {
      if (!held) return;
      held = false;
      if (--entry.users === 0) { entry.texture?.dispose(); shared.delete(name); }
    },
  };
}
