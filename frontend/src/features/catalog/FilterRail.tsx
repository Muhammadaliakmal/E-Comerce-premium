/**
 * FilterRail — the chip filter row driven by the API's facets. Each chip carries its live
 * count and toggles a URL param through the shared helpers, so filtering is shareable and
 * back/forward works (Article VI). Category is single-select; finish and price band are
 * multi-select; availability is a single in-stock toggle. Every chip announces its state via
 * `aria-pressed` (the Chip primitive).
 */
import type { CatalogFacets } from '@cartflow/contracts';
import { Chip } from '../../ui/index.ts';
import { setSingle, toggleFacet } from './params.ts';

export function FilterRail({
  facets,
  params,
  onChange,
}: {
  facets: CatalogFacets;
  params: URLSearchParams;
  onChange: (next: URLSearchParams) => void;
}): React.JSX.Element {
  const activeCategory = params.get('category');
  const activeFinishes = new Set(params.getAll('finish'));
  const activeBands = new Set(params.getAll('priceBand'));
  const inStock = params.get('available') === 'true';

  return (
    <div className="cf-filters" role="group" aria-label="Filter products">
      {facets.categories.length > 0 ? (
        <div className="cf-filter-group">
          <span className="cf-filter-label">Category</span>
          <div className="cf-chips">
            {facets.categories.map((bucket) => (
              <Chip
                key={bucket.value}
                pressed={activeCategory === bucket.value}
                onClick={() => onChange(setSingle(params, 'category', bucket.value))}
              >
                {bucket.label} <span className="cf-chip-count">{bucket.count}</span>
              </Chip>
            ))}
          </div>
        </div>
      ) : null}

      {facets.finishes.length > 0 ? (
        <div className="cf-filter-group">
          <span className="cf-filter-label">Finish</span>
          <div className="cf-chips">
            {facets.finishes.map((bucket) => (
              <Chip
                key={bucket.value}
                pressed={activeFinishes.has(bucket.value)}
                onClick={() => onChange(toggleFacet(params, 'finish', bucket.value))}
              >
                {bucket.label} <span className="cf-chip-count">{bucket.count}</span>
              </Chip>
            ))}
          </div>
        </div>
      ) : null}

      {facets.priceBands.length > 0 ? (
        <div className="cf-filter-group">
          <span className="cf-filter-label">Price</span>
          <div className="cf-chips">
            {facets.priceBands.map((bucket) => (
              <Chip
                key={bucket.value}
                pressed={activeBands.has(bucket.value)}
                onClick={() => onChange(toggleFacet(params, 'priceBand', bucket.value))}
              >
                {bucket.label} <span className="cf-chip-count">{bucket.count}</span>
              </Chip>
            ))}
          </div>
        </div>
      ) : null}

      <div className="cf-filter-group">
        <span className="cf-filter-label">Availability</span>
        <div className="cf-chips">
          <Chip pressed={inStock} onClick={() => onChange(setSingle(params, 'available', 'true'))}>
            In stock
          </Chip>
        </div>
      </div>
    </div>
  );
}
