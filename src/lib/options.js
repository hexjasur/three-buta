import { detailOf } from './detail.js';
import { presets } from './presets.js';

export const defaultOptions = {
  seed: 7,
  detail: 'high',   // high, medium, low, tiny: shakli bir xil, uchburchagi kamroq
  stems: 14,        // yerdan chiqadigan poyalar soni
  height: 1,        // balandlik ko'paytmasi (1 = taxminan 2 birlik)
  width: 1,         // poyalar qanchalik yonga yoyiladi
  wind: 1,          // shamol kuchi, 0 = tinch
  bark: '#6d5741',
  leaves: {
    density: 22,    // har novdadagi o'rtacha barg soni
    size: 1,
    inner: '#2c5218', // toj ichidagi barglar
    outer: '#4f8426', // tashqi barglar
    young: '#8fb43c', // novda uchidagi yosh barglar
  },
  flowers: { count: 0, size: 1, color: '#e58bb4' },
  berries: { count: 0, size: 1, color: '#c4101c' },
  litter: { count: 60, radius: 1.7, ground: null }, // yerga to'kilgan barglar. ground: (x, z) => y, buta koordinatasida
};

const plain = (v) => v !== null && typeof v === 'object' && v.constructor === Object;

/** Berilgan qiymatlarni chuqur qo'shadi. Noma'lum kalit darhol xato beradi. */
export function merge(target, source = {}, path = '') {
  for (const [k, v] of Object.entries(source)) {
    if (v === undefined) continue;
    if (!Object.hasOwn(target, k)) throw new Error(`three-buta: unknown option "${path}${k}"`);
    if (plain(target[k])) {
      if (!plain(v)) throw new Error(`three-buta: "${path}${k}" must be an object`);
      merge(target[k], v, `${path}${k}.`);
    } else target[k] = v;
  }
  return target;
}

export function applyPreset(target, name) {
  if (!Object.hasOwn(presets, name)) throw new Error(`three-buta: unknown preset "${name}". Available: ${Object.keys(presets).join(', ')}`);
  return merge(target, presets[name]);
}

/** Standart sozlamalar + preset + foydalanuvchi sozlamalari */
export function resolveOptions({ preset, ...options } = {}) {
  const o = structuredClone(defaultOptions);
  if (preset) applyPreset(o, preset);
  merge(o, options);
  detailOf(o.detail);
  return o;
}
