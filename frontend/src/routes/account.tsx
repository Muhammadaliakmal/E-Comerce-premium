/**
 * Account. Reflects the in-memory session: signed out, it invites sign-in; signed in, it
 * greets the user and offers sign-out (best-effort server logout, then the local session is
 * cleared). Order history, the status timeline, address book, and the session manager arrive
 * in Stage 11, each authorised per-resource in the service layer.
 */
import type { MetaFunction } from 'react-router';
import { Link } from 'react-router';
import { logout } from '../features/auth/api.ts';
import { useAuthStore } from '../features/auth/store.ts';
import { PlaceholderPage } from '../shell/PlaceholderPage.tsx';
import { Button, EmptyState } from '../ui/index.ts';

export const handle = { title: 'Account', breadcrumb: 'Account' };
export const meta: MetaFunction = () => [{ title: 'Account — CartFlow' }];

export default function Account(): React.JSX.Element {
  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);

  function onSignOut(): void {
    void logout().then(clearSession);
  }

  if (!user) {
    return (
      <PlaceholderPage kicker="Account" title="Your account">
        <EmptyState
          headline="You're signed out"
          action={
            <Link to="/login" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
              Sign in
            </Link>
          }
        >
          Sign in to see orders, addresses, and sessions. Order history and the session manager
          arrive in Stage 11.
        </EmptyState>
      </PlaceholderPage>
    );
  }

  return (
    <PlaceholderPage kicker="Account" title={`Hello, ${user.name}`}>
      <p className="cf-lead">
        Signed in as {user.email}. Orders, addresses, and the session manager arrive in Stage 11.
      </p>
      <Button variant="secondary" onClick={onSignOut} style={{ alignSelf: 'flex-start' }}>
        Sign out
      </Button>
    </PlaceholderPage>
  );
}
