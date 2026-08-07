/**
 * ProductGallery — the signature turntable (Article IV). TurntableViewer owns the drag/arrow
 * rotation, the angle-thumbnail strip, the IntersectionObserver + lazy R3F canvas, and the
 * Capable3D gate that falls back to the static `.grayscale` image whenever 3D is unavailable.
 * The page is complete and sellable with the canvas forced off — this just supplies the product
 * image as the baseline.
 */
import type { ProductDetail } from '@cartflow/contracts';
import { TurntableViewer } from '../../depth/index.ts';

export function ProductGallery({ product }: { product: ProductDetail }): React.JSX.Element {
  const hero = product.media[0];
  const image = hero?.sources.jpeg;
  return (
    <div className="cf-gallery">
      <TurntableViewer {...(image ? { image } : {})} alt={hero?.alt ?? product.name} />
    </div>
  );
}
