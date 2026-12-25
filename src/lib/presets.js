export const BushPreset = { Green: 'green', Dark: 'dark', Autumn: 'autumn', Bloom: 'bloom', Berry: 'berry' };

/** Faqat ko'rinish: seed, o'lcham va shamolga tegmaydi */
export const presets = {
  green: {
    bark: '#6d5741',
    leaves: { size: 1, inner: '#2c5218', outer: '#4f8426', young: '#8fb43c' },
    flowers: { count: 0 }, berries: { count: 0 }, litter: { count: 60 },
  },
  dark: {
    bark: '#3b2b28',
    leaves: { size: 0.95, inner: '#1d0f18', outer: '#38182a', young: '#6b2436' },
    flowers: { count: 0 }, berries: { count: 0 }, litter: { count: 60 },
  },
  autumn: {
    bark: '#5c4a3b',
    leaves: { size: 1.02, inner: '#8a2c10', outer: '#c8551a', young: '#e5a52c' },
    flowers: { count: 0 }, berries: { count: 0 }, litter: { count: 420 },
  },
  bloom: {
    bark: '#6d5741',
    leaves: { size: 0.92, inner: '#2a5220', outer: '#47792c', young: '#83ab45' },
    flowers: { count: 420, size: 1, color: '#e58bb4' }, berries: { count: 0 }, litter: { count: 60 },
  },
  berry: {
    bark: '#66503f',
    leaves: { size: 0.95, inner: '#1f4a2a', outer: '#3a7a3c', young: '#7fae4a' },
    flowers: { count: 0 }, berries: { count: 420, size: 1, color: '#c4101c' }, litter: { count: 40 },
  },
};
