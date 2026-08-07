/**
 * Create an account. Same pattern as sign in, against `registerInputSchema`; the password
 * hint states the one rule (length) rather than composition theatre. On success the API sets
 * the refresh cookie, returns the user + access token, and the guest cart (if any) merges into
 * the account server-side via the guest cookie — nothing to do here. The client sets the
 * session and hands off to the account view.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { registerInputSchema, type RegisterInput } from '@cartflow/contracts';
import { AuthScaffold } from '../features/auth/AuthScaffold.tsx';
import { ApiError, register as registerAccount } from '../features/auth/api.ts';
import { useAuthStore } from '../features/auth/store.ts';
import { Button, Field } from '../ui/index.ts';

export const handle = { title: 'Create account', breadcrumb: 'Create account' };
export const meta = () => [{ title: 'Create account — CartFlow' }];

export default function Register(): React.JSX.Element {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register: field,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerInputSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  async function onSubmit(values: RegisterInput): Promise<void> {
    setFormError(null);
    try {
      const result = await registerAccount(values);
      setSession(result.user, result.accessToken);
      navigate('/account');
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : 'Something went wrong. Please try again.',
      );
    }
  }

  return (
    <AuthScaffold
      kicker="Account"
      title="Create your account"
      error={formError}
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      <form className="cf-auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field
          label="Name"
          type="text"
          autoComplete="name"
          error={errors.name?.message}
          {...field('name')}
        />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...field('email')}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          error={errors.password?.message}
          {...field('password')}
        />
        <Button
          type="submit"
          variant="primary"
          block
          loading={isSubmitting}
          disabled={isSubmitting}
        >
          Create account
        </Button>
      </form>
    </AuthScaffold>
  );
}
