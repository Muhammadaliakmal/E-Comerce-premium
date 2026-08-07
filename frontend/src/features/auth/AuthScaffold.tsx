/**
 * AuthScaffold — the shared frame for the login / register / reset routes. It reuses the
 * standalone page (wordmark + centred, flush-left content, entry cascade) and adds the two
 * things every auth view needs: a form-level error banner (announced via role="alert") and a
 * footer link to the sibling flow. Error + form + footer live in ONE animated block so a
 * failed submit toggling the banner never re-runs the form's entry animation.
 */
import type { ReactNode } from 'react';
import { StandalonePage } from '../../shell/StandalonePage.tsx';

export function AuthScaffold({
  kicker,
  title,
  error,
  children,
  footer,
}: {
  kicker: string;
  title: string;
  /** Form-level failure message, shown and announced when present. */
  error?: string | null;
  children: ReactNode;
  footer?: ReactNode;
}): React.JSX.Element {
  return (
    <StandalonePage kicker={kicker} title={title}>
      <div className="cf-auth-block">
        {error ? (
          <p className="cf-form-error" role="alert">
            {error}
          </p>
        ) : null}
        {children}
        {footer ? <p className="cf-auth-footer">{footer}</p> : null}
      </div>
    </StandalonePage>
  );
}
