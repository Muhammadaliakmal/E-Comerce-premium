/**
 * ProductSkeleton — the loading surface for the detail view, doubling as the route's
 * HydrateFallback (Article VI). A square gallery placeholder beside the buy-panel bars, so the
 * layout is reserved before the client loader warms the cache and there is no shift on load.
 */
import { Skeleton } from '../../ui/index.ts';

export function ProductSkeleton(): React.JSX.Element {
  return (
    <div className="cf-product" aria-busy="true">
      <Skeleton className="cf-skel-square" />
      <div className="cf-buy">
        <Skeleton width="10ch" height="var(--font-size-label)" />
        <Skeleton width="70%" height="var(--font-size-h1)" />
        <Skeleton width="30%" height="var(--font-size-price)" />
        <Skeleton width="100%" height="6em" />
        <Skeleton width="40%" height="3em" />
        <Skeleton width="100%" height="3em" />
      </div>
    </div>
  );
}
