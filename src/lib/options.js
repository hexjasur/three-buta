import { detailOf } from './detail.js';
import { FORMS } from './flowers.js';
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
    width: 1,      // barg eni: 0.5 = ingichka, 1.4 = keng
    inner: '#2c5218', // toj ichidagi barglar
    outer: '#4f8426', // tashqi barglar
    young: '#8fb43c', // novda uchidagi yosh barglar
  },
  // form: simple = besh gulbarg, rose = atirgul, ball = shar to'pgul, cone = konus to'pgul, spray = novda bo'ylab. accent = ikkinchi rang
  flowers: { count: 0, size: 1, form: 'simple', color: '#e58bb4', accent: null },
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

const range = (min) => (v) => (Number.isFinite(v) && v >= min ? '' : min === -Infinity ? 'a finite number' : `a finite number, ${min} or more`);
const above = (v) => (Number.isFinite(v) && v > 0 ? '' : 'a finite number above 0');
const limit = (v) => (typeof v === 'number' && v >= 0 ? '' : 'a number, 0 or more'); // Infinity = chegarasiz
const color = (v) => (typeof v === 'string' || typeof v === 'number' || v?.isColor ? '' : 'a color');
const any = range(-Infinity), positive = range(0);

/** Har sozlamaning qoidasi: to'g'ri bo'lsa bo'sh satr, aks holda nima kutilgani */
const rules = {
  seed: any, stems: range(1), height: above, width: positive, wind: any, bark: color,
  leaves: { density: positive, size: positive, width: above, inner: color, outer: color, young: color },
  flowers: { count: limit, size: positive, form: (v) => (FORMS.includes(v) ? '' : `one of ${FORMS.join(', ')}`), color, accent: (v) => (v === null ? '' : color(v) && 'a color or null') },
  berries: { count: limit, size: positive, color },
  litter: { count: positive, radius: positive, ground: (v) => (v === null || typeof v === 'function' ? '' : 'a function or null') },
};

const show = (v) => (typeof v === 'string' ? `"${v}"` : Array.isArray(v) ? 'an array' : typeof v === 'object' && v ? 'an object' : typeof v === 'function' ? 'a function' : String(v));

/** Noto'g'ri qiymat jimgina g'alati buta bermasin: qaysi sozlama va nima kutilgani aytiladi */
export function validate(options, table = rules, path = '') {
  if (table === rules) detailOf(options.detail);
  for (const [k, rule] of Object.entries(table)) {
    if (typeof rule === 'object') { validate(options[k], rule, `${path}${k}.`); continue; }
    const expected = rule(options[k]);
    if (expected) throw new Error(`three-buta: "${path}${k}" must be ${expected}, got ${show(options[k])}`);
  }
  return options;
}

const copy = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, plain(v) ? copy(v) : v]));

/** Hammasi to'g'ri bo'lsagina yozadi: xatodan keyin `target` avvalgidek qoladi */
export function change(target, source) {
  validate(merge(copy(target), source));
  return merge(target, source);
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
  return validate(o);
}
