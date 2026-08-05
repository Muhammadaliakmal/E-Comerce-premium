/**
 * Motion tokens are load-bearing law: every duration is under the 600ms hard ceiling
 * (docs/MOTION.md §1) and the curves are the three sanctioned cubic-beziers. These guard
 * against a future edit slipping a longer or off-curve animation into the system.
 */
import { describe, expect, it } from 'vitest';
import { duration, ease, easeExit, easeSpring, readCssMs, stagger } from './tokens.ts';
import { card, cardShadow, item, sheet, view } from './variants.ts';

describe('motion tokens', () => {
  it('keeps every duration under the 600ms ceiling', () => {
    for (const seconds of Object.values(duration)) {
      expect(seconds).toBeGreaterThan(0);
      expect(seconds * 1000).toBeLessThanOrEqual(600);
    }
  });

  it('uses the three sanctioned cubic-bezier curves', () => {
    expect(ease).toEqual([0.25, 0.8, 0.25, 1]);
    expect(easeExit).toEqual([0.4, 0, 1, 1]);
    expect(easeSpring).toEqual([0.34, 1.36, 0.64, 1]);
  });

  it('cascades children at 30ms', () => {
    expect(stagger).toBe(0.03);
  });

  it('readCssMs parses ms and s units', () => {
    document.documentElement.style.setProperty('--test-ms', '260ms');
    document.documentElement.style.setProperty('--test-s', '0.42s');
    expect(readCssMs('--test-ms')).toBe(260);
    expect(readCssMs('--test-s')).toBe(420);
  });
});

describe('variants animate transform/opacity only (Article IV)', () => {
  // Serialising each variant and asserting it never animates a banned property is the
  // machine-checkable form of "only transform and opacity animate".
  const banned = ['boxShadow', 'width', 'height', 'top', 'left', 'filter', 'margin'];
  const all = { view, item, card, cardShadow, sheet };

  it('never animates a banned property', () => {
    const serialised = JSON.stringify(all);
    for (const prop of banned) {
      expect(serialised).not.toContain(prop);
    }
  });
});
