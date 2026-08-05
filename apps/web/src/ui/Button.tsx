/**
 * Button — the primary/secondary/ghost/icon/block variants of the `_ds` `.btn` family.
 * Labels are flush left (Article III.4); the loading state holds the box and swaps the
 * label for a spinner without a layout shift. 44px min target is enforced by the class.
 */
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Full-width; the label stays flush left. */
  block?: boolean;
  /** Show a spinner and block interaction without changing the button's size. */
  loading?: boolean;
  children?: ReactNode;
}

const VARIANT_CLASS: Record<Variant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  icon: 'btn-icon',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', block = false, loading = false, className, children, disabled, ...rest },
  ref,
) {
  const classes = ['btn', VARIANT_CLASS[variant], block ? 'btn-block' : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <button
      ref={ref}
      type="button"
      className={classes}
      disabled={disabled}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      {...rest}
    >
      {children}
    </button>
  );
});
