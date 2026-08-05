/**
 * CubeTrack — a solid whose faces are the steps of a process (checkout step bar, tab
 * switches). Advancing rotates the track on X to the next face under `preserve-3d`, so
 * steps read as faces of one object, not crossfades (Article IV). Only two faces are
 * mounted at a time (current + next/prev) to keep it light.
 *
 * Keyboard/aria state is owned by the caller (the step buttons); this component is the
 * visual track only and never traps focus.
 */
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { duration, ease } from '../motion/tokens.ts';

export function CubeTrack({
  index,
  faces,
  height = 56,
}: {
  index: number;
  faces: ReactNode[];
  height?: number;
}): React.JSX.Element {
  const depth = height / 2;
  return (
    <div style={{ perspective: 1200, height }}>
      <motion.div
        animate={{ rotateX: -90 * index }}
        transition={{ duration: duration.layout, ease }}
        style={{ position: 'relative', height, transformStyle: 'preserve-3d' }}
      >
        {faces.map((face, i) => (
          <div
            key={i}
            aria-hidden={i !== index}
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              backfaceVisibility: 'hidden',
              transform: `rotateX(${90 * i}deg) translateZ(${depth}px)`,
            }}
          >
            {face}
          </div>
        ))}
      </motion.div>
    </div>
  );
}
