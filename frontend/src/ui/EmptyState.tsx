/**
 * EmptyState — the shared empty surface (Article VI: empty is "a headline and one CTA,
 * never an illustration"). Used by the bag, search, and any list with no results.
 */
import type { ReactNode } from 'react';

export function EmptyState({
  headline,
  children,
  action,
}: {
  headline: string;
  /** One line of plain-language context. */
  children?: ReactNode;
  /** A single call to action. */
  action?: ReactNode;
}): React.JSX.Element {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-4)',
        maxWidth: '42ch',
        padding: 'var(--space-6) 0',
      }}
    >
      <h2
        style={{
          fontSize: 'var(--font-size-h2)',
          fontWeight: 'var(--font-weight-heavy)',
          letterSpacing: 'var(--letter-spacing-h2)',
        }}
      >
        {headline}
      </h2>
      {children ? <p style={{ color: 'var(--cf-muted)' }}>{children}</p> : null}
      {action}
    </div>
  );
}
