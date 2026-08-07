/**
 * Login flow — the validation, success, and failure contracts of the sign-in form, exercised
 * through the real API client with a stubbed `fetch`. `useNavigate` is mocked to a spy so the
 * success case asserts the observable effects (session set, redirect requested) without driving
 * React Router's client navigation through undici, which jsdom cannot satisfy. A route stub
 * still supplies the router context that `<Link>` needs.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoutesStub } from 'react-router';
import type { AuthResult } from '@cartflow/contracts';
import Login from '../../routes/login.tsx';
import { useAuthStore } from './store.ts';
import { useSessionBootstrap } from './useSessionBootstrap.ts';

const { navigateSpy } = vi.hoisted(() => ({ navigateSpy: vi.fn() }));
vi.mock('react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router')>();
  return { ...actual, useNavigate: () => navigateSpy };
});

const authResult: AuthResult = {
  user: {
    id: 'u_1',
    email: 'ada@example.com',
    name: 'Ada',
    role: 'customer',
    emailVerified: true,
    createdAt: new Date('2026-01-01').toISOString(),
  },
  accessToken: 'access.jwt.token',
};

function renderLogin() {
  const Stub = createRoutesStub([{ path: '/login', Component: Login }]);
  return render(<Stub initialEntries={['/login']} />);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  navigateSpy.mockReset();
  useAuthStore.getState().clearSession();
});

describe('Login', () => {
  it('shows inline validation and does not call the API on an empty submit', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    renderLogin();

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('sets the session and requests the account redirect on success', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn(
      async () =>
        new Response(JSON.stringify(authResult), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchSpy);
    renderLogin();

    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith('/account'));
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/api/auth/login');
    expect(init.credentials).toBe('include');
    expect(useAuthStore.getState().accessToken).toBe('access.jwt.token');
  });

  it('surfaces the API error envelope message on a failed sign-in', async () => {
    const user = userEvent.setup();
    const envelope = {
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect.',
        requestId: 'req_1',
      },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify(envelope), {
            status: 401,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    );
    renderLogin();

    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Email or password is incorrect.'),
    );
    expect(navigateSpy).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user).toBeNull();
  });
});

function Bootstrapped() {
  useSessionBootstrap();
  return null;
}

describe('useSessionBootstrap', () => {
  it('restores the session from the refresh cookie on mount', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify(authResult), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    );
    render(<Bootstrapped />);
    await waitFor(() => expect(useAuthStore.getState().user?.email).toBe('ada@example.com'));
  });

  it('stays signed out when there is no valid cookie', async () => {
    const fetchSpy = vi.fn(async () => new Response(null, { status: 401 }));
    vi.stubGlobal('fetch', fetchSpy);
    render(<Bootstrapped />);
    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    expect(useAuthStore.getState().user).toBeNull();
  });
});
