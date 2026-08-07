/**
 * Catalog query definitions — one typed source for the query keys and fetchers so loaders and
 * components can never drift (Article VI: loaders prefetch into the Query cache, components
 * `useSuspense*Query` the same options). The list key includes the normalised query object, so
 * every distinct filter/sort/search combination caches independently and shareable URLs map
 * one-to-one to cache entries. Pagination is cursor-based via `nextCursor` (Article VII).
 */
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import type { CatalogQuery } from '@cartflow/contracts';
import { fetchCatalog, fetchProduct } from './api.ts';

export function catalogListQuery(query: Partial<CatalogQuery>) {
  return infiniteQueryOptions({
    queryKey: ['catalog', 'list', query] as const,
    queryFn: ({ pageParam }) => fetchCatalog({ ...query, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function productQuery(slug: string) {
  return queryOptions({
    queryKey: ['catalog', 'product', slug] as const,
    queryFn: () => fetchProduct(slug),
  });
}
