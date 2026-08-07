/**
 * BuyPanel — kicker, name, price (+ struck was-price and a small accent discount tag), the
 * description, a finish picker, a quantity stepper, and the add button carrying the LIVE line
 * total (unit price of the chosen finish × quantity, all integer minor units — Article VIII).
 * Spec rows sit on 1px hairline rules. The add button is the one accent action on the view
 * (Article III.5); wiring it to the server cart — flight arc, optimistic update, toast — is
 * Stage 9, so today it states that plainly rather than faking an add.
 */
import { useState } from 'react';
import type { ProductDetail } from '@cartflow/contracts';
import { formatMoney } from '../../lib/money.ts';
import { Button, Segmented, Stepper, Tag } from '../../ui/index.ts';
import { useToast } from '../../ui/Toast.tsx';

export function BuyPanel({ product }: { product: ProductDetail }): React.JSX.Element {
  const { toast } = useToast();
  const finishes = [...new Set(product.variants.map((variant) => variant.finish))];
  const [finish, setFinish] = useState(finishes[0] ?? '');
  const [qty, setQty] = useState(1);

  const variant = product.variants.find((v) => v.finish === finish) ?? product.variants[0];
  const unit = variant?.priceMinor ?? product.priceMinor;
  const was = variant?.wasPriceMinor ?? product.wasPriceMinor;
  const available = variant?.available ?? product.available;
  const discountPct = was && was > unit ? Math.round(((was - unit) / was) * 100) : 0;
  const lineTotal = unit * qty;

  return (
    <div className="cf-buy">
      {product.kicker ? <p className="cf-kicker">{product.kicker}</p> : null}
      <h1 className="cf-page-title">{product.name}</h1>

      <div className="cf-buy-price">
        <span className="cf-buy-now">{formatMoney(unit, product.currency)}</span>
        {was ? <s className="cf-buy-was">{formatMoney(was, product.currency)}</s> : null}
        {discountPct > 0 ? <Tag accent>−{discountPct}%</Tag> : null}
      </div>

      <p className="cf-buy-desc">{product.description}</p>

      {finishes.length > 1 ? (
        <div className="cf-buy-field">
          <span className="cf-filter-label">Finish</span>
          <Segmented
            ariaLabel="Choose a finish"
            options={finishes.map((value) => ({ value, label: value }))}
            value={finish}
            onChange={setFinish}
          />
        </div>
      ) : null}

      <div className="cf-buy-actions">
        <div className="cf-buy-field">
          <span className="cf-filter-label">Quantity</span>
          <Stepper value={qty} onChange={setQty} ariaLabel="Quantity" />
        </div>
        <Button
          variant="primary"
          block
          disabled={!available}
          onClick={() => toast('Bag and checkout arrive in Stage 9.')}
        >
          {available ? `Add to bag — ${formatMoney(lineTotal, product.currency)}` : 'Sold out'}
        </Button>
      </div>

      {product.specs.length > 0 ? (
        <dl className="cf-specs">
          {product.specs.map((spec) => (
            <div key={spec.label} className="cf-spec">
              <dt>{spec.label}</dt>
              <dd>{spec.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
