/**
 * TurntableViewer — the product turntable's non-3D shell (Article IV, the signature). It
 * owns rotation, drag, and the keyboard path, and gates the heavy canvas:
 *
 *   - Capable3D decides whether the R3F canvas may mount at all; otherwise the static
 *     .grayscale image is the baseline and nothing 3D loads.
 *   - An IntersectionObserver defers mounting the canvas until it scrolls into view.
 *   - React.lazy + Suspense keep the R3F/three code in a separate chunk, with the static
 *     image as the Suspense fallback so there is never a blank frame.
 *   - Every 3D affordance has a non-3D equivalent: drag OR arrow keys (the group is a
 *     slider) OR the angle thumbnail strip.
 *
 * The whole page is complete and sellable with the canvas forced off — this component
 * degrades to the plain image and the same controls become inert decoration-free markup.
 */
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Capable3D } from './Capable3D.tsx';

const TurntableCanvas = lazy(() => import('./TurntableCanvas.tsx'));

const TAU = Math.PI * 2;
const ANGLES = [0, TAU / 4, TAU / 2, (TAU * 3) / 4]; // front / side / back / side

/** Read the monochrome material colour from the token layer (never hard-coded). */
function tileColor(): string {
  if (typeof window === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue('--cf-tile').trim();
}

export function TurntableViewer({
  image,
  alt,
}: {
  /** The static grayscale product image — the baseline and the fallback. */
  image?: string;
  alt: string;
}): React.JSX.Element {
  const [rotation, setRotation] = useState(0);
  const [inView, setInView] = useState(false);
  const [color, setColor] = useState('');
  const frameRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<{ x: number; start: number } | null>(null);

  useEffect(() => setColor(tileColor()), []);

  // Defer mounting the canvas until the viewer is on screen.
  useEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setInView(true);
      },
      { rootMargin: '200px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>): void {
    dragging.current = { x: event.clientX, start: rotation };
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    if (!dragging.current) return;
    const dx = event.clientX - dragging.current.x;
    setRotation(dragging.current.start + (dx / 180) * (TAU / 2));
  }
  function onPointerUp(): void {
    dragging.current = null;
  }
  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setRotation((r) => r + TAU / 24);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setRotation((r) => r - TAU / 24);
    }
  }

  const staticImage = (
    <div className="tile" style={{ display: 'grid', placeItems: 'center' }}>
      {image ? (
        <img
          className="grayscale"
          src={image}
          alt={alt}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <span style={{ color: 'var(--cf-muted)', fontSize: 'var(--font-size-small)' }}>
          static image (3D unavailable)
        </span>
      )}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <div
        ref={frameRef}
        role="slider"
        tabIndex={0}
        aria-label={`${alt} — drag or use arrow keys to rotate`}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round((((rotation % TAU) + TAU) % TAU) * (180 / Math.PI))}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        className="tile"
        style={{ aspectRatio: '1 / 1', cursor: 'grab', touchAction: 'none' }}
      >
        <Capable3D fallback={staticImage}>
          {inView && color ? (
            <Suspense fallback={staticImage}>
              <TurntableCanvas rotationY={rotation} color={color} />
            </Suspense>
          ) : (
            staticImage
          )}
        </Capable3D>
      </div>

      {/* Thumbnail strip — the click/keyboard path to preset angles (Article IV). */}
      <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
        {ANGLES.map((angle, i) => (
          <button
            key={i}
            type="button"
            className="tile"
            aria-label={`View angle ${i + 1}`}
            onClick={() => setRotation(angle)}
            style={{ width: 56, height: 56, cursor: 'pointer', border: '1px solid var(--cf-hair)' }}
          />
        ))}
      </div>
    </div>
  );
}
