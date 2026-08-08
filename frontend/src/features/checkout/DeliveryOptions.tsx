/**
 * Delivery step — the methods as full-width rows with a 12px square marker (docs design
 * §checkout), a native radiogroup so arrow keys move the choice and the label is announced. Money
 * is only formatted here (Article VIII); prices come from the server's option list. The parent
 * owns the selected value and creates the order on continue.
 */
import type { DeliveryOption } from '@cartflow/contracts';
import { formatMoney } from '../../lib/money.ts';

export function DeliveryOptions({
  options,
  value,
  currency,
  onChange,
}: {
  options: DeliveryOption[];
  value: string;
  currency: string;
  onChange: (id: string) => void;
}): React.JSX.Element {
  return (
    <fieldset className="cf-delivery" aria-label="Delivery method">
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <label key={option.id} className="cf-delivery-row" data-selected={selected}>
            <input
              type="radio"
              name="delivery-method"
              value={option.id}
              checked={selected}
              onChange={() => onChange(option.id)}
              className="cf-visually-hidden"
            />
            <span className="cf-delivery-marker" aria-hidden="true" />
            <span className="cf-delivery-meta">
              <span className="cf-delivery-label">{option.label}</span>
              <span className="cf-delivery-estimate">{option.estimate}</span>
            </span>
            <span className="cf-delivery-price">
              {option.priceMinor === 0 ? 'Free' : formatMoney(option.priceMinor, currency)}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
