/**
 * SummaryPanel — the order-summary block, one component shared by the bag and checkout (the plan
 * calls for "the same summary component" across surfaces). Money is only ever formatted here,
 * never computed (Article VIII); every figure comes from the server's `summary`. The `footer`
 * slot carries the surface's call to action — a checkout link in the bag, nothing on checkout.
 */
import type { ReactNode } from 'react';
import type { CartSummary } from '@cartflow/contracts';
import { formatMoney } from '../../lib/money.ts';
import { Rule } from '../../ui/index.ts';

export function SummaryPanel({
  summary,
  footer,
  label = 'Order summary',
}: {
  summary: CartSummary;
  footer?: ReactNode;
  label?: string;
}): React.JSX.Element {
  return (
    <section className="cf-cart-summary" aria-label={label}>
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
        <SummaryRow label="Estimated tax" value={formatMoney(summary.taxMinor, summary.currency)} />
      ) : null}
      <Rule major />
      <div className="cf-cart-total">
        <span>Total</span>
        <span className="cf-cart-total-value">
          {formatMoney(summary.totalMinor, summary.currency)}
        </span>
      </div>
      {footer}
    </section>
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
