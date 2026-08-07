/**
 * Checkout. Stage 5 places it in the shell; the three-step cube-track step bar, address form,
 * delivery choices, Stripe payment, and sticky summary arrive in Stage 10 (money moves there,
 * server-computed and idempotent).
 */
import type { MetaFunction } from 'react-router';
import { PlaceholderPage } from '../shell/PlaceholderPage.tsx';

export const handle = { title: 'Checkout', breadcrumb: 'Your bag / Checkout' };
export const meta: MetaFunction = () => [{ title: 'Checkout — CartFlow' }];

export default function Checkout(): React.JSX.Element {
  return (
    <PlaceholderPage
      kicker="Checkout"
      title="Checkout"
      lead="The step bar, address form, delivery options, and payment are built in Stage 10, where every total is recomputed on the server and order creation is idempotent."
    />
  );
}
