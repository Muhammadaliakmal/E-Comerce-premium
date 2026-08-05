/**
 * Tile — the 4:5 image frame. Reserves its aspect ratio so there is no layout shift, and
 * forces monochrome via `.grayscale` (Article III.6). With no `src` it is the empty
 * placeholder field used by skeletons and image-less cards.
 */
export function Tile({
  src,
  alt = '',
  className,
}: {
  src?: string;
  alt?: string;
  className?: string;
}): React.JSX.Element {
  const classes = ['tile', className ?? ''].filter(Boolean).join(' ');
  return (
    <div className={classes}>
      {src ? (
        <img className="grayscale" src={src} alt={alt} loading="lazy" decoding="async" />
      ) : null}
    </div>
  );
}
