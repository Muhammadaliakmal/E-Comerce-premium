/**
 * The 3D gate is the acceptance boundary for the whole depth layer, so its decision is
 * pinned by tests: it opens only when every condition holds, and any single failing
 * condition (reduced motion, no WebGL, weak CPU, data-saver) falls back to the static
 * image (docs/MOTION.md §6).
 */
import { describe, expect, it } from 'vitest';
import { isCapable3D } from './capability.ts';

const capable = {
  reducedMotion: false,
  webgl: true,
  hardwareConcurrency: 8,
  saveData: false,
};

describe('isCapable3D', () => {
  it('is true only when every condition is met', () => {
    expect(isCapable3D(capable)).toBe(true);
  });

  it('is false under reduced motion', () => {
    expect(isCapable3D({ ...capable, reducedMotion: true })).toBe(false);
  });

  it('is false without WebGL', () => {
    expect(isCapable3D({ ...capable, webgl: false })).toBe(false);
  });

  it('is false on fewer than 4 cores', () => {
    expect(isCapable3D({ ...capable, hardwareConcurrency: 2 })).toBe(false);
  });

  it('is false when data-saver is on', () => {
    expect(isCapable3D({ ...capable, saveData: true })).toBe(false);
  });
});
