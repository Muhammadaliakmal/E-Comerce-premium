/**
 * Capable3D — renders its 3D `children` only when the device and user settings permit,
 * otherwise the `fallback` (always the static .grayscale image). The decision runs in an
 * effect so it never blocks first paint and re-evaluates when the reduced-motion setting
 * changes. Detection defaults to NOT capable during SSR / first render, so the baseline
 * (fallback) is what ships until the client confirms capability.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import { detectCapable3D } from './capability.ts';

export function useCapable3D(): boolean {
  const reduced = useReducedMotion() ?? false;
  const [capable, setCapable] = useState(false);
  useEffect(() => {
    setCapable(detectCapable3D(reduced));
  }, [reduced]);
  return capable;
}

export function Capable3D({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}): React.JSX.Element {
  const capable = useCapable3D();
  return <>{capable ? children : fallback}</>;
}
