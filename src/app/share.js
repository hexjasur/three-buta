import { presets } from 'three-buta';

/** Demo sozlamalari. Slayder qiymatlari: wide foizda, wind 35 = kutubxonadagi 1 */
export const DEFAULTS = { kind: 'green', seed: 7, dens: 22, wide: 100, wind: 35, sun: 42, field: false };
const NUMBERS = { seed: [0, 1e9], dens: [4, 34], wide: [50, 150], wind: [0, 100], sun: [10, 75] };

/** Havoladagi sozlamalar. Noto'g'ri yoki begona qiymatlar tashlab ketiladi */
export function readLink(search) {
  const q = new URLSearchParams(search), out = {}, kind = q.get('kind');
  if (Object.hasOwn(presets, kind ?? '')) out.kind = kind;
  for (const [k, [min, max]] of Object.entries(NUMBERS)) {
    const text = q.get(k);
    if (text && /^\d+$/.test(text)) out[k] = Math.min(max, Math.max(min, Number(text)));
  }
  if (q.get('field') === '1') out.field = true;
  return out;
}

/** To'liq havola: standart qiymatlar qurilmaga qarab farq qiladi, shuning uchun hammasi yoziladi */
export function linkFor(state, page) {
  const url = new URL(page);
  url.search = url.hash = '';
  url.searchParams.set('kind', state.kind);
  for (const k of Object.keys(NUMBERS)) url.searchParams.set(k, state[k]);
  if (state.field) url.searchParams.set('field', '1');
  return url.href;
}

/** Kodni rang uchun bo'laklarga ajratadi: [tur, matn]. Bo'laklar qo'shilsa, aynan o'sha kod chiqadi */
export function highlight(code) {
  const kinds = [['c', /\/\/.*/], ['s', /'[^']*'/], ['k', /\b(?:import|from|const|new|return)\b/], ['n', /\b\d+(?:\.\d+)?\b/]];
  const all = new RegExp(kinds.map(([, r]) => `(${r.source})`).join('|'), 'g'), out = [];
  let end = 0;
  for (const m of code.matchAll(all)) {
    if (m.index > end) out.push(['', code.slice(end, m.index)]);
    out.push([kinds[m.slice(1).findIndex((x) => x !== undefined)][0], m[0]]);
    end = m.index + m[0].length;
  }
  out.push(['', code.slice(end)]);
  return out;
}

const round = (v) => Math.round(v * 100) / 100;

/** Ekrandagi butani beradigan kod */
export function codeFor({ kind, seed, dens, wide, wind, field }) {
  const power = round(wind / DEFAULTS.wind);
  if (field) {
    return `import { BushField } from 'three-buta';

const field = new BushField({
  kinds: [
${Object.keys(presets).map((preset, i) => `    { preset: '${preset}', seed: ${3 + i} },`).join('\n')}
  ],
  items: Array.from({ length: 110 }, (_, i) => {
    const r = 26 * Math.sqrt((i + 0.5) / 110), a = i * 2.39996;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, scale: 1 + ((i * 7) % 11) * 0.076, rotation: i * 1.7, kind: i % ${Object.keys(presets).length} };
  }),${power === 1 ? '' : `\n  wind: ${power},`}
});
scene.add(field);

// in your render loop, delta in seconds
field.update(delta, camera);
`;
  }
  const options = [`preset: '${kind}'`, `seed: ${seed}`];
  if (wide !== DEFAULTS.wide) options.push(`width: ${round(wide / 100)}`);
  if (power !== 1) options.push(`wind: ${power}`);
  if (dens !== DEFAULTS.dens) options.push(`leaves: { density: ${dens} }`);
  return `import { Bush } from 'three-buta';

const bush = new Bush({
${options.map((o) => `  ${o},`).join('\n')}
});
scene.add(bush);
bush.grow();

// in your render loop, delta in seconds
bush.update(delta);
`;
}
