/**
 * TiltPlane — a flat card that tips toward the pointer under a shared perspective, capped
 * at 6° per axis, springing back to rest on leave (Article IV). Radius stays 0, no sheen
 * layer. Disabled on coarse pointers (touch) and under reduced motion, where it renders as
 * a plain static container so the content is unaffected.
 */
import { useRef, type ReactNode } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionStyle,
} from 'motion/react';

const MAX_TILT = 6; // degrees, the Article IV cap
const PERSPECTIVE = 1200; // px, the shared perspective

export function TiltPlane({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  // Pointer position, normalised to [-0.5, 0.5], smoothed by a spring.
  const px = useSpring(useMotionValue(0), { stiffness: 320, damping: 24 });
  const py = useSpring(useMotionValue(0), { stiffness: 320, damping: 24 });
  const rotateY = useTransform(px, [-0.5, 0.5], [-MAX_TILT, MAX_TILT]);
  const rotateX = useTransform(py, [-0.5, 0.5], [MAX_TILT, -MAX_TILT]);

  const fine = typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;
  const enabled = fine && !reduced;

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    if (!enabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    px.set((event.clientX - rect.left) / rect.width - 0.5);
    py.set((event.clientY - rect.top) / rect.height - 0.5);
  }

  function reset(): void {
    px.set(0);
    py.set(0);
  }

  if (!enabled) {
    return (
      <div ref={ref} className={className} style={style}>
        {children}
      </div>
    );
  }

  return (
    <div style={{ perspective: PERSPECTIVE }}>
      <motion.div
        ref={ref}
        className={className}
        onPointerMove={onPointerMove}
        onPointerLeave={reset}
        // Merge consumer CSS with the pointer-driven transforms. Cast to MotionStyle
        // because React.CSSProperties types the SVG `x`/`y` keys, which Motion reinterprets
        // as transform shorthands — the two disagree only on those keys' optionality.
        style={{ ...style, rotateX, rotateY, transformStyle: 'preserve-3d' } as MotionStyle}
      >
        {children}
      </motion.div>
    </div>
  );
}
