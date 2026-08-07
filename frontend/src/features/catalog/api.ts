/**
 * Catalog API client — the storefront reads (Article VII: public catalog). Shapes come from
 * `@cartflow/contracts`, so the grid and product page are typed by the same schemas the API
 * validates against. Filters/sort/search are serialised to the querystring the API expects;
 * multi-value facets repeat their key.
 */
import {
  catalogListResponseSchema,
  productDetailSchema,
  type CatalogListResponse,
  type CatalogQuery,
  type ProductDetail,
} from '@cartflow/contracts';
import { getJson } from '../../lib/api.ts';

/** Serialise the typed catalog query into the API's querystring. Empty parts are omitted. */
export function catalogSearch(query: Partial<CatalogQuery>): string {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.category) params.set('category', query.category);
  for (const finish of query.finish ?? []) params.append('finish', finish);
  for (const band of query.priceBand ?? []) params.append('priceBand', band);
  if (query.available !== undefined) params.set('available', String(query.available));
  if (query.sort) params.set('sort', query.sort);
  if (query.cursor) params.set('cursor', query.cursor);
  if (query.limit) params.set('limit', String(query.limit));
  const search = params.toString();
  return search ? `?${search}` : '';
}

export function fetchCatalog(query: Partial<CatalogQuery>): Promise<CatalogListResponse> {
  return getJson(`/api/catalog/products${catalogSearch(query)}`, catalogListResponseSchema);
}

export function fetchProduct(slug: string): Promise<ProductDetail> {
  return getJson(`/api/catalog/products/${encodeURIComponent(slug)}`, productDetailSchema);
}
