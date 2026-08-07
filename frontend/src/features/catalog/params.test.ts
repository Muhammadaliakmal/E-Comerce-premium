import { describe, expect, it } from 'vitest';
import { hasActiveFilters, parseCatalogQuery, setSingle, toggleFacet } from './params.ts';

describe('parseCatalogQuery', () => {
  it('applies schema defaults for an empty query', () => {
    const query = parseCatalogQuery(new URLSearchParams());
    expect(query.sort).toBe('newest');
    expect(query.limit).toBe(24);
    expect(query.finish).toEqual([]);
    expect(query.available).toBeUndefined();
  });

  it('reads search, single facets, multi facets, and sort', () => {
    const params = new URLSearchParams(
      'q=oak&category=desk&finish=oak&finish=walnut&available=true&sort=price_asc',
    );
    const query = parseCatalogQuery(params);
    expect(query.q).toBe('oak');
    expect(query.category).toBe('desk');
    expect(query.finish).toEqual(['oak', 'walnut']);
    expect(query.available).toBe(true);
    expect(query.sort).toBe('price_asc');
  });

  it('falls back to defaults on an invalid sort', () => {
    const query = parseCatalogQuery(new URLSearchParams('sort=bogus'));
    expect(query.sort).toBe('newest');
  });
});

describe('toggleFacet', () => {
  it('adds a value, then removes it on repeat', () => {
    let params = toggleFacet(new URLSearchParams(), 'finish', 'oak');
    expect(params.getAll('finish')).toEqual(['oak']);
    params = toggleFacet(params, 'finish', 'oak');
    expect(params.getAll('finish')).toEqual([]);
  });
});

describe('setSingle', () => {
  it('sets a value, then clears it when set to the same value', () => {
    let params = setSingle(new URLSearchParams(), 'category', 'desk');
    expect(params.get('category')).toBe('desk');
    params = setSingle(params, 'category', 'desk');
    expect(params.get('category')).toBeNull();
  });
});

describe('hasActiveFilters', () => {
  it('is false when empty and true when any facet or search is set', () => {
    expect(hasActiveFilters(new URLSearchParams())).toBe(false);
    expect(hasActiveFilters(new URLSearchParams('sort=price_asc'))).toBe(false);
    expect(hasActiveFilters(new URLSearchParams('category=desk'))).toBe(true);
    expect(hasActiveFilters(new URLSearchParams('q=oak'))).toBe(true);
  });
});
