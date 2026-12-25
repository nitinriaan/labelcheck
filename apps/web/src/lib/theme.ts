export type ThemeMode = 'light' | 'dark';
export type ThemePreference = 'system' | ThemeMode;

export const THEME_STORAGE_KEY = 'labelcheck:theme:v1';

const THEME_META_COLOR: Record<ThemeMode, string> = {
  light: '#F7F7F5',
  dark: '#0A0D0C',
};

function getSystemTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function getThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // Ignore storage access errors cleanly.
  }
  return 'system';
}

export function resolveTheme(preference: ThemePreference): ThemeMode {
  return preference === 'system' ? getSystemTheme() : preference;
}

export function getInitialTheme(): ThemeMode {
  return resolveTheme(getThemePreference());
}

export function applyTheme(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', THEME_META_COLOR[mode]);
  }
}

export function initTheme(): ThemeMode {
  const resolved = resolveTheme(getThemePreference());
  applyTheme(resolved);
  return resolved;
}

export function saveTheme(preference: ThemePreference): ThemeMode {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Ignore storage quota errors cleanly.
    }
  }
  const resolved = resolveTheme(preference);
  applyTheme(resolved);
  return resolved;
}

export function subscribeToSystemTheme(onChange: (resolved: ThemeMode) => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = () => {
    if (getThemePreference() === 'system') {
      const next = mql.matches ? 'dark' : 'light';
      applyTheme(next);
      onChange(next);
    }
  };
  mql.addEventListener('change', handler);
  return () => mql.removeEventListener('change', handler);
}
