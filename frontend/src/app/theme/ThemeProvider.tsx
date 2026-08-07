/**
 * ThemeProvider — owns the runtime theme, mirrors it onto <html data-theme>, and
 * persists explicit choices. The pre-paint inline script (THEME_INIT_SCRIPT, injected in
 * root.tsx's document head) has already set the correct theme before React mounts, so this
 * provider adopts that value on the first render rather than re-deciding it — no flash on
 * hard reload (Stage 1 exit).
 *
 * When the user has made no explicit choice, the provider tracks the OS preference live.
 * Once they toggle, their choice is persisted and pins regardless of the OS.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  applyTheme,
  isTheme,
  persistTheme,
  resolveInitialTheme,
  THEME_STORAGE_KEY,
  type Theme,
} from './theme-core.ts';

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Read the theme already painted on <html>, falling back to a fresh resolution. */
function currentTheme(): Theme {
  const attr = document.documentElement.dataset.theme;
  return isTheme(attr) ? attr : resolveInitialTheme();
}

/** Whether the user has an explicit stored choice (vs. following the OS). */
function hasExplicitChoice(): boolean {
  try {
    return isTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }): React.JSX.Element {
  // Start from the SSR default so the hydration render is byte-identical to the server's
  // (the server has no `document` to read a real choice from). The pre-paint script has
  // already painted the correct theme onto `<html>`, so colours never flash; this JS value
  // simply catches up to it in the mount effect below.
  const [theme, setThemeState] = useState<Theme>('light');

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    applyTheme(next);
    persistTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  // After hydration, adopt whatever the pre-paint script decided, then follow the OS
  // preference only while the user has made no explicit choice.
  useEffect(() => {
    setThemeState(currentTheme());
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent): void => {
      if (hasExplicitChoice()) return;
      const next: Theme = event.matches ? 'dark' : 'light';
      setThemeState(next);
      applyTheme(next);
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

/** Read the theme and its controls. Throws if used outside ThemeProvider. */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider');
  return ctx;
}
