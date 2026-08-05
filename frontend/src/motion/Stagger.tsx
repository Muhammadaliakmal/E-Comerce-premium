/**
 * Stagger — wraps a list of children in the reading-order cascade (30ms per docs/MOTION.md).
 * Each child animates itself with inline `initial`/`animate` objects and an explicit
 * per-index delay. This is the most robust trigger: it avoids parent `staggerChildren`
 * orchestration and function/label variants, both of which have proved fragile across the
 * dev/prod and StrictMode boundaries — inline object animations run reliably on mount.
 *
 * Reduced motion is honoured through the app-level MotionConfig, which collapses the
 * transforms while keeping opacity. `as` chooses the plain container element.
 */
import { Children, createElement, type CSSProperties, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { duration, ease, stagger } from './tokens.ts';

export function Stagger({
  children,
  as = 'div',
  className,
  style,
}: {
  children: ReactNode;
  as?: 'div' | 'section' | 'ul' | 'ol';
  className?: string;
  style?: CSSProperties;
}): React.JSX.Element {
  return createElement(
    as,
    { className, style },
    Children.map(children, (child, i) => (
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.layout, ease, delay: 0.04 + i * stagger }}
      >
        {child}
      </motion.div>
    )),
  );
}
