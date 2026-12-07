const raw = import.meta.env;

export const env = {
  apiUrl: (raw.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, ''),
  useMock: String(raw.VITE_USE_MOCK).toLowerCase() === 'true',
  tileUrl: raw.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  theme: raw.VITE_THEME === 'mono' ? 'mono' : 'color',
};
