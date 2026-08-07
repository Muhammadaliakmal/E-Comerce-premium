/**
 * Product detail. The client loader warms the Query cache for this slug; the component reads it
 * back with a suspense query, so gallery and buy panel render together with no waterfall. The
 * gallery is the signature turntable behind Capable3D; the buy panel computes the live line
 * total from server prices. Skeleton (HydrateFallback), a 404-aware error state, and the sold-out
 * path cover every outcome. SSR streaming of real data is deferred to Stage 13.
 */
import { useRef } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useRouteError, type MetaFunction } from 'react-router';
import { BuyPanel } from '../features/catalog/BuyPanel.tsx';
import { ProductGallery } from '../features/catalog/ProductGallery.tsx';
import { ProductSkeleton } from '../features/catalog/ProductSkeleton.tsx';
import { productQuery } from '../features/catalog/queries.ts';
import { ApiError } from '../lib/api.ts';
import { getQueryClient } from '../lib/query.ts';
import { EmptyState } from '../ui/index.ts';
import type { Route } from './+types/product';

export const handle = { title: 'Product', breadcrumb: 'Catalog / Product' };
export const meta: MetaFunction = () => [{ title: 'Product — CartFlow' }];

export async function clientLoader({ params }: Route.ClientLoaderArgs): Promise<null> {
  await getQueryClient().ensureQueryData(productQuery(params.slug));
  return null;
}

export function HydrateFallback(): React.JSX.Element {
  return <ProductSkeleton />;
}

export default function Product({ params }: Route.ComponentProps): React.JSX.Element {
  const { data: product } = useSuspenseQuery(productQuery(params.slug));
  const galleryRef = useRef<HTMLDivElement>(null);

  return (
    <div className="cf-product">
      <div ref={galleryRef}>
        <ProductGallery product={product} />
      </div>
      <BuyPanel product={product} galleryRef={galleryRef} />
    </div>
  );
}

export function ErrorBoundary(): React.JSX.Element {
  const error = useRouteError();
  const notFound = error instanceof ApiError && error.status === 404;

  return (
    <div className="cf-product-error">
      <EmptyState
        headline={notFound ? 'Product not found' : "Couldn't load this product"}
        action={
          <Link to="/" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            Back to catalog
          </Link>
        }
      >
        {notFound
          ? 'That product does not exist or has been removed.'
          : 'Something went wrong reaching the store. Try again from the catalog.'}
      </EmptyState>
    </div>
  );
}
