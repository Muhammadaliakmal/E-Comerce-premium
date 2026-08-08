/**
 * Address step — React Hook Form + the shared `checkoutInputSchema` (minus the delivery choice)
 * validate at the edge and inline (Article II / VI). Laid out on a 2-column grid that collapses
 * to 1 (docs design §checkout); labels flush left. On submit the values lift to the parent, which
 * advances the step. No money and no order is created here.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { checkoutInputSchema, type CheckoutInput } from '@cartflow/contracts';
import { Button, Field } from '../../ui/index.ts';

export type AddressValues = Pick<CheckoutInput, 'email' | 'shippingAddress'>;

const addressStepSchema = checkoutInputSchema.omit({ deliveryOptionId: true });

const DEFAULTS: AddressValues = {
  email: '',
  shippingAddress: {
    name: '',
    line1: '',
    line2: '',
    city: '',
    region: '',
    postalCode: '',
    country: 'US',
  },
};

export function AddressForm({
  defaultValues,
  onSubmit,
}: {
  defaultValues?: AddressValues;
  onSubmit: (values: AddressValues) => void;
}): React.JSX.Element {
  const {
    register: field,
    handleSubmit,
    formState: { errors },
  } = useForm<AddressValues>({
    resolver: zodResolver(addressStepSchema),
    defaultValues: defaultValues ?? DEFAULTS,
  });

  const address = errors.shippingAddress;

  return (
    <form className="cf-checkout-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="cf-address-grid">
        <Field
          className="cf-col-span-2"
          label="Email"
          type="email"
          autoComplete="email"
          hint="Where we send your order confirmation."
          error={errors.email?.message}
          {...field('email')}
        />
        <Field
          className="cf-col-span-2"
          label="Full name"
          autoComplete="name"
          error={address?.name?.message}
          {...field('shippingAddress.name')}
        />
        <Field
          className="cf-col-span-2"
          label="Street address"
          autoComplete="address-line1"
          error={address?.line1?.message}
          {...field('shippingAddress.line1')}
        />
        <Field
          className="cf-col-span-2"
          label="Apartment, suite, etc."
          autoComplete="address-line2"
          hint="Optional"
          error={address?.line2?.message}
          {...field('shippingAddress.line2')}
        />
        <Field
          label="City"
          autoComplete="address-level2"
          error={address?.city?.message}
          {...field('shippingAddress.city')}
        />
        <Field
          label="State or region"
          autoComplete="address-level1"
          error={address?.region?.message}
          {...field('shippingAddress.region')}
        />
        <Field
          label="Postal code"
          autoComplete="postal-code"
          error={address?.postalCode?.message}
          {...field('shippingAddress.postalCode')}
        />
        <Field
          label="Country"
          autoComplete="country"
          hint="2-letter code, e.g. US"
          maxLength={2}
          error={address?.country?.message}
          {...field('shippingAddress.country')}
        />
      </div>
      <Button type="submit" variant="primary">
        Continue to delivery
      </Button>
    </form>
  );
}
