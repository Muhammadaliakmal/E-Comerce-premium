/**
 * Checkout. The three-step flow (address → delivery → payment) lives in CheckoutView; every total
 * is recomputed on the server and order creation is idempotent (Stage 10). The client loader warms
 * the delivery-method cache so the delivery step has no fetch waterfall.
 */
import type { MetaFunction } from 'react-router';
import { CheckoutView } from '../features/checkout/CheckoutView.tsx';
import { deliveryOptionsQuery } from '../features/checkout/queries.ts';
import { getQueryClient } from '../lib/query.ts';

export const handle = { title: 'Checkout', breadcrumb: 'Your bag / Checkout' };
export const meta: MetaFunction = () => [{ title: 'Checkout — CartFlow' }];

export async function clientLoader(): Promise<null> {
  await getQueryClient().ensureQueryData(deliveryOptionsQuery);
  return null;
}

export default function Checkout(): React.JSX.Element {
  return <CheckoutView />;
}
