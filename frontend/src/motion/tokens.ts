/**
 * Motion tokens — the single place the curve and duration numbers live in TypeScript.
 * They mirror the CSS tokens in `_ds/styles.css` (docs/MOTION.md §1); the variants import
 * from here so no number is re-declared per component. `readCssMs` reads a duration token
 * from the live computed style for the rare imperative animation that must stay in lockstep
 * with CSS.
 */
export const ease = [0.25, 0.8, 0.25, 1] as const; // --ease-standard, everything
export const easeExit = [0.4, 0, 1, 1] as const; // --ease-exit, dismissals only
export const easeSpring = [0.34, 1.36, 0.64, 1] as const; // --ease-spring, badges/toggles

/** Durations in SECONDS (Motion's unit), mirroring --t-micro/ui/layout/page. */
export const duration = {
  micro: 0.15,
  ui: 0.26,
  layout: 0.42,
  page: 0.56,
} as const;

/** Reading-order cascade step, in seconds (--stagger 30ms). */
export const stagger = 0.03;

/** Read a CSS duration token (e.g. '--t-ui') from <html> and return it in milliseconds. */
export function readCssMs(token: string): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  if (raw.endsWith('ms')) return parseFloat(raw);
  if (raw.endsWith('s')) return parseFloat(raw) * 1000;
  return parseFloat(raw) || 0;
}
