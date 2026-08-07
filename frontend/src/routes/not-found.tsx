/**
 * 404 — the splat route. A standalone, full-bleed page (outside the shell) with its own entry
 * choreography, because every page animates, including this one (Article V). A headline states
 * what happened and one CTA leads back (Article XIV.9). The 404 status is set on the loader so
 * SSR and crawlers see a real not-found, not a 200.
 */
import { Link } from 'react-router';
import { StandalonePage } from '../shell/StandalonePage.tsx';

export function loader(): Response {
  return new Response(null, { status: 404 });
}

export const meta = () => [{ title: 'Page not found — CartFlow' }];

export default function NotFound(): React.JSX.Element {
  return (
    <StandalonePage kicker="404" title="Page not found">
      <p className="cf-lead">That page does not exist or has moved. Head back to the catalog.</p>
      <div className="cf-standalone-actions">
        <Link to="/" className="btn btn-primary">
          Back to catalog
        </Link>
      </div>
    </StandalonePage>
  );
}
