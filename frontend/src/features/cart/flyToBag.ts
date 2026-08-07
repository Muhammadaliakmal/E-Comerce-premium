/**
 * The add-to-bag flight arc (Article IV: "FLIP transform of the product tile along a 3D arc —
 * translateZ peaks mid-flight — into the bag icon, ending in the badge pop"). A clone of the
 * product image flies from the source tile to the bag anchor, lifting toward the viewer at the
 * midpoint, then shrinking into the icon. The badge pop is TopBar's, triggered by the count.
 *
 * Only transform and opacity animate (Article IV). `will-change` is set for the flight and the
 * clone is removed on finish, so nothing is left hinting. The whole thing is skipped under
 * `prefers-reduced-motion` — the add still happens; only the flourish is dropped (Article V).
 * Duration and curve come from the motion tokens, never hard-coded (Article III.2).
 */
import { duration, ease } from '../../motion/tokens.ts';

const BAG_ANCHOR_ID = 'cf-bag-anchor';

function bezier(curve: readonly number[]): string {
  return `cubic-bezier(${curve.join(', ')})`;
}

export function flyToBag(source: HTMLElement | null | undefined): void {
  if (!source || typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const target = document.getElementById(BAG_ANCHOR_ID);
  if (!target) return;

  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (from.width === 0 || to.width === 0) return;

  // Clone the source's image when it has one, else the element itself.
  const image = source.querySelector('img');
  const clone = (image ?? source).cloneNode(true) as HTMLElement;
  Object.assign(clone.style, {
    position: 'fixed',
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    margin: '0',
    pointerEvents: 'none',
    willChange: 'transform, opacity',
  });
  clone.style.setProperty('z-index', 'var(--z-toast)');
  clone.setAttribute('aria-hidden', 'true');
  document.body.appendChild(clone);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);

  const animation = clone.animate(
    [
      { transform: 'perspective(1200px) translate(0,0) translateZ(0) scale(1)', opacity: 1 },
      {
        transform: `perspective(1200px) translate(${dx * 0.5}px, ${dy * 0.5 - 64}px) translateZ(120px) scale(0.6)`,
        opacity: 0.9,
        offset: 0.5,
      },
      {
        transform: `perspective(1200px) translate(${dx}px, ${dy}px) translateZ(0) scale(0.12)`,
        opacity: 0.15,
      },
    ],
    { duration: duration.page * 1000, easing: bezier(ease), fill: 'forwards' },
  );

  const cleanup = (): void => clone.remove();
  animation.onfinish = cleanup;
  animation.oncancel = cleanup;
}
