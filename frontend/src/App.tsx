/**
 * App root. Stage 1 ships the token layer, theme, and the /dev/tokens proof surface.
 * Real routing (React Router 7, SSR) arrives in Stage 5 — until then a minimal pathname
 * switch keeps the /dev proof surfaces reachable without scaffolding the router ahead.
 *
 * Each /dev page is React.lazy so it is a separate chunk: the initial bundle carries only
 * the shell, and heavy dependencies (notably the R3F/three turntable behind /dev/depth)
 * never touch first load. This keeps initial JS inside the Article X budget.
 */
import { Suspense, lazy } from 'react';
import { useTheme } from './app/theme/ThemeProvider.tsx';
import { Skeleton } from './ui/index.ts';

const TokensPage = lazy(() =>
  import('./routes/dev/TokensPage.tsx').then((m) => ({ default: m.TokensPage })),
);
const PrimitivesPage = lazy(() =>
  import('./routes/dev/PrimitivesPage.tsx').then((m) => ({ default: m.PrimitivesPage })),
);
const MotionPage = lazy(() =>
  import('./routes/dev/MotionPage.tsx').then((m) => ({ default: m.MotionPage })),
);
const DepthPage = lazy(() =>
  import('./routes/dev/DepthPage.tsx').then((m) => ({ default: m.DepthPage })),
);

/** Loading state for a lazily-fetched page chunk (Article VI: every async surface has one). */
function PageFallback(): React.JSX.Element {
  return (
    <main
      aria-busy
      style={{
        maxWidth: 1100,
        margin: '0 auto',
        padding: 'var(--space-8) var(--space-6)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-6)',
      }}
    >
      <Skeleton height={48} width="40%" />
      <Skeleton height={240} />
      <Skeleton height={240} />
    </main>
  );
}

function Home(): React.JSX.Element {
  const { theme, toggleTheme } = useTheme();
  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 'var(--space-4)',
        padding: 'var(--space-8) var(--space-6)',
        maxWidth: 720,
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
        CartFlow
      </p>
      <h1
        style={{
          fontSize: 'var(--font-size-display)',
          fontWeight: 'var(--font-weight-black)',
          letterSpacing: 'var(--letter-spacing-display)',
          lineHeight: 'var(--line-height-display)',
          textWrap: 'balance',
        }}
      >
        The Modernist token layer is live.
      </h1>
      <p style={{ color: 'var(--cf-muted)', maxWidth: '48ch', textWrap: 'pretty' }}>
        Theme switches with no flash on reload. Primitives, motion, depth, and the app shell are
        built stage by stage. See the depth proof at{' '}
        <a href="/dev/depth" style={{ color: 'var(--cf-accent-press)' }}>
          /dev/depth
        </a>
        .
      </p>
      <div>
        <button
          type="button"
          onClick={toggleTheme}
          style={{
            minHeight: 44,
            padding: 'var(--space-3) var(--space-5)',
            background: 'var(--cf-accent)',
            color: 'var(--cf-on-accent)',
            border: 0,
            fontWeight: 'var(--font-weight-heavy)',
            fontSize: 'var(--font-size-small)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            cursor: 'pointer',
          }}
        >
          Theme: {theme}
        </button>
      </div>
    </main>
  );
}

function devPage(path: string): React.JSX.Element | null {
  if (path.startsWith('/dev/tokens')) return <TokensPage />;
  if (path.startsWith('/dev/primitives')) return <PrimitivesPage />;
  if (path.startsWith('/dev/motion')) return <MotionPage />;
  if (path.startsWith('/dev/depth')) return <DepthPage />;
  return null;
}

export function App(): React.JSX.Element {
  const path = typeof window !== 'undefined' ? window.location.pathname : '/';
  const page = devPage(path);
  if (page) return <Suspense fallback={<PageFallback />}>{page}</Suspense>;
  return <Home />;
}
