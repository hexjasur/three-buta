import { detailOf } from './detail.js';
import { FORMS } from './flowers.js';
import { presets } from './presets.js';

export const defaultOptions = {
  seed: 7,
  detail: 'high',   // high, medium, low, tiny: same shape, fewer triangles
  stems: 14,        // stems rising from the ground
  height: 1,        // height multiplier (1 = about 2 units)
  width: 1,         // how far the stems lean outwards
  wind: 1,          // wind strength, 0 = still
  bark: '#6d5741',
  leaves: {
    density: 22,    // average leaves per twig
    size: 1,
    width: 1,      // leaf width: 0.5 = narrow, 1.4 = broad
    inner: '#2c5218', // leaves inside the crown
    outer: '#4f8426', // leaves on the outside
    young: '#8fb43c', // young leaves at the twig tips
  },
  // form: simple = five petals, rose = layered petals, ball and cone = clusters, spray = along the twigs. accent = second colour
  flowers: { count: 0, size: 1, form: 'simple', color: '#e58bb4', accent: null },
  berries: { count: 0, size: 1, color: '#c4101c' },
  litter: { count: 60, radius: 1.7, ground: null }, // fallen leaves. ground: (x, z) => y, in the bush's own coordinates
};

const plain = (v) => v !== null && typeof v === 'object' && v.constructor === Object;

/** Merges values deeply. An unknown key throws at once. */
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
const limit = (v) => (typeof v === 'number' && v >= 0 ? '' : 'a number, 0 or more'); // Infinity = no limit
const color = (v) => (typeof v === 'string' || typeof v === 'number' || v?.isColor ? '' : 'a color');
const any = range(-Infinity), positive = range(0);

/** A rule for each option: returns an empty string if the value is fine, otherwise what was expected */
const rules = {
  seed: any, stems: range(1), height: above, width: positive, wind: any, bark: color,
  leaves: { density: positive, size: positive, width: above, inner: color, outer: color, young: color },
  flowers: { count: limit, size: positive, form: (v) => (FORMS.includes(v) ? '' : `one of ${FORMS.join(', ')}`), color, accent: (v) => (v === null ? '' : color(v) && 'a color or null') },
  berries: { count: limit, size: positive, color },
  litter: { count: positive, radius: positive, ground: (v) => (v === null || typeof v === 'function' ? '' : 'a function or null') },
};

const show = (v) => (typeof v === 'string' ? `"${v}"` : Array.isArray(v) ? 'an array' : typeof v === 'object' && v ? 'an object' : typeof v === 'function' ? 'a function' : String(v));

/** A bad value must not quietly grow a strange bush: the error names the option and what it expects */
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

/** Writes only when everything is valid: after an error `target` is as it was */
export function change(target, source) {
  validate(merge(copy(target), source));
  return merge(target, source);
}

export function applyPreset(target, name) {
  if (!Object.hasOwn(presets, name)) throw new Error(`three-buta: unknown preset "${name}". Available: ${Object.keys(presets).join(', ')}`);
  return merge(target, presets[name]);
}

/** Defaults + preset + the user's options */
export function resolveOptions({ preset, ...options } = {}) {
  const o = structuredClone(defaultOptions);
  if (preset) applyPreset(o, preset);
  merge(o, options);
  return validate(o);
}
