/**
 * Auth (/login). Stage 5 stands the route up outside the shell with its own centred
 * choreography; the real login / register / reset forms — argon2id, refresh rotation, honest
 * inline validation — are built in Stage 7. Placing it now proves the standalone layout and
 * keeps the route reachable and keyboard-navigable without scaffolding the form ahead
 * (Article XIV.2).
 */
import { Link } from 'react-router';
import { StandalonePage } from '../shell/StandalonePage.tsx';

export const handle = { title: 'Sign in', breadcrumb: 'Sign in' };
export const meta = () => [{ title: 'Sign in — CartFlow' }];

export default function Auth(): React.JSX.Element {
  return (
    <StandalonePage kicker="Account" title="Sign in">
      <p className="cf-lead">
        Sign in and registration go live in Stage 7 — argon2id passwords, rotating refresh tokens,
        and inline validation. The route and its layout are in place today.
      </p>
      <div className="cf-standalone-actions">
        <Link to="/" className="btn btn-primary">
          Back to catalog
        </Link>
      </div>
    </StandalonePage>
  );
}
