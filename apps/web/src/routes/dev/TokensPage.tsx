/**
 * /dev/tokens — the Stage 1 proof surface. Renders every colour role, both 100–900
 * ramps, the full type scale, the space scale, and the three shadow steps, reading each
 * value live from the token layer via getComputedStyle so nothing is hard-coded here
 * (Stage 1 exit: "no hex literal exists anywhere in apps/web/src"). A theme toggle lets
 * the swatches be verified in light and dark.
 */
import { useEffect, useState } from 'react';
import { useTheme } from '../../app/theme/ThemeProvider.tsx';

/** Read a CSS custom property's computed value off <html>. */
function useCssVar(name: string): string {
  const [value, setValue] = useState('');
  const { theme } = useTheme();
  useEffect(() => {
    const read = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    setValue(read);
  }, [name, theme]);
  return value;
}

const COLOR_ROLES = [
  '--cf-bg',
  '--cf-surface',
  '--cf-raise',
  '--cf-tile',
  '--cf-text',
  '--cf-muted',
  '--cf-line',
  '--cf-hair',
  '--cf-accent',
  '--cf-accent-press',
  '--cf-on-accent',
  '--cf-ok',
  '--cf-warn',
  '--cf-error',
];

const RAMP_STEPS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

const TYPE_TOKENS: { name: string; token: string; sample: string }[] = [
  { name: 'display', token: '--font-size-display', sample: 'Well-made objects' },
  { name: 'h1', token: '--font-size-h1', sample: 'Section heading' },
  { name: 'h2', token: '--font-size-h2', sample: 'Subsection heading' },
  { name: 'title', token: '--font-size-title', sample: 'Card title' },
  { name: 'body', token: '--font-size-body', sample: 'Body copy sets the reading rhythm.' },
  { name: 'small', token: '--font-size-small', sample: 'Secondary and helper text.' },
  { name: 'label', token: '--font-size-label', sample: 'LABEL / KICKER' },
  { name: 'price', token: '--font-size-price', sample: '$49.00' },
];

const SPACE_STEPS = [1, 2, 3, 4, 5, 6, 7, 8];

function Swatch({ token }: { token: string }): React.JSX.Element {
  const value = useCssVar(token);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
      <div
        aria-hidden
        style={{
          height: 56,
          background: `var(${token})`,
          border: '1px solid var(--cf-hair)',
        }}
      />
      <code style={{ fontSize: 'var(--font-size-small)' }}>{token}</code>
      <code style={{ fontSize: 'var(--font-size-small)', color: 'var(--cf-muted)' }}>{value}</code>
    </div>
  );
}

function RampSwatch({ family }: { family: 'accent' | 'neutral' }): React.JSX.Element {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: '2px' }}>
      {RAMP_STEPS.map((step) => (
        <div key={step} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <div aria-hidden style={{ height: 48, background: `var(--color-${family}-${step})` }} />
          <code style={{ fontSize: 'var(--font-size-label)', color: 'var(--cf-muted)' }}>
            {step}
          </code>
        </div>
      ))}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <h2
        style={{
          fontSize: 'var(--font-size-h2)',
          fontWeight: 'var(--font-weight-heavy)',
          letterSpacing: 'var(--letter-spacing-h2)',
        }}
      >
        {title}
      </h2>
      <hr className="hr" />
      {children}
    </section>
  );
}

export function TokensPage(): React.JSX.Element {
  const { theme, toggleTheme } = useTheme();
  return (
    <main
      style={{
        maxWidth: 1100,
        margin: '0 auto',
        padding: 'var(--space-8) var(--space-6)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-8)',
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 'var(--space-4)',
        }}
      >
        <div>
          <p
            style={{
              fontSize: 'var(--font-size-label)',
              fontWeight: 'var(--font-weight-bold)',
              letterSpacing: 'var(--letter-spacing-label)',
              textTransform: 'uppercase',
              color: 'var(--cf-muted)',
            }}
          >
            Stage 1 · Token layer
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
            Design tokens
          </h1>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          style={{
            minHeight: 44,
            minWidth: 44,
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
      </header>

      <Section title="Colour roles">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
            gap: 'var(--space-4)',
          }}
        >
          {COLOR_ROLES.map((token) => (
            <Swatch key={token} token={token} />
          ))}
        </div>
      </Section>

      <Section title="Accent ramp">
        <RampSwatch family="accent" />
      </Section>

      <Section title="Neutral ramp">
        <RampSwatch family="neutral" />
      </Section>

      <Section title="Type scale">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          {TYPE_TOKENS.map(({ name, token, sample }) => (
            <div
              key={name}
              style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-4)' }}
            >
              <code
                style={{
                  width: 72,
                  flexShrink: 0,
                  fontSize: 'var(--font-size-small)',
                  color: 'var(--cf-muted)',
                }}
              >
                {name}
              </code>
              <span style={{ fontSize: `var(${token})`, fontWeight: 'var(--font-weight-bold)' }}>
                {sample}
              </span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Space scale">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {SPACE_STEPS.map((step) => (
            <div
              key={step}
              style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}
            >
              <code
                style={{
                  width: 72,
                  flexShrink: 0,
                  fontSize: 'var(--font-size-small)',
                  color: 'var(--cf-muted)',
                }}
              >
                space-{step}
              </code>
              <div
                aria-hidden
                style={{
                  height: 16,
                  width: `var(--space-${step})`,
                  background: 'var(--cf-accent)',
                }}
              />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Elevation">
        <div style={{ display: 'flex', gap: 'var(--space-8)', flexWrap: 'wrap' }}>
          {(['sm', 'md', 'lg'] as const).map((step) => (
            <div
              key={step}
              className={`elev-${step}`}
              style={{
                height: 96,
                width: 160,
                background: 'var(--cf-raise)',
                display: 'flex',
                alignItems: 'flex-end',
                padding: 'var(--space-3)',
              }}
            >
              <code style={{ fontSize: 'var(--font-size-small)' }}>shadow-{step}</code>
            </div>
          ))}
        </div>
      </Section>
    </main>
  );
}
