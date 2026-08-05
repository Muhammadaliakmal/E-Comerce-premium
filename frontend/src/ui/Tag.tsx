/**
 * Tag — a small uppercase label chip. Two forms: a static badge (`.tag`, optionally
 * accent) and an interactive filter chip (`.tag-chip`, a real <button> that inverts when
 * pressed). The chip carries `aria-pressed` so its selected state is announced.
 */
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function Tag({
  accent = false,
  className,
  children,
}: {
  accent?: boolean;
  className?: string;
  children: ReactNode;
}): React.JSX.Element {
  const classes = ['tag', accent ? 'tag-accent' : '', className ?? ''].filter(Boolean).join(' ');
  return <span className={classes}>{children}</span>;
}

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  pressed: boolean;
  children: ReactNode;
}

export function Chip({ pressed, className, children, ...rest }: ChipProps): React.JSX.Element {
  const classes = ['tag', 'tag-chip', className ?? ''].filter(Boolean).join(' ');
  return (
    <button type="button" className={classes} aria-pressed={pressed} {...rest}>
      {children}
    </button>
  );
}
