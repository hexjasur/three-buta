export const BushPreset = { Green: 'green', Dark: 'dark', Autumn: 'autumn', Bloom: 'bloom', Berry: 'berry', Lilac: 'lilac', Hydrangea: 'hydrangea', Rose: 'rose', Forsythia: 'forsythia' };

/** Looks only: they do not touch the seed, size or wind */
export const presets = {
  green: {
    bark: '#6d5741',
    leaves: { size: 1, width: 1, inner: '#2c5218', outer: '#4f8426', young: '#8fb43c' },
    flowers: { count: 0 }, berries: { count: 0 }, litter: { count: 60 },
  },
  dark: {
    bark: '#3b2b28',
    leaves: { size: 0.95, width: 1, inner: '#1d0f18', outer: '#38182a', young: '#6b2436' },
    flowers: { count: 0 }, berries: { count: 0 }, litter: { count: 60 },
  },
  autumn: {
    bark: '#5c4a3b',
    leaves: { size: 1.02, width: 1, inner: '#8a2c10', outer: '#c8551a', young: '#e5a52c' },
    flowers: { count: 0 }, berries: { count: 0 }, litter: { count: 420 },
  },
  bloom: {
    bark: '#6d5741',
    leaves: { size: 0.92, width: 1, inner: '#2a5220', outer: '#47792c', young: '#83ab45' },
    flowers: { count: 420, size: 1, form: 'simple', color: '#e58bb4', accent: null }, berries: { count: 0 }, litter: { count: 60 },
  },
  berry: {
    bark: '#66503f',
    leaves: { size: 0.95, width: 1, inner: '#1f4a2a', outer: '#3a7a3c', young: '#7fae4a' },
    flowers: { count: 0 }, berries: { count: 420, size: 1, color: '#c4101c' }, litter: { count: 40 },
  },
  lilac: {
    bark: '#6b5a4a',
    leaves: { size: 1.12, width: 1.3, inner: '#27502a', outer: '#4c8038', young: '#86b04c' },
    flowers: { count: 4400, size: 1, form: 'cone', color: '#b48be0', accent: '#8a4fb8' }, berries: { count: 0 }, litter: { count: 40 },
  },
  hydrangea: {
    bark: '#7a6248',
    leaves: { size: 1.3, width: 1.25, inner: '#1f4a24', outer: '#3f7a34', young: '#7eac48' },
    flowers: { count: 2600, size: 1, form: 'ball', color: '#6f9bea', accent: '#d58be0' }, berries: { count: 0 }, litter: { count: 40 },
  },
  rose: {
    bark: '#5a5236',
    leaves: { size: 0.9, width: 1.15, inner: '#1c4220', outer: '#35692e', young: '#7d6a3a' },
    flowers: { count: 130, size: 1, form: 'rose', color: '#c4142f', accent: '#ea4b6a' }, berries: { count: 0 }, litter: { count: 40 },
  },
  forsythia: {
    bark: '#8a6b45',
    leaves: { size: 0.5, width: 0.7, inner: '#6f8a2a', outer: '#9db33a', young: '#c9d24e' },
    flowers: { count: 2800, size: 1, form: 'spray', color: '#f5b800', accent: '#ffd23c' }, berries: { count: 0 }, litter: { count: 60 },
  },
};
