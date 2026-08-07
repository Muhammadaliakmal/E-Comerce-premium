/**
 * Account. Stage 5 places it in the shell; order history, the status timeline, address book,
 * profile, password, and session management arrive in Stage 11 (each order authorised
 * per-resource in the service layer).
 */
import type { MetaFunction } from 'react-router';
import { Link } from 'react-router';
import { PlaceholderPage } from '../shell/PlaceholderPage.tsx';
import { EmptyState } from '../ui/index.ts';

export const handle = { title: 'Account', breadcrumb: 'Account' };
export const meta: MetaFunction = () => [{ title: 'Account — CartFlow' }];

export default function Account(): React.JSX.Element {
  return (
    <PlaceholderPage kicker="Account" title="Your account">
      <EmptyState
        headline="No orders yet"
        action={
          <Link to="/login" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            Sign in
          </Link>
        }
      >
        Sign in to see orders, addresses, and sessions. Accounts go live in Stage 7.
      </EmptyState>
    </PlaceholderPage>
  );
}
