/**
 * DepthLayer — scroll-linked `translateZ` parallax under one shared perspective (Article
 * IV). Grid rules sit back (z −60), tiles at 0, type forward (z +40); as the page scrolls
 * they separate because they have real depth, not because depth is decorative. Motion is
 * scroll-linked, never time-linked. Wrap sibling layers in a single <DepthScene>.
 */
import { useRef, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useTransform, type MotionStyle } from 'motion/react';

/** The perspective container all its DepthLayer children share. */
export function DepthScene({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}): React.JSX.Element {
  return (
    <div className={className} style={{ ...style, perspective: 1200 }}>
      {children}
    </div>
  );
}

export function DepthLayer({
  z,
  children,
  className,
  style,
}: {
  /** Resting translateZ in px; scroll nudges it for parallax. */
  z: number;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  // Nudge depth by a fraction of the resting z across the element's scroll span.
  const translateZ = useTransform(scrollYProgress, [0, 1], [z - 20, z + 20]);

  if (reduced) {
    return (
      <div ref={ref} className={className} style={style}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      ref={ref}
      className={className}
      // Cast to MotionStyle: React.CSSProperties types the SVG `x`/`y` keys that Motion
      // reinterprets as transform shorthands, so the two disagree only on their optionality.
      style={{ ...style, transformStyle: 'preserve-3d', translateZ } as MotionStyle}
    >
      {children}
    </motion.div>
  );
}
