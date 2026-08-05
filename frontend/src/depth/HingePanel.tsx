/**
 * HingePanel — enters on an X-axis hinge, `rotateX(8deg) → 0` with `transform-origin:
 * bottom`, reading as a physical panel dropping into place (Article IV). Used by sheets,
 * side panes, and dialogs. Under reduced motion the app-level MotionConfig collapses the
 * rotation to an opacity fade.
 */
import { motion, type MotionStyle } from 'motion/react';
import type { ReactNode } from 'react';
import { duration, ease } from '../motion/tokens.ts';

export function HingePanel({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}): React.JSX.Element {
  return (
    <div style={{ perspective: 1200 }}>
      <motion.div
        className={className}
        initial={{ rotateX: 8, opacity: 0 }}
        animate={{ rotateX: 0, opacity: 1 }}
        transition={{ duration: duration.layout, ease }}
        // Cast to MotionStyle: React.CSSProperties types the SVG `x`/`y` keys that Motion
        // reinterprets as transform shorthands, so the two disagree only on their optionality.
        style={
          { ...style, transformOrigin: 'bottom', transformStyle: 'preserve-3d' } as MotionStyle
        }
      >
        {children}
      </motion.div>
    </div>
  );
}
