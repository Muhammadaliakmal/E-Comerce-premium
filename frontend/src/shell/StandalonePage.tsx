/**
 * StandalonePage — the full-bleed frame for views that live outside the app shell (auth, 404):
 * no rail, no top bar, just the wordmark and the page content. Copy stays flush left
 * (Article III.4) even though the block is centred in the viewport. Entry runs the same 30ms
 * reading-order cascade every page gets (Article V).
 */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Stagger } from '../motion/Stagger.tsx';

export function StandalonePage({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children?: ReactNode;
}): React.JSX.Element {
  return (
    <div className="cf-standalone">
      <Link to="/" className="cf-standalone-brand">
        CartFlow
      </Link>
      <Stagger as="section" className="cf-standalone-body">
        <p className="cf-kicker">{kicker}</p>
        <h1 className="cf-page-title">{title}</h1>
        {children}
      </Stagger>
    </div>
  );
}
