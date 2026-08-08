/**
 * Pricing unit tests — the single money-summary function used by both the cart and checkout
 * (Article VII). Covers the shipping rules per delivery method and the boundary at the
 * free-shipping threshold. Tax is env-driven (0 in the test environment), so totals here are
 * subtotal + shipping; the tax path is exercised through the env parse in `env.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { DELIVERY_OPTIONS, FREE_SHIPPING_THRESHOLD_MINOR } from '@cartflow/config';
import { deliveryOptionById, defaultDeliveryOption, summarize } from '../src/lib/pricing.js';

const standard = deliveryOptionById('standard');
const express = deliveryOptionById('express');

describe('summarize', () => {
  it('defaults to the standard method', () => {
    expect(defaultDeliveryOption.id).toBe('standard');
  });

  it('charges flat standard shipping below the free-shipping threshold', () => {
    const summary = summarize(3_000, standard);
    expect(summary.shippingMinor).toBe(800);
    expect(summary.totalMinor).toBe(3_800);
  });

  it('gives free standard shipping at the threshold', () => {
    const summary = summarize(FREE_SHIPPING_THRESHOLD_MINOR, standard);
    expect(summary.shippingMinor).toBe(0);
    expect(summary.totalMinor).toBe(FREE_SHIPPING_THRESHOLD_MINOR);
  });

  it('always charges express, even over the threshold', () => {
    const summary = summarize(20_000, express);
    expect(summary.shippingMinor).toBe(1_500);
    expect(summary.totalMinor).toBe(21_500);
  });

  it('charges nothing to ship an empty subtotal', () => {
    expect(summarize(0, standard).shippingMinor).toBe(0);
    expect(summarize(0, express).shippingMinor).toBe(0);
  });

  it('carries the currency and threshold through', () => {
    const summary = summarize(5_000);
    expect(summary.currency).toBe('USD');
    expect(summary.freeShippingThresholdMinor).toBe(FREE_SHIPPING_THRESHOLD_MINOR);
  });

  it('resolves a known delivery method and rejects an unknown one', () => {
    expect(deliveryOptionById('express')?.id).toBe('express');
    expect(deliveryOptionById('nope')).toBeUndefined();
    expect(DELIVERY_OPTIONS.length).toBeGreaterThanOrEqual(2);
  });
});
