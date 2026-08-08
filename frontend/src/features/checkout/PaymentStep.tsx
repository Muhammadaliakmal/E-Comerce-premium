/**
 * Payment step — the embedded Stripe Payment Element confirming against the PaymentIntent the
 * server created (Stripe Payment Intents, Article II). The amount is never set here; the button
 * shows the server total. Card fields render inside Stripe's iframe, styled to the modernist
 * system (zero radius, Article III) via the appearance API and matched to the active theme.
 *
 * The Element mounts only after the order exists (client-side, post-navigation), so it never
 * renders during SSR. On a successful confirm we go to the order confirmation; methods that need
 * a redirect return to the same place via `return_url`.
 */
import { useMemo, useState, type FormEvent } from 'react';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { useNavigate } from 'react-router';
import { formatMoney } from '../../lib/money.ts';
import { Button } from '../../ui/index.ts';

const PUBLISHABLE_KEY = import.meta.env.VITE_PUBLIC_STRIPE_PUBLISHABLE_KEY as string | undefined;

let stripeSingleton: Promise<Stripe | null> | null = null;
function getStripe(): Promise<Stripe | null> | null {
  if (!PUBLISHABLE_KEY) return null;
  stripeSingleton ??= loadStripe(PUBLISHABLE_KEY);
  return stripeSingleton;
}

function isDarkTheme(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.dataset.theme === 'dark';
}

export function PaymentStep({
  clientSecret,
  amountMinor,
  currency,
  orderId,
}: {
  clientSecret: string;
  amountMinor: number;
  currency: string;
  orderId: string;
}): React.JSX.Element {
  const stripePromise = useMemo(getStripe, []);

  if (!stripePromise) {
    return (
      <div className="cf-checkout-state" role="alert">
        <p className="cf-checkout-state-head">Payments are not available</p>
        <p className="cf-checkout-state-body">
          The store is not configured to take payment right now. Your bag is saved — try again
          shortly.
        </p>
      </div>
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: {
          theme: isDarkTheme() ? 'night' : 'stripe',
          variables: { borderRadius: '0px', fontFamily: 'inherit' },
        },
      }}
    >
      <PaymentForm amountMinor={amountMinor} currency={currency} orderId={orderId} />
    </Elements>
  );
}

function PaymentForm({
  amountMinor,
  currency,
  orderId,
}: {
  amountMinor: number;
  currency: string;
  orderId: string;
}): React.JSX.Element {
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);

    const result = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/order/${orderId}` },
      redirect: 'if_required',
    });

    if (result.error) {
      // A card decline or validation issue — plain, specific, actionable (Article XIV.9).
      setError(result.error.message ?? 'Payment could not be completed. Check your card details.');
      setSubmitting(false);
      return;
    }
    navigate(`/order/${orderId}`);
  }

  return (
    <form className="cf-payment" onSubmit={pay} noValidate>
      <PaymentElement />
      {error ? (
        <p className="cf-checkout-error" role="alert">
          {error}
        </p>
      ) : null}
      <Button
        type="submit"
        variant="primary"
        block
        loading={submitting}
        disabled={!stripe || submitting}
      >
        Pay {formatMoney(amountMinor, currency)}
      </Button>
    </form>
  );
}
