/**
 * Sign in. React Hook Form + the shared `loginInputSchema` resolver validate at the edge and
 * inline (Article II / VI); on success the in-memory session is set and the shell's account
 * view takes over. Errors are shown verbatim from the API's error envelope — honest, specific,
 * never apologetic (Article XIV.9). Entry choreography comes from the standalone frame.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { loginInputSchema, type LoginInput } from '@cartflow/contracts';
import { AuthScaffold } from '../features/auth/AuthScaffold.tsx';
import { ApiError, login } from '../features/auth/api.ts';
import { useAuthStore } from '../features/auth/store.ts';
import { Button, Field } from '../ui/index.ts';

export const handle = { title: 'Sign in', breadcrumb: 'Sign in' };
export const meta = () => [{ title: 'Sign in — CartFlow' }];

export default function Login(): React.JSX.Element {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register: field,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginInputSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginInput): Promise<void> {
    setFormError(null);
    try {
      const result = await login(values);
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
      title="Sign in"
      error={formError}
      footer={
        <>
          New to CartFlow? <Link to="/register">Create an account</Link>
        </>
      }
    >
      <form className="cf-auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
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
          autoComplete="current-password"
          error={errors.password?.message}
          {...field('password')}
        />
        <p className="cf-auth-forgot">
          <Link to="/reset">Forgot your password?</Link>
        </p>
        <Button
          type="submit"
          variant="primary"
          block
          loading={isSubmitting}
          disabled={isSubmitting}
        >
          Sign in
        </Button>
      </form>
    </AuthScaffold>
  );
}
