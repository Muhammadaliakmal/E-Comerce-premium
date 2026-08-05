/**
 * Card — a flat surface framed by a hairline (Article III.3). No radius, no default
 * shadow; elevation appears only on interaction (Stage 3 motion). A polymorphic `as`
 * lets it render as an <article>, <li>, etc. without losing the class.
 */
import { createElement, type ElementType, type ReactNode } from 'react';

export function Card({
  as = 'div',
  className,
  children,
  ...rest
}: {
  as?: ElementType;
  className?: string;
  children: ReactNode;
} & Record<string, unknown>): React.JSX.Element {
  const classes = ['card', className ?? ''].filter(Boolean).join(' ');
  return createElement(as, { className: classes, ...rest }, children);
}
