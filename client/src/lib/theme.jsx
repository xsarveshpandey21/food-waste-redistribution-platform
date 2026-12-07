import { useCallback, useEffect, useMemo, useState } from 'react';
import { env } from './env';
import { storage, STORAGE_KEYS } from './storage';
import { ThemeContext } from './themeContext';

function initialMode() {
  const saved = storage.get(STORAGE_KEYS.colorMode);
  if (saved === 'light' || saved === 'dark') return saved;
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

// Light/dark mode (persisted) plus the palette chosen by VITE_THEME ("color" or "mono").
export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(initialMode);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', mode === 'dark');
    if (env.theme === 'mono') root.dataset.theme = 'mono';
    else delete root.dataset.theme;
  }, [mode]);

  const toggleMode = useCallback(() => {
    setMode((m) => {
      const next = m === 'dark' ? 'light' : 'dark';
      storage.set(STORAGE_KEYS.colorMode, next);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ mode, toggleMode, theme: env.theme }), [mode, toggleMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
