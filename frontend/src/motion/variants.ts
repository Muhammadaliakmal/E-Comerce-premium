/**
 * Shared Motion variants (docs/MOTION.md §3). Entry is always rise + fade with a 30ms
 * reading-order cascade; dismissals use the exit curve; badges use the spring.
 *
 * Deviation from the spec, required by Article IV (inviolable): the `card` hover in the
 * brief animates `boxShadow`, but only transform and opacity may animate. So `card`
 * lifts via transform only, and the elevation is a separate `cardShadow` layer whose
 * OPACITY crossfades — same visual, compositor-only.
 */
import type { Variants } from 'motion/react';
import { duration, ease, easeExit, stagger } from './tokens.ts';

/** Route/view container: fades in and staggers its children into reading order. */
export const view: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: stagger, delayChildren: 0.04 } },
  exit: { opacity: 0, transition: { duration: 0.18, ease: easeExit } },
};

/**
 * A single staggered child: rise + fade. Used for route/section entry via AnimatePresence
 * (Stage 5); the <Stagger> component times each child inline for mount-robustness.
 */
export const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: duration.layout, ease } },
};

/** Card lift — transform only (Article IV). Hover lifts, press scales; never both. */
export const card: Variants = {
  rest: { y: 0 },
  hover: { y: -4, transition: { type: 'spring', stiffness: 320, damping: 24 } },
  tap: { scale: 0.97, transition: { duration: duration.micro, ease } },
};

/** The shadow that reveals under a lifting card — opacity only (Article IV). */
export const cardShadow: Variants = {
  rest: { opacity: 0 },
  hover: { opacity: 1, transition: { duration: duration.ui, ease } },
};

/** Bottom sheet / hinge panel: y + rotateX in, slides out on the exit curve. */
export const sheet: Variants = {
  hidden: { y: '102%', rotateX: 8 },
  show: { y: 0, rotateX: 0, transition: { duration: duration.layout, ease } },
  exit: { y: '102%', transition: { duration: 0.3, ease: easeExit } },
};

/** Badge pop — the one place the spring curve is used (Article V). */
export const badgePop: Variants = {
  rest: { scale: 1 },
  pop: { scale: [1, 1.18, 1], transition: { duration: 0.32, ease } },
};
