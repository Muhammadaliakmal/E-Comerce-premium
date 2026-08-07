/**
 * CatalogSkeleton — the loading surface for the grid (Article VI: every async surface has a
 * skeleton). It doubles as the route's HydrateFallback, so it is the SSR/first-paint shell
 * before the client loader warms the cache. Marked `aria-busy`; the shimmer bars are decorative
 * and hidden from assistive tech by the Skeleton primitive.
 */
import { Skeleton } from '../../ui/index.ts';

export function CatalogSkeleton(): React.JSX.Element {
  return (
    <section className="cf-catalog" aria-busy="true">
      <div className="cf-catalog-hero">
        <Skeleton width="8ch" height="var(--font-size-label)" />
        <Skeleton width="60%" height="var(--font-size-display)" />
        <Skeleton width="42ch" height="var(--font-size-body)" />
      </div>
      <div className="cf-rule" />
      <div className="cf-grid">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="cf-card">
            <Skeleton className="cf-skel-tile" />
            <Skeleton width="45%" height="0.9em" />
            <Skeleton width="70%" height="1.1em" />
            <Skeleton width="30%" height="1.1em" />
          </div>
        ))}
      </div>
    </section>
  );
}
