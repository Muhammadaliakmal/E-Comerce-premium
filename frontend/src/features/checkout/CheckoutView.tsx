/**
 * CheckoutView — the three-step checkout: address → delivery → payment, with a CubeTrack step bar
 * and a sticky order summary (≥900px). Every total comes from the server: the summary shows the
 * cart's figures until the order is created, then the order's own (Article VII/VIII). Creating the
 * order (on continue from delivery) reserves nothing new — it re-keys the existing cart hold — and
 * hands back the Stripe client secret the payment step confirms. Three states and honest error
 * copy throughout (Article VI/XIV.9); the whole view animates on entry and per step (Article V).
 */
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { CreateOrderResponse } from '@cartflow/contracts';
import { duration, ease } from '../../motion/tokens.ts';
import { Button, EmptyState, Skeleton, useToast } from '../../ui/index.ts';
import { ApiError } from '../../lib/api.ts';
import { useCart } from '../cart/queries.ts';
import { SummaryPanel } from '../cart/SummaryPanel.tsx';
import { AddressForm, type AddressValues } from './AddressForm.tsx';
import { DeliveryOptions } from './DeliveryOptions.tsx';
import { PaymentStep } from './PaymentStep.tsx';
import { StepBar, type CheckoutStep } from './StepBar.tsx';
import { deliveryOptionsQuery, useCreateOrder } from './queries.ts';

const STEPS: CheckoutStep[] = [
  { id: 'address', label: 'Address' },
  { id: 'delivery', label: 'Delivery' },
  { id: 'payment', label: 'Payment' },
];

export function CheckoutView(): React.JSX.Element {
  const cart = useCart();
  const options = useQuery(deliveryOptionsQuery);
  const createOrder = useCreateOrder();
  const { toast } = useToast();

  const [step, setStep] = useState(0);
  const [address, setAddress] = useState<AddressValues | null>(null);
  const [selectedDelivery, setSelectedDelivery] = useState<string | null>(null);
  const [created, setCreated] = useState<CreateOrderResponse | null>(null);

  if (cart.isPending) return <CheckoutSkeleton />;

  if (cart.isError) {
    return (
      <div className="cf-checkout-state" role="alert">
        <p className="cf-checkout-state-head">We couldn’t load your checkout</p>
        <p className="cf-checkout-state-body">The connection dropped before your bag arrived.</p>
        <Button variant="secondary" onClick={() => void cart.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  // Before the order is created, an empty bag has nothing to check out.
  if (!created && cart.data.lines.length === 0) {
    return (
      <EmptyState
        headline="Your bag is empty"
        action={
          <Link to="/" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            Browse the catalog
          </Link>
        }
      >
        Add something well made and it will be here, ready to check out.
      </EmptyState>
    );
  }

  const deliveryOptions = options.data ?? [];
  const deliveryId = selectedDelivery ?? deliveryOptions[0]?.id ?? 'standard';
  const summary = created ? created.order.summary : cart.data.summary;

  function continueToPayment(): void {
    if (!address) return;
    createOrder.mutate(
      { ...address, deliveryOptionId: deliveryId },
      {
        onSuccess: (result) => {
          setCreated(result);
          setStep(2);
        },
        onError: (error) => {
          toast(error instanceof ApiError ? error.message : 'Could not start payment. Try again.');
        },
      },
    );
  }

  return (
    <div className="cf-checkout">
      <div className="cf-checkout-main">
        <StepBar steps={STEPS} current={step} />

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: duration.ui, ease }}
            className="cf-checkout-step"
          >
            {step === 0 ? (
              <AddressForm
                {...(address ? { defaultValues: address } : {})}
                onSubmit={(values) => {
                  setAddress(values);
                  setStep(1);
                }}
              />
            ) : null}

            {step === 1 ? (
              <div className="cf-checkout-panel">
                {options.isError ? (
                  <p className="cf-checkout-error" role="alert">
                    Delivery methods could not load. Go back and try again.
                  </p>
                ) : (
                  <DeliveryOptions
                    options={deliveryOptions}
                    value={deliveryId}
                    currency={cart.data.summary.currency}
                    onChange={setSelectedDelivery}
                  />
                )}
                <div className="cf-checkout-actions">
                  <Button variant="secondary" onClick={() => setStep(0)}>
                    Back
                  </Button>
                  <Button
                    variant="primary"
                    loading={createOrder.isPending}
                    disabled={createOrder.isPending || deliveryOptions.length === 0}
                    onClick={continueToPayment}
                  >
                    Continue to payment
                  </Button>
                </div>
              </div>
            ) : null}

            {step === 2 && created ? (
              <div className="cf-checkout-panel">
                <PaymentStep
                  clientSecret={created.clientSecret}
                  amountMinor={created.order.summary.totalMinor}
                  currency={created.order.summary.currency}
                  orderId={created.order.id}
                />
                <div className="cf-checkout-actions">
                  <Button variant="secondary" onClick={() => setStep(1)}>
                    Back
                  </Button>
                </div>
              </div>
            ) : null}
          </motion.div>
        </AnimatePresence>
      </div>

      <aside className="cf-checkout-aside">
        <SummaryPanel summary={summary} />
      </aside>
    </div>
  );
}

function CheckoutSkeleton(): React.JSX.Element {
  return (
    <div className="cf-checkout" aria-busy="true">
      <div className="cf-checkout-main">
        <Skeleton width="100%" height={64} />
        <div style={{ display: 'grid', gap: 'var(--space-4)', marginTop: 'var(--space-6)' }}>
          <Skeleton width="100%" height={44} />
          <Skeleton width="100%" height={44} />
          <Skeleton width="60%" height={44} />
        </div>
      </div>
      <aside className="cf-checkout-aside">
        <Skeleton width="100%" height={220} />
      </aside>
    </div>
  );
}
