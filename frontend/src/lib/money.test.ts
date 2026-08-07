import { describe, expect, it } from 'vitest';
import { formatMoney } from './money.ts';

describe('formatMoney', () => {
  it('formats integer minor units as currency', () => {
    expect(formatMoney(4999, 'USD')).toBe('$49.99');
    expect(formatMoney(0, 'USD')).toBe('$0.00');
    expect(formatMoney(100000, 'USD')).toBe('$1,000.00');
  });
});
