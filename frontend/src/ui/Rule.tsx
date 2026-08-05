/**
 * Rule — the structural divider. `major` is the 2px section rule; the default is the 1px
 * hairline between cells (Article III.3). Rendered as an <hr> so it is a real separator.
 */
export function Rule({
  major = false,
  className,
}: {
  major?: boolean;
  className?: string;
}): React.JSX.Element {
  const classes = [major ? 'hr' : 'hairline', className ?? ''].filter(Boolean).join(' ');
  return <hr className={classes} />;
}
