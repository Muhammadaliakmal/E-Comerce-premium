/**
 * App root. Stage 1 ships the token layer, theme, and the /dev/tokens proof surface.
 * Real routing (React Router 7, SSR) arrives in Stage 5 — until then a minimal pathname
 * switch keeps /dev/tokens reachable without scaffolding the router ahead of its stage.
 */
import { useTheme } from './app/theme/ThemeProvider.tsx';
import { TokensPage } from './routes/dev/TokensPage.tsx';
import { PrimitivesPage } from './routes/dev/PrimitivesPage.tsx';
import { MotionPage } from './routes/dev/MotionPage.tsx';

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
        built stage by stage. See the token proof at{' '}
        <a href="/dev/tokens" style={{ color: 'var(--cf-accent-press)' }}>
          /dev/tokens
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

export function App(): React.JSX.Element {
  const path = typeof window !== 'undefined' ? window.location.pathname : '/';
  if (path.startsWith('/dev/tokens')) return <TokensPage />;
  if (path.startsWith('/dev/primitives')) return <PrimitivesPage />;
  if (path.startsWith('/dev/motion')) return <MotionPage />;
  return <Home />;
}
