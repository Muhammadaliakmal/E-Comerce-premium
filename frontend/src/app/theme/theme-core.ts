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

/**
 * Reflect a theme onto <html> so every `[data-theme]` token resolves. The swap is
 * instant, not animated (Article III.7: "dark mode is a token swap") — a guard class
 * suppresses all transitions for the frame of the change so element colours don't
 * crossfade, then is removed so interaction transitions resume.
 */
export function applyTheme(theme: Theme): void {
  const el = document.documentElement;
  el.classList.add('cf-theme-switching');
  el.dataset.theme = theme;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => el.classList.remove('cf-theme-switching'));
  });
}

/**
 * The pre-paint blocking script as a string, injected into `<head>` during SSR so
 * `[data-theme]` is correct on `<html>` before first paint — zero flash on hard reload
 * (Article III.7). It runs before any module loads, so it is standalone, but it reads the
 * same storage key and mirrors `resolveInitialTheme`'s decision. `theme-core.test.ts`
 * asserts the key stays in sync. The nonce for the strict CSP (Article IX) is applied by
 * the caller in `root.tsx`.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('${THEME_STORAGE_KEY}');var t=(s==='light'||s==='dark')?s:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='light';}})();`;

/** Persist an explicit choice; swallow storage failures rather than break the toggle. */
export function persistTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Non-fatal: the theme still applies for this session.
  }
}
