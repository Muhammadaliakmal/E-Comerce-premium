/**
 * Order confirmation. The client loader warms the order into the Query cache; the page reads it
 * back and, while the payment webhook is still reconciling, the query polls until the status
 * settles (see `orderQuery`). Its own entry choreography runs on mount (Article V — every page
 * animates). Skeleton, a 404-aware error state, and the three payment outcomes are all covered.
 */
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useRouteError, type MetaFunction } from 'react-router';
import type { Order, OrderLine } from '@cartflow/contracts';
import { ApiError } from '../lib/api.ts';
import { formatMoney } from '../lib/money.ts';
import { getQueryClient } from '../lib/query.ts';
import { Stagger } from '../motion/Stagger.tsx';
import { EmptyState, Rule, Skeleton, Tile } from '../ui/index.ts';
import { SummaryPanel } from '../features/cart/SummaryPanel.tsx';
import { orderQuery } from '../features/checkout/queries.ts';
import type { Route } from './+types/order.$id';

export const handle = { title: 'Order', breadcrumb: 'Your bag / Order' };
export const meta: MetaFunction = () => [{ title: 'Order — CartFlow' }];

export async function clientLoader({ params }: Route.ClientLoaderArgs): Promise<null> {
  await getQueryClient().ensureQueryData(orderQuery(params.id));
  return null;
}

export function HydrateFallback(): React.JSX.Element {
  return (
    <div className="cf-order" aria-busy="true">
      <Skeleton width="40%" height={16} />
      <Skeleton width="70%" height={40} />
      <Skeleton width="100%" height={220} />
    </div>
  );
}

interface Headline {
  kicker: string;
  title: string;
  lead: string;
}

function headlineFor(order: Order): Headline {
  switch (order.status) {
    case 'paid':
      return {
        kicker: 'Order placed',
        title: 'Order placed',
        lead: `Thanks — your order ${order.number} is confirmed. A receipt is on its way to ${order.email}.`,
      };
    case 'pending_payment':
      return {
        kicker: 'Order placed',
        title: 'Order placed',
        lead: `We’re confirming your payment for order ${order.number}. This page updates itself the moment it clears.`,
      };
    case 'payment_failed':
      return {
        kicker: 'Payment failed',
        title: 'Payment didn’t go through',
        lead: `Order ${order.number} was not charged and your bag has been released. Start checkout again to retry.`,
      };
    case 'cancelled':
      return {
        kicker: 'Order cancelled',
        title: 'Order cancelled',
        lead: `Order ${order.number} was cancelled and its stock released.`,
      };
  }
}

export default function OrderConfirmation({ params }: Route.ComponentProps): React.JSX.Element {
  const { data: order } = useSuspenseQuery(orderQuery(params.id));
  const head = headlineFor(order);
  const failed = order.status === 'payment_failed';

  return (
    <div className="cf-order">
      <Stagger>
        <p className="cf-order-kicker">{head.kicker}</p>
        <h1 className="cf-order-title">{head.title}</h1>
        <p className="cf-order-lead">{head.lead}</p>

        <div className="cf-order-body">
          <section className="cf-order-lines" aria-label="Items">
            <ul>
              {order.lines.map((line) => (
                <li key={line.variantId}>
                  <OrderLineRow line={line} currency={order.summary.currency} />
                </li>
              ))}
            </ul>
          </section>

          <aside className="cf-order-aside">
            <SummaryPanel summary={order.summary} label="Order total" />
            <div className="cf-order-ship">
              <Rule />
              <p className="cf-order-ship-head">Shipping to</p>
              <p className="cf-order-ship-body">
                {order.shippingAddress.name}
                <br />
                {order.shippingAddress.line1}
                {order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}
                <br />
                {order.shippingAddress.city}, {order.shippingAddress.region}{' '}
                {order.shippingAddress.postalCode}
              </p>
              <p className="cf-order-ship-head">Delivery</p>
              <p className="cf-order-ship-body">
                {order.delivery.label} · {order.delivery.estimate}
              </p>
            </div>
          </aside>
        </div>

        <div className="cf-order-actions">
          {failed ? (
            <Link to="/checkout" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
              Retry checkout
            </Link>
          ) : (
            <Link to="/" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
              Continue shopping
            </Link>
          )}
        </div>
      </Stagger>
    </div>
  );
}

function OrderLineRow({
  line,
  currency,
}: {
  line: OrderLine;
  currency: string;
}): React.JSX.Element {
  const jpeg = line.image?.sources.jpeg;
  return (
    <div className="cf-order-line">
      <div className="cf-order-line-tile">
        <Tile {...(jpeg ? { src: jpeg } : {})} alt={line.image?.alt ?? ''} />
      </div>
      <div className="cf-order-line-meta">
        <span className="cf-order-line-name">{line.name}</span>
        <span className="cf-order-line-finish">
          {line.finish}
          {line.size ? ` · ${line.size}` : ''} · Qty {line.quantity}
        </span>
      </div>
      <span className="cf-order-line-total">{formatMoney(line.lineTotalMinor, currency)}</span>
    </div>
  );
}

export function ErrorBoundary(): React.JSX.Element {
  const error = useRouteError();
  const notFound = error instanceof ApiError && error.status === 404;
  return (
    <div className="cf-order">
      <EmptyState
        headline={notFound ? 'Order not found' : 'Couldn’t load this order'}
        action={
          <Link to="/" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            Back to catalog
          </Link>
        }
      >
        {notFound
          ? 'That order does not exist, or it belongs to a different account.'
          : 'Something went wrong reaching the store. Try again from the catalog.'}
      </EmptyState>
    </div>
  );
}
