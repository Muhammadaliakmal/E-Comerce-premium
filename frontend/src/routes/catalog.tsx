/**
 * Catalog (index route). Stage 5 ships the shell placement and proves the URL-state contract:
 * search (top bar / overlay) and department links write `?q=` / `?dept=`, and this view reads
 * them back through the one typed helper. The hero, stat row, filter rail, and product grid
 * arrive in Stage 8, built API-first.
 */
import type { MetaFunction } from 'react-router';
import { PlaceholderPage } from '../shell/PlaceholderPage.tsx';
import { useTypedSearchParams } from '../shell/use-typed-search-params.ts';
import { Button } from '../ui/index.ts';

/** Stable defaults (module scope) so the helper's identity checks stay stable. */
const CATALOG_DEFAULTS = { q: '', dept: '', sort: 'featured' };

export const handle = { title: 'Shop', breadcrumb: 'Catalog' };
export const meta: MetaFunction = () => [{ title: 'Shop — CartFlow' }];

export default function Catalog(): React.JSX.Element {
  const [params, setParams] = useTypedSearchParams(CATALOG_DEFAULTS);
  const active = [params.q ? `“${params.q}”` : '', params.dept].filter(Boolean);

  return (
    <PlaceholderPage
      kicker="Catalog"
      title="Well-made everyday objects"
      lead="A tight catalogue of things worth keeping. The grid, facets, and search results are wired to the API in Stage 8 — the shell, routing, and shareable URL state are live now."
    >
      {active.length > 0 ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            flexWrap: 'wrap',
            paddingTop: 'var(--space-2)',
            borderTop: '1px solid var(--cf-hair)',
          }}
        >
          <span style={{ color: 'var(--cf-muted)', fontSize: 'var(--font-size-small)' }}>
            Showing {active.join(' · ')}
          </span>
          <Button variant="ghost" onClick={() => setParams({ q: '', dept: '' })}>
            Clear
          </Button>
        </div>
      ) : null}
    </PlaceholderPage>
  );
}
