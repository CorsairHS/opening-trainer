// Light / dark theme: follows the system until the player picks one.
import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const KEY = 'ot-theme';
const META: Record<Theme, string> = { light: '#f6f3ec', dark: '#101614' };
const listeners = new Set<() => void>();
let theme: Theme = initial();
apply();

function initial(): Theme {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    /* ignore */
  }
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function apply() {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[theme]);
}

export function toggleTheme() {
  theme = theme === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* ignore */
  }
  apply();
  listeners.forEach((l) => l());
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => theme,
  );
}
