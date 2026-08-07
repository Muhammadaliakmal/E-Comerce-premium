/**
 * Password reset — one route, two phases. With no `?token=` it requests a reset link
 * (`passwordResetRequestSchema`); the confirmation is deliberately the same whether or not the
 * email is registered, so the page never reveals which accounts exist (matches the API's
 * always-202 behaviour, Article IX). With a `?token=` it sets a new password
 * (`passwordSchema`) and confirms. Every phase animates and shows honest inline errors.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { z } from 'zod';
import {
  passwordResetRequestSchema,
  passwordSchema,
  type PasswordResetRequest,
} from '@cartflow/contracts';
import { AuthScaffold } from '../features/auth/AuthScaffold.tsx';
import { ApiError, requestPasswordReset, resetPassword } from '../features/auth/api.ts';
import { Button, Field } from '../ui/index.ts';

export const handle = { title: 'Reset password', breadcrumb: 'Reset password' };
export const meta = () => [{ title: 'Reset password — CartFlow' }];

const backToSignIn = (
  <>
    Remembered it? <Link to="/login">Sign in</Link>
  </>
);

/** Phase 1: ask for the email and send a reset link. */
function RequestReset(): React.JSX.Element {
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register: field,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PasswordResetRequest>({
    resolver: zodResolver(passwordResetRequestSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit(values: PasswordResetRequest): Promise<void> {
    setFormError(null);
    try {
      await requestPasswordReset(values);
      setSent(true);
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : 'Something went wrong. Please try again.',
      );
    }
  }

  if (sent) {
    return (
      <AuthScaffold kicker="Account" title="Check your email" footer={backToSignIn}>
        <p className="cf-lead">
          If an account exists for that address, a link to reset your password is on its way. The
          link expires in an hour.
        </p>
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      kicker="Account"
      title="Reset your password"
      error={formError}
      footer={backToSignIn}
    >
      <form className="cf-auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...field('email')}
        />
        <Button
          type="submit"
          variant="primary"
          block
          loading={isSubmitting}
          disabled={isSubmitting}
        >
          Send reset link
        </Button>
      </form>
    </AuthScaffold>
  );
}

const newPasswordSchema = z.object({ password: passwordSchema });
type NewPassword = z.infer<typeof newPasswordSchema>;

/** Phase 2: a valid token is in the URL — set the new password. */
function SetNewPassword({ token }: { token: string }): React.JSX.Element {
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register: field,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewPassword>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '' },
  });

  async function onSubmit(values: NewPassword): Promise<void> {
    setFormError(null);
    try {
      await resetPassword({ token, password: values.password });
      setDone(true);
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'That reset link is invalid or has expired. Request a new one.',
      );
    }
  }

  if (done) {
    return (
      <AuthScaffold kicker="Account" title="Password updated">
        <p className="cf-lead">Your password has been changed. Sign in with it now.</p>
        <Link to="/login" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
          Sign in
        </Link>
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      kicker="Account"
      title="Set a new password"
      error={formError}
      footer={backToSignIn}
    >
      <form className="cf-auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field
          label="New password"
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
          Update password
        </Button>
      </form>
    </AuthScaffold>
  );
}

export default function Reset(): React.JSX.Element {
  const [params] = useSearchParams();
  const token = params.get('token');
  return token ? <SetNewPassword token={token} /> : <RequestReset />;
}
