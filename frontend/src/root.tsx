/**
 * The document root (React Router framework mode). `Layout` renders the full `<html>`
 * shell for both SSR and hydration; the default export mounts the app-wide providers around
 * the route `<Outlet>`. Keeping providers here — not in `Layout` — means the `ErrorBoundary`
 * still renders inside the shell even if a provider throws.
 *
 * The pre-paint theme script is inlined in `<head>` so `[data-theme]` is correct before
 * first paint on hard reload (Article III.7). `<html>` carries `suppressHydrationWarning`
 * because that script mutates `data-theme` before React hydrates — an expected divergence.
 */
import type { ReactNode } from 'react';
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
  type LinksFunction,
  type MetaFunction,
} from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import stylesheet from './app.css?url';
import { THEME_INIT_SCRIPT } from './app/theme/theme-core.ts';
import { ThemeProvider } from './app/theme/ThemeProvider.tsx';
import { useSessionBootstrap } from './features/auth/useSessionBootstrap.ts';
import { getQueryClient } from './lib/query.ts';
import { MotionProvider } from './motion/MotionProvider.tsx';
import { ToastProvider } from './ui/Toast.tsx';

export const meta: MetaFunction = () => [
  { title: 'CartFlow' },
  { name: 'description', content: 'Well-made everyday objects.' },
];

export const links: LinksFunction = () => [
  { rel: 'stylesheet', href: stylesheet },
  // Preload the self-hosted Archivo latin subset so first paint has the brand face.
  {
    rel: 'preload',
    href: '/fonts/archivo-latin.woff2',
    as: 'font',
    type: 'font/woff2',
    crossOrigin: 'anonymous',
  },
];

export function Layout({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <Meta />
        <Links />
        {/* Nonce for the strict CSP (Article IX) is applied when the SSR server gains
            Helmet; until then this runs as a static inline pre-paint script. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function Root(): React.JSX.Element {
  // Restore any existing session from the refresh cookie once on load (client-only).
  useSessionBootstrap();

  return (
    <QueryClientProvider client={getQueryClient()}>
      <ThemeProvider>
        <MotionProvider>
          <ToastProvider>
            <Outlet />
          </ToastProvider>
        </MotionProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

/**
 * Root error surface (Article VI: every async surface has an error state; this is the
 * whole-document one). A route 404 renders the dedicated not-found route; this catches
 * thrown responses and unexpected errors with a plain-language cause and a way back.
 */
export function ErrorBoundary({ error }: { error: unknown }): React.JSX.Element {
  const is404 = isRouteErrorResponse(error) && error.status === 404;
  const heading = is404 ? 'Page not found' : 'Something went wrong';
  const body = is404
    ? 'That page does not exist or has moved.'
    : 'An unexpected error interrupted this page. Try again, or head back to the catalog.';

  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 'var(--space-4)',
        padding: 'var(--space-8) var(--space-6)',
        maxWidth: 640,
      }}
    >
      <p
        style={{
          fontSize: 'var(--font-size-label)',
          fontWeight: 'var(--font-weight-bold)',
          letterSpacing: 'var(--letter-spacing-label)',
          textTransform: 'uppercase',
          color: 'var(--cf-muted)',
        }}
      >
        {is404 ? '404' : 'Error'}
      </p>
      <h1
        style={{
          fontSize: 'var(--font-size-h1)',
          fontWeight: 'var(--font-weight-black)',
          letterSpacing: 'var(--letter-spacing-h1)',
        }}
      >
        {heading}
      </h1>
      <p style={{ color: 'var(--cf-muted)', maxWidth: '48ch' }}>{body}</p>
      <a
        href="/"
        style={{
          alignSelf: 'flex-start',
          minHeight: 44,
          display: 'inline-flex',
          alignItems: 'center',
          padding: '0 var(--space-5)',
          background: 'var(--cf-accent)',
          color: 'var(--cf-on-accent)',
          fontWeight: 'var(--font-weight-heavy)',
          fontSize: 'var(--font-size-small)',
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
        }}
      >
        Back to catalog
      </a>
    </main>
  );
}
