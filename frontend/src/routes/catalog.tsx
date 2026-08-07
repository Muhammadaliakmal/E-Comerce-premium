/**
 * Catalog (index route). Hero band → 2px rule → 4-cell stat row → chip filter rail → product
 * grid, all URL-driven and shareable (Article VI). The client loader warms the Query cache from
 * the existing catalog API; the component reads it back with a suspense infinite query, so there
 * is no fetch-on-mount waterfall and cursor pages append cleanly. Skeleton (HydrateFallback),
 * error, and empty states cover every async outcome; the grid enters on the 30ms stagger.
 * SSR streaming of real data is deferred to Stage 13 — today the server ships the skeleton.
 */
import { useSuspenseInfiniteQuery } from '@tanstack/react-query';
import { useSearchParams, type MetaFunction } from 'react-router';
import type { CatalogSort } from '@cartflow/contracts';
import { CatalogSkeleton } from '../features/catalog/CatalogSkeleton.tsx';
import { FilterRail } from '../features/catalog/FilterRail.tsx';
import { ProductCard } from '../features/catalog/ProductCard.tsx';
import { hasActiveFilters, parseCatalogQuery, setSingle } from '../features/catalog/params.ts';
import { catalogListQuery } from '../features/catalog/queries.ts';
import { getQueryClient } from '../lib/query.ts';
import { Stagger } from '../motion/Stagger.tsx';
import { Button, EmptyState, Segmented } from '../ui/index.ts';
import type { Route } from './+types/catalog';

export const handle = { title: 'Shop', breadcrumb: 'Catalog' };
export const meta: MetaFunction = () => [{ title: 'Shop — CartFlow' }];

const SORT_OPTIONS: { value: CatalogSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price ↑' },
  { value: 'price_desc', label: 'Price ↓' },
  { value: 'name_asc', label: 'A–Z' },
];

export async function clientLoader({ request }: Route.ClientLoaderArgs): Promise<null> {
  const query = parseCatalogQuery(new URL(request.url).searchParams);
  await getQueryClient().ensureInfiniteQueryData(catalogListQuery(query));
  return null;
}

export function HydrateFallback(): React.JSX.Element {
  return <CatalogSkeleton />;
}

export default function Catalog(): React.JSX.Element {
  const [params, setParams] = useSearchParams();
  const query = parseCatalogQuery(params);
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useSuspenseInfiniteQuery(
    catalogListQuery(query),
  );

  const items = data.pages.flatMap((page) => page.items);
  const facets = data.pages[0]?.facets ?? {
    categories: [],
    finishes: [],
    priceBands: [],
    availability: [],
  };
  const total = data.pages[0]?.total ?? 0;
  const inStock = facets.availability.find((bucket) => bucket.value === 'true')?.count ?? 0;

  return (
    <section className="cf-catalog">
      <div className="cf-catalog-hero">
        <p className="cf-kicker">Catalog</p>
        <h1 className="cf-page-title">Well-made everyday objects</h1>
        <p className="cf-catalog-lead">
          A tight catalogue of things worth keeping — filtered, sorted, and searchable, with every
          total computed on the server.
        </p>
      </div>

      <div className="cf-rule" />

      <div className="cf-stats">
        <div className="cf-stat">
          <span className="cf-stat-value">{total}</span>
          <span className="cf-stat-label">Products</span>
        </div>
        <div className="cf-stat">
          <span className="cf-stat-value">{inStock}</span>
          <span className="cf-stat-label">In stock</span>
        </div>
        <div className="cf-stat">
          <span className="cf-stat-value">{facets.categories.length}</span>
          <span className="cf-stat-label">Categories</span>
        </div>
        <div className="cf-stat">
          <span className="cf-stat-value">{facets.finishes.length}</span>
          <span className="cf-stat-label">Finishes</span>
        </div>
      </div>

      <div className="cf-catalog-toolbar">
        <FilterRail facets={facets} params={params} onChange={setParams} />
        <div className="cf-filter-group">
          <span className="cf-filter-label">Sort</span>
          <Segmented
            ariaLabel="Sort products"
            options={SORT_OPTIONS}
            value={query.sort}
            onChange={(value) =>
              setParams(setSingle(params, 'sort', value === 'newest' ? '' : value))
            }
          />
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          headline="No products match"
          action={
            hasActiveFilters(params) ? (
              <Button
                variant="primary"
                onClick={() => setParams(new URLSearchParams())}
                style={{ alignSelf: 'flex-start' }}
              >
                Clear filters
              </Button>
            ) : null
          }
        >
          Nothing here fits those filters. Clear them and try again.
        </EmptyState>
      ) : (
        <>
          <Stagger className="cf-grid">
            {items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </Stagger>
          {hasNextPage ? (
            <div className="cf-loadmore">
              <Button
                variant="secondary"
                loading={isFetchingNextPage}
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                Load more
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

export function ErrorBoundary(): React.JSX.Element {
  return (
    <section className="cf-catalog">
      <EmptyState
        headline="Couldn't load the catalog"
        action={
          <Button
            variant="primary"
            onClick={() => window.location.reload()}
            style={{ alignSelf: 'flex-start' }}
          >
            Try again
          </Button>
        }
      >
        Something went wrong reaching the store. Check your connection and try again.
      </EmptyState>
    </section>
  );
}
