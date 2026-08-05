/**
 * MotionProvider — wraps the app in `<MotionConfig reducedMotion="user">` so every
 * Motion-driven transform also collapses under `prefers-reduced-motion` (docs/MOTION.md §2:
 * the CSS guard alone does not stop JS animation). Components additionally branch on
 * `useReducedMotion()` where a variant defines a transform that must be skipped entirely.
 */
import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';

export function MotionProvider({ children }: { children: ReactNode }): React.JSX.Element {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
