/**
 * CartView — the bag's contents, ONE component rendered in two containers: the bag surface
 * (sheet ≤899 / pane ≥900) and the full `/bag` page (design system §3.2 — the list is the same
 * everywhere, only its container changes). It owns the three async states every surface needs
 * (Article VI): a skeleton while loading, an error with a retry and a plain cause, and an empty
 * state that is a headline and one CTA — no illustration.
 *
 * Money is only ever formatted here, never computed (Article VIII); every figure comes from the
 * server's `summary`. Quantity and remove are optimistic via `useCartMutations`.
 */
import { Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import type { CartLine } from '@cartflow/contracts';
import { formatMoney } from '../../lib/money.ts';
import { Button, EmptyState, Rule, Skeleton, Stepper, Tile } from '../../ui/index.ts';
import { useCart, useCartMutations } from './queries.ts';

/** `onNavigate` lets the bag surface close itself when a link inside it is followed. */
export function CartView({ onNavigate }: { onNavigate?: () => void }): React.JSX.Element {
  const cart = useCart();

  if (cart.isPending) return <CartSkeleton />;

  if (cart.isError) {
    return (
      <div className="cf-cart-state" role="alert">
        <p className="cf-cart-state-head">We couldn’t load your bag</p>
        <p className="cf-cart-state-body">
          The connection dropped before your bag arrived. Try again.
        </p>
        <Button variant="secondary" onClick={() => void cart.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  if (cart.data.lines.length === 0) {
    return (
      <EmptyState
        headline="Your bag is empty"
        action={
          <Link
            to="/"
            onClick={onNavigate}
            className="btn btn-primary"
            style={{ alignSelf: 'flex-start' }}
          >
            Browse the catalog
          </Link>
        }
      >
        Nothing here yet. Add something well made and it will show up in the bag.
      </EmptyState>
    );
  }

  const { summary, lines } = cart.data;

  return (
    <div className="cf-cart">
      <ul className="cf-cart-lines">
        {lines.map((line) => (
          <li key={line.id} className="cf-cart-line">
            <CartLineRow line={line} currency={summary.currency} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>

      <section className="cf-cart-summary" aria-label="Order summary">
        <SummaryRow label="Subtotal" value={formatMoney(summary.subtotalMinor, summary.currency)} />
        <SummaryRow
          label="Shipping"
          value={
            summary.shippingMinor === 0
              ? 'Free'
              : formatMoney(summary.shippingMinor, summary.currency)
          }
        />
        {summary.taxMinor > 0 ? (
          <SummaryRow
            label="Estimated tax"
            value={formatMoney(summary.taxMinor, summary.currency)}
          />
        ) : null}
        <Rule major />
        <div className="cf-cart-total">
          <span>Total</span>
          <span className="cf-cart-total-value">
            {formatMoney(summary.totalMinor, summary.currency)}
          </span>
        </div>
        <Link
          to="/checkout"
          onClick={onNavigate}
          className="btn btn-primary btn-block"
          style={{ marginTop: 'var(--space-4)' }}
        >
          Checkout
        </Link>
      </section>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="cf-cart-summary-row">
      <span className="cf-cart-summary-label">{label}</span>
      <span className="cf-cart-summary-value">{value}</span>
    </div>
  );
}

function CartLineRow({
  line,
  currency,
  onNavigate,
}: {
  line: CartLine;
  currency: string;
  onNavigate?: (() => void) | undefined;
}): React.JSX.Element {
  const { setQuantity, remove } = useCartMutations();
  const jpeg = line.image?.sources.jpeg;
  const busy =
    (setQuantity.isPending && setQuantity.variables?.lineId === line.id) ||
    (remove.isPending && remove.variables?.lineId === line.id);

  return (
    <div className="cf-line" aria-busy={busy || undefined}>
      <Link
        to={`/product/${line.slug}`}
        onClick={onNavigate}
        className="cf-line-tile"
        tabIndex={-1}
        aria-hidden="true"
      >
        <Tile {...(jpeg ? { src: jpeg } : {})} alt={line.image?.alt ?? ''} />
      </Link>

      <div className="cf-line-meta">
        <Link to={`/product/${line.slug}`} onClick={onNavigate} className="cf-line-name">
          {line.name}
        </Link>
        <span className="cf-line-finish">
          {line.finish}
          {line.size ? ` · ${line.size}` : ''}
        </span>
        <div className="cf-line-controls">
          <Stepper
            value={line.quantity}
            min={1}
            onChange={(quantity) => setQuantity.mutate({ lineId: line.id, quantity })}
            ariaLabel={`Quantity of ${line.name}`}
          />
          <button
            type="button"
            className="cf-line-remove"
            onClick={() => remove.mutate({ lineId: line.id })}
            aria-label={`Remove ${line.name} from bag`}
          >
            <Trash2 aria-hidden="true" strokeWidth={2} width={18} height={18} />
          </button>
        </div>
      </div>

      <span className="cf-line-total">{formatMoney(line.lineTotalMinor, currency)}</span>
    </div>
  );
}

function CartSkeleton(): React.JSX.Element {
  return (
    <div className="cf-cart" aria-busy="true">
      <ul className="cf-cart-lines">
        {[0, 1, 2].map((i) => (
          <li key={i} className="cf-cart-line">
            <div className="cf-line">
              <Skeleton width={76} height={92} />
              <div className="cf-line-meta">
                <Skeleton width="60%" height={16} />
                <Skeleton width="40%" height={12} />
                <Skeleton width={120} height={44} />
              </div>
              <Skeleton width={56} height={16} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
