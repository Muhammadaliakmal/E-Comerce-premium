/**
 * Catalog URL state — the query string is the single source of truth for search, facets, and
 * sort (Article VI: every list view is URL-driven and shareable). `parseCatalogQuery` reads the
 * URL through the shared `catalogQuerySchema`, so the client normalises exactly as the API
 * validates. The toggle helpers return a NEW `URLSearchParams` for `setSearchParams`, dropping
 * the cursor (pagination is internal to the infinite query, never in the URL).
 */
import { catalogQuerySchema, type CatalogQuery } from '@cartflow/contracts';

export function parseCatalogQuery(searchParams: URLSearchParams): CatalogQuery {
  const raw = {
    q: searchParams.get('q') ?? undefined,
    category: searchParams.get('category') ?? undefined,
    finish: searchParams.getAll('finish'),
    priceBand: searchParams.getAll('priceBand'),
    available: searchParams.get('available') ?? undefined,
    sort: searchParams.get('sort') ?? undefined,
    limit: searchParams.get('limit') ?? undefined,
  };
  const parsed = catalogQuerySchema.safeParse(raw);
  return parsed.success ? parsed.data : catalogQuerySchema.parse({});
}

/** Toggle one value of a multi-value facet (finish, priceBand). */
export function toggleFacet(
  searchParams: URLSearchParams,
  key: string,
  value: string,
): URLSearchParams {
  const next = new URLSearchParams(searchParams);
  const values = new Set(next.getAll(key));
  next.delete(key);
  if (values.has(value)) values.delete(value);
  else values.add(value);
  for (const entry of values) next.append(key, entry);
  return next;
}

/** Set (or clear, when the value repeats or is empty) a single-value param. */
export function setSingle(
  searchParams: URLSearchParams,
  key: string,
  value: string,
): URLSearchParams {
  const next = new URLSearchParams(searchParams);
  if (!value || next.get(key) === value) next.delete(key);
  else next.set(key, value);
  return next;
}

/** Whether any facet, search, or non-default sort is active — drives the "Clear" affordance. */
export function hasActiveFilters(searchParams: URLSearchParams): boolean {
  for (const key of ['q', 'category', 'finish', 'priceBand', 'available']) {
    if (searchParams.has(key)) return true;
  }
  return false;
}
