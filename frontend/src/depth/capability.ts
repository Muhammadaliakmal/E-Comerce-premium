/**
 * The 3D capability gate (docs/MOTION.md §6). The turntable renders only when the device
 * can carry it AND motion is not reduced; otherwise the static grayscale image is shown.
 * This is the acceptance test for the whole 3D layer: with the gate forced off, every page
 * must still look and work. The canvas is an enhancement, never a dependency.
 */

/** Whether a WebGL context can actually be created (not just referenced). */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}

interface CapabilityInputs {
  reducedMotion: boolean;
  webgl: boolean;
  hardwareConcurrency: number;
  saveData: boolean;
}

/** Pure decision so the gate is unit-testable without a DOM. */
export function isCapable3D({
  reducedMotion,
  webgl,
  hardwareConcurrency,
  saveData,
}: CapabilityInputs): boolean {
  return !reducedMotion && webgl && hardwareConcurrency >= 4 && !saveData;
}

/** Read the live environment into the capability decision. */
export function detectCapable3D(reducedMotion: boolean): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return isCapable3D({
    reducedMotion,
    webgl: hasWebGL(),
    hardwareConcurrency: navigator.hardwareConcurrency ?? 2,
    saveData: Boolean(connection?.saveData),
  });
}
