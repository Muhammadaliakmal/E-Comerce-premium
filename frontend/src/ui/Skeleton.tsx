/**
 * Skeleton — the loading placeholder. A shimmering block marked `aria-busy` and
 * `aria-hidden` so assistive tech announces the busy region, not the decorative bars
 * (Article X). Size is caller-controlled via width/height or className.
 */
export function Skeleton({
  width,
  height,
  className,
}: {
  width?: number | string;
  height?: number | string;
  className?: string;
}): React.JSX.Element {
  const classes = ['skeleton', className ?? ''].filter(Boolean).join(' ');
  return <div className={classes} aria-hidden style={{ width, height }} />;
}
