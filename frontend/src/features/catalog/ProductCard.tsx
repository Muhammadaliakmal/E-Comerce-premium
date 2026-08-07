/**
 * ProductCard — a 4:5 monochrome tile with a corner badge, category label, name, and price
 * (struck was-price when discounted). The whole card is one link to the detail view; the tile
 * shares a `layoutId` with the product page so it morphs between grid and detail (Article V).
 * Hover lifts the card and zooms the tile while the bar slides up from the tile's bottom edge
 * (transform only); on touch, where there is no hover, the bar sits permanently on the last row
 * (design system §catalog). Wiring the bar to a real add-to-bag is Stage 9.
 */
import { motion } from 'motion/react';
import { Link } from 'react-router';
import type { ProductSummary } from '@cartflow/contracts';
import { formatMoney } from '../../lib/money.ts';
import { Tag, Tile } from '../../ui/index.ts';

export function ProductCard({ product }: { product: ProductSummary }): React.JSX.Element {
  const price = formatMoney(product.priceMinor, product.currency);
  const was = product.wasPriceMinor ? formatMoney(product.wasPriceMinor, product.currency) : null;
  const jpeg = product.image?.sources.jpeg;

  return (
    <article className="cf-card">
      <Link
        to={`/product/${product.slug}`}
        className="cf-card-link"
        aria-label={`${product.name}, ${price}${was ? `, was ${was}` : ''}`}
      >
        <div className="cf-card-tile">
          <motion.div layoutId={`tile-${product.id}`} className="cf-card-tile-inner">
            <Tile {...(jpeg ? { src: jpeg } : {})} alt={product.image?.alt ?? ''} />
          </motion.div>
          {product.badge ? (
            <Tag accent className="cf-card-badge">
              {product.badge}
            </Tag>
          ) : null}
          <span className="cf-card-add" aria-hidden="true">
            View product
          </span>
        </div>

        <div className="cf-card-meta">
          {product.kicker ? <span className="cf-card-kicker">{product.kicker}</span> : null}
          <span className="cf-card-cat">{product.category.name}</span>
          <span className="cf-card-name">{product.name}</span>
          <span className="cf-card-price">
            <span>{price}</span>
            {was ? <s className="cf-card-was">{was}</s> : null}
          </span>
        </div>
      </Link>
    </article>
  );
}
