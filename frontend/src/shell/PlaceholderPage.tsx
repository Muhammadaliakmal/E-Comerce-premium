/**
 * PlaceholderPage — the shared shape for Stage 5's not-yet-built screens: a kicker, the one
 * page `h1`, a lead line, and staggered body content. Every page animates on entry via
 * <Stagger>'s 30ms reading-order cascade (docs/MOTION.md). Real screens replace these bodies
 * from Stage 8 on, API-first.
 */
import type { ReactNode } from 'react';
import { Stagger } from '../motion/Stagger.tsx';

export function PlaceholderPage({
  kicker,
  title,
  lead,
  children,
}: {
  kicker: string;
  title: string;
  lead?: string;
  children?: ReactNode;
}): React.JSX.Element {
  return (
    <Stagger as="section" className="cf-page">
      <p className="cf-kicker">{kicker}</p>
      <h1 className="cf-page-title">{title}</h1>
      {lead ? <p className="cf-lead">{lead}</p> : null}
      {children}
    </Stagger>
  );
}
