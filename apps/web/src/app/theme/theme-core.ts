/**
 * Theme resolution — pure, framework-free helpers shared by the blocking inline script
 * (which runs before React) and the ThemeProvider (which runs after). Keeping the logic
 * here, tested in isolation, guarantees the pre-paint script and the runtime agree, so a
 * hard reload never flashes the wrong theme (Article III.7).
 */
export type Theme = 'light' | 'dark';

/** localStorage key the choice persists under (per the design system). */
export const THEME_STORAGE_KEY = 'cartflow-theme';

/** Narrow an unknown string to a valid Theme. */
export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

/**
 * The theme to paint on first load: an explicit stored choice wins; otherwise follow the
 * OS `prefers-color-scheme`, defaulting to light. Never throws — storage access is
 * guarded so private-mode or disabled storage still resolves.
 */
export function resolveInitialTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isTheme(stored)) return stored;
  } catch {
    // Storage unavailable (private mode, blocked) — fall through to the OS preference.
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Reflect a theme onto <html> so every `[data-theme]` token resolves. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

/** Persist an explicit choice; swallow storage failures rather than break the toggle. */
export function persistTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Non-fatal: the theme still applies for this session.
  }
}
