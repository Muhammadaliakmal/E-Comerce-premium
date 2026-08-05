/**
 * TurntableCanvas — the R3F renderer, isolated in its own module so it is the only thing
 * pulled into the lazy 3D chunk (Article IV: the canvas is React.lazy, ≤150 KB gzipped).
 * Orthographic camera (no vanishing-point drama), a matte untextured material, one key
 * light + one fill, grayscale by way of a neutral material and white lights.
 * `frameloop="demand"` — it renders only when the rotation changes, never on a clock.
 *
 * Rotation and all interaction live in TurntableViewer (the main bundle); this component
 * just draws the object at the Y-rotation it is given.
 */
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { Mesh } from 'three';

function Model({ rotationY, color }: { rotationY: number; color: string }): React.JSX.Element {
  const ref = useRef<Mesh>(null);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (!ref.current) return;
    ref.current.rotation.y = rotationY;
    invalidate(); // demand a frame for the new angle
  }, [rotationY, invalidate]);

  return (
    <mesh ref={ref} rotation={[0.16, rotationY, 0]}>
      {/* A tapered vessel — a stand-in for a real product GLB, matte and untextured. */}
      <cylinderGeometry args={[0.95, 1.25, 1.8, 64]} />
      <meshStandardMaterial color={color} roughness={0.85} metalness={0} flatShading={false} />
    </mesh>
  );
}

export default function TurntableCanvas({
  rotationY,
  color,
}: {
  rotationY: number;
  color: string;
}): React.JSX.Element {
  return (
    <Canvas
      orthographic
      camera={{ zoom: 90, position: [0, 0, 10], near: 0.1, far: 100 }}
      dpr={[1, 2]}
      frameloop="demand"
      gl={{ alpha: true, antialias: true }}
      style={{ width: '100%', height: '100%' }}
    >
      <hemisphereLight intensity={0.55} />
      <directionalLight position={[3, 5, 4]} intensity={1.4} />
      <Model rotationY={rotationY} color={color} />
    </Canvas>
  );
}
