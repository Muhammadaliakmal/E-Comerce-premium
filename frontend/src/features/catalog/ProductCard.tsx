/**
 * ProductCard — a 4:5 monochrome tile with a corner badge, category label, name, and price
 * (struck was-price when discounted). The tile and meta link to the detail view; the tile shares
 * a `layoutId` with the product page so it morphs between grid and detail (Article V). Hover lifts
 * the card and zooms the tile while the add bar slides up from the tile's bottom edge (transform
 * only); on touch, where there is no hover, the bar sits permanently on the last row (design
 * system §catalog).
 *
 * The add bar is a real button — a sibling of the link, never nested inside it — that adds the
 * product's default variant to the server cart with the flight arc and an optimistic badge bump
 * (the card has no finish picker; the finish is chosen on the detail page). It is ink, not accent
 * (Article III.5: one accent action per view).
 */
import { motion } from 'motion/react';
import { useRef } from 'react';
import { Link } from 'react-router';
import type { ProductSummary } from '@cartflow/contracts';
import { flyToBag } from '../cart/flyToBag.ts';
import { useCartMutations } from '../cart/queries.ts';
import { formatMoney } from '../../lib/money.ts';
import { Tag, Tile } from '../../ui/index.ts';

export function ProductCard({ product }: { product: ProductSummary }): React.JSX.Element {
  const { add } = useCartMutations();
  const tileRef = useRef<HTMLDivElement>(null);
  const price = formatMoney(product.priceMinor, product.currency);
  const was = product.wasPriceMinor ? formatMoney(product.wasPriceMinor, product.currency) : null;
  const jpeg = product.image?.sources.jpeg;

  function onAdd(): void {
    flyToBag(tileRef.current);
    add.mutate({ input: { productId: product.id }, quantity: 1 });
  }

  return (
    <article className="cf-card">
      <div className="cf-card-tile" ref={tileRef}>
        <Link
          to={`/product/${product.slug}`}
          className="cf-card-tile-link"
          aria-label={`${product.name}, ${price}${was ? `, was ${was}` : ''}`}
        >
          <motion.div layoutId={`tile-${product.id}`} className="cf-card-tile-inner">
            <Tile {...(jpeg ? { src: jpeg } : {})} alt={product.image?.alt ?? ''} />
          </motion.div>
        </Link>
        {product.badge ? (
          <Tag accent className="cf-card-badge">
            {product.badge}
          </Tag>
        ) : null}
        {product.available ? (
          <button type="button" className="cf-card-add" onClick={onAdd} disabled={add.isPending}>
            Add to bag
          </button>
        ) : (
          <span className="cf-card-add cf-card-add--out" aria-hidden="true">
            Sold out
          </span>
        )}
      </div>

      <Link to={`/product/${product.slug}`} className="cf-card-meta" tabIndex={-1}>
        {product.kicker ? <span className="cf-card-kicker">{product.kicker}</span> : null}
        <span className="cf-card-cat">{product.category.name}</span>
        <span className="cf-card-name">{product.name}</span>
        <span className="cf-card-price">
          <span>{price}</span>
          {was ? <s className="cf-card-was">{was}</s> : null}
        </span>
      </Link>
    </article>
  );
}
