/**
 * TurntableCanvas — the R3F renderer, isolated in its own lazy chunk (Article IV: the
 * canvas is React.lazy, ≤150 KB gzipped).
 *
 * It deliberately does NOT use R3F's `<Canvas>`. `<Canvas>` runs `extend(THREE)`, which hands
 * the *entire* three namespace to a function — that pins every geometry, material, light, and
 * loader three ships into the bundle and pushes this chunk well past the 150 KB gzip cap. We
 * instead drive R3F's lower-level `createRoot` and `extend` only the handful of elements this
 * scene actually renders, so Rollup tree-shakes three down to its WebGL core plus those classes.
 *
 * Orthographic camera (no vanishing-point drama), a matte untextured material, one key light +
 * one fill, grayscale by way of a neutral material and white light. `frameloop="demand"` — it
 * renders only when the rotation changes, never on a clock.
 *
 * Rotation and all interaction live in TurntableViewer (the main bundle); this component just
 * draws the object at the Y-rotation it is given.
 */
import {
  createRoot,
  extend,
  unmountComponentAtNode,
  useThree,
  type ReconcilerRoot,
} from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
} from 'three';
import type { Mesh as ThreeMesh } from 'three';

// Register only the elements this scene uses. Passing named classes (never the whole THREE
// namespace) is what lets the bundler drop everything else three ships.
extend({ Mesh, CylinderGeometry, MeshStandardMaterial, HemisphereLight, DirectionalLight, Group });

function Model({ rotationY, color }: { rotationY: number; color: string }): React.JSX.Element {
  const ref = useRef<ThreeMesh>(null);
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

function Scene({ rotationY, color }: { rotationY: number; color: string }): React.JSX.Element {
  return (
    <>
      <hemisphereLight intensity={0.55} />
      <directionalLight position={[3, 5, 4]} intensity={1.4} />
      <Model rotationY={rotationY} color={color} />
    </>
  );
}

export default function TurntableCanvas({
  rotationY,
  color,
}: {
  rotationY: number;
  color: string;
}): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<ReconcilerRoot<HTMLCanvasElement> | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  // Measure the container and follow its resizes — this is the sizing job `<Canvas>` delegates
  // to react-use-measure; a ResizeObserver keeps us from adding another dependency.
  useEffect(() => {
    const container = canvasRef.current?.parentElement;
    if (!container) return;
    const update = (): void => {
      const { clientWidth: width, clientHeight: height } = container;
      if (width > 0 && height > 0) {
        setSize((prev) =>
          prev && prev.width === width && prev.height === height ? prev : { width, height },
        );
      }
    };
    const observer = new ResizeObserver(update);
    observer.observe(container);
    update();
    return () => observer.disconnect();
  }, []);

  // Configure (creates/resizes the WebGL renderer) then render the scene. Keyed on size and the
  // scene props so a new angle or a resize reconciles the existing root rather than remounting.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size) return;
    if (!rootRef.current) rootRef.current = createRoot(canvas);
    const root = rootRef.current;
    let cancelled = false;
    void root
      .configure({
        orthographic: true,
        camera: { zoom: 90, position: [0, 0, 10], near: 0.1, far: 100 },
        dpr: [1, 2],
        frameloop: 'demand',
        gl: { alpha: true, antialias: true },
        size: { width: size.width, height: size.height, top: 0, left: 0 },
      })
      .then(() => {
        if (!cancelled) root.render(<Scene rotationY={rotationY} color={color} />);
      });
    return () => {
      cancelled = true;
    };
  }, [size, rotationY, color]);

  // Tear the root down on unmount so the WebGL context and its resources are released.
  useEffect(() => {
    const canvas = canvasRef.current;
    return () => {
      if (canvas) unmountComponentAtNode(canvas);
      rootRef.current = null;
    };
  }, []);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </div>
  );
}
