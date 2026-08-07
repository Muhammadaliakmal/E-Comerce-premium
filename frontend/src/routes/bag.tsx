/**
 * Bag (full-screen view). The same empty state as the bag surface — one headline, one CTA,
 * no illustration (Article VI). Line items, the summary panel, and optimistic quantity
 * changes arrive in Stage 9 with the server cart.
 */
import type { MetaFunction } from 'react-router';
import { Link } from 'react-router';
import { PlaceholderPage } from '../shell/PlaceholderPage.tsx';
import { EmptyState } from '../ui/index.ts';

export const handle = { title: 'Bag', breadcrumb: 'Your bag' };
export const meta: MetaFunction = () => [{ title: 'Bag — CartFlow' }];

export default function Bag(): React.JSX.Element {
  return (
    <PlaceholderPage kicker="Bag" title="Your bag">
      <EmptyState
        headline="Your bag is empty"
        action={
          <Link to="/" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            Browse the catalog
          </Link>
        }
      >
        Nothing here yet. Add something well made and it will show up in the bag.
      </EmptyState>
    </PlaceholderPage>
  );
}
