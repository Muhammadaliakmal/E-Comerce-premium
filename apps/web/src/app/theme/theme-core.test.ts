/**
 * Theme resolution is the seam that guarantees the pre-paint inline script and the
 * runtime provider agree, so it is tested in isolation. jsdom provides localStorage and
 * document; matchMedia is stubbed per case since jsdom does not implement it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyTheme,
  isTheme,
  persistTheme,
  resolveInitialTheme,
  THEME_STORAGE_KEY,
} from './theme-core.ts';

/** Stub matchMedia to report a fixed OS dark-mode preference. */
function stubPrefersDark(prefersDark: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: prefersDark,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  vi.unstubAllGlobals();
});

describe('isTheme', () => {
  it('accepts only the two valid themes', () => {
    expect(isTheme('light')).toBe(true);
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('system')).toBe(false);
    expect(isTheme(null)).toBe(false);
  });
});

describe('resolveInitialTheme', () => {
  it('prefers an explicit stored choice over the OS preference', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    stubPrefersDark(true);
    expect(resolveInitialTheme()).toBe('light');
  });

  it('falls back to the OS preference when nothing is stored', () => {
    stubPrefersDark(true);
    expect(resolveInitialTheme()).toBe('dark');
  });

  it('defaults to light when nothing is stored and the OS prefers light', () => {
    stubPrefersDark(false);
    expect(resolveInitialTheme()).toBe('light');
  });

  it('ignores an invalid stored value and follows the OS', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'chartreuse');
    stubPrefersDark(false);
    expect(resolveInitialTheme()).toBe('light');
  });
});

describe('applyTheme / persistTheme', () => {
  it('reflects the theme onto <html data-theme>', () => {
    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('persists an explicit choice to storage under the design-system key', () => {
    persistTheme('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });
});
